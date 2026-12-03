import { readFileSync } from 'node:fs';
import path from 'node:path';

import type { Migration } from '../../src/platform/storage/migrations';
import type { Fault, FaultKind, FaultOp } from '../support/storage/faults';
import {
  createTempEnv,
  listAllFiles,
  openTempStorage,
  type TempEnv,
  type TempStorage,
} from '../support/storage/tempStorage';

// T-9 (R-CP-39): a crash at every port operation of a reference plan never leaves a referenced
// file missing or partial. This is the pattern LM-032 and LM-073 reuse for their own plans.

const MIGRATIONS: Migration[] = [
  { version: 1, sql: ['CREATE TABLE rows (id TEXT PRIMARY KEY, file TEXT NOT NULL)'] },
];

const A = new Uint8Array(16).fill(0xaa);
const B = new Uint8Array(40).fill(0xbb);

let env: TempEnv;
beforeEach(() => {
  env = createTempEnv();
});
afterEach(() => env.cleanup());

const open = (faults?: Fault[]) => openTempStorage(env, { migrations: MIGRATIONS, faults });

/** Row r points to f/a, and f/a is complete. */
async function seed(): Promise<void> {
  const s = await open();
  await s.store.write({
    files: [{ path: 'f/a', bytes: A }],
    transaction: async (tx) => {
      await tx.run('INSERT INTO rows VALUES (?, ?)', ['r', 'f/a']);
      return { kind: 'applied', value: null };
    },
  });
  await s.close();
}

/** Write file B, switch the row from A to B, delete A after the commit. */
function referencePlan(s: TempStorage) {
  return s.store.write({
    files: [{ path: 'f/b', bytes: B }],
    transaction: async (tx) => {
      const row = await tx.get('SELECT file FROM rows WHERE id = ?', ['r']);
      if (row === null) return { kind: 'stale' };
      await tx.run('UPDATE rows SET file = ? WHERE id = ?', ['f/b', 'r']);
      return { kind: 'applied', value: null };
    },
    deleteAfterCommit: ['f/a'],
  });
}

const readFinal = (rel: string) => new Uint8Array(readFileSync(path.join(env.filesDir, rel)));

async function checkInvariants(): Promise<'A' | 'B'> {
  const restarted = await open();
  const row = await restarted.rawDriver.get<{ file: string }>(
    'SELECT file FROM rows WHERE id = ?',
    ['r'],
  );
  await restarted.close();
  const files = listAllFiles(env);
  // Anything beyond the two final names is only a .tmp or an unreferenced file (an orphan).
  for (const file of files) expect(['f/a', 'f/b', 'f/b.tmp']).toContain(file);
  if (row?.file === 'f/a') {
    expect(Array.from(readFinal('f/a'))).toEqual(Array.from(A));
    return 'A';
  }
  expect(row?.file).toBe('f/b');
  expect(Array.from(readFinal('f/b'))).toEqual(Array.from(B));
  return 'B';
}

/** A new temporary folder holding the seeded state (row r -> A). */
async function freshWorld(): Promise<void> {
  env.cleanup();
  env = createTempEnv();
  await seed();
}

async function enumerate(): Promise<[FaultOp, number][]> {
  await freshWorld();
  const dry = await open();
  await referencePlan(dry);
  const counts = dry.faults.counts;
  await dry.close();
  return (Object.keys(counts) as FaultOp[]).flatMap((op) =>
    Array.from({ length: counts[op] }, (_, i) => [op, i + 1] as [FaultOp, number]),
  );
}

describe('crash points of the reference plan (T-9)', () => {
  it('the plan has write, move, remove, tx, stmt and commit points to test', async () => {
    const points = await enumerate();
    const ops = new Set(points.map(([op]) => op));
    expect([...ops].sort()).toEqual(['commit', 'move', 'remove', 'stmt', 'tx', 'write']);
  });

  it('a crash at every operation leaves A or B complete, never a partial referenced file', async () => {
    const points = await enumerate();
    const outcomes: string[] = [];
    for (const [op, nth] of points) {
      const kinds: FaultKind[] = op === 'write' ? ['crash', 'partialCrash'] : ['crash'];
      for (const kind of kinds) {
        await freshWorld();
        const s = await open([{ op, nth, kind }]);
        await referencePlan(s).catch(() => undefined);
        expect(s.faults.crashed).toBe(true);
        await s.close();
        outcomes.push(`${op}#${nth}/${kind}:${await checkInvariants()}`);
      }
    }
    // Before the commit the row still points to A; the post-commit delete leaves B.
    expect(outcomes.some((o) => o.endsWith(':A'))).toBe(true);
    expect(outcomes.some((o) => o.endsWith(':B'))).toBe(true);
    expect(outcomes.find((o) => o.startsWith('commit#1'))).toBe('commit#1/crash:A');
    expect(outcomes.find((o) => o.startsWith('remove#2'))).toMatch(/:B$/);
  });

  it('a full disk at every operation leaves the world consistent and cleans up after itself', async () => {
    const points = await enumerate();
    for (const [op, nth] of points) {
      await freshWorld();
      const s = await open([{ op, nth, kind: 'noSpace' }]);
      await referencePlan(s).catch(() => undefined);
      await s.close();
      const which = await checkInvariants();
      const files = listAllFiles(env);
      expect(files.filter((f) => f.endsWith('.tmp'))).toEqual([]);
      if (which === 'A') expect(files).not.toContain('f/b');
    }
  });
});
