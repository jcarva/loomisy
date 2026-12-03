import { StaleWrite, StorageError, toStorageError } from '../../src/platform/storage/errors';
import {
  createTempEnv,
  openTempStorage,
  snapshotDb,
  type TempEnv,
} from '../support/storage/tempStorage';

// Tester additions for LM-031: the implementation's deviations from the plan, and two
// behaviours the plan names but no other test pins down.

const MIGRATIONS = [{ version: 1, sql: ['CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)'] }];

let env: TempEnv;
beforeEach(() => {
  env = createTempEnv();
});
afterEach(() => env.cleanup());

const flush = () => new Promise<void>((r) => setImmediate(r));

describe('StaleWrite sentinel', () => {
  it('passes through toStorageError as the same instance and is not a StorageError', () => {
    const stale = new StaleWrite();
    const out = toStorageError(stale);
    expect(out).toBe(stale);
    expect(out).not.toBeInstanceOf(StorageError);
  });

  it('never reaches the caller of write: a stale result is returned, not thrown', async () => {
    const s = await openTempStorage(env, { migrations: MIGRATIONS });
    const result = await s.store.write({
      transaction: async (tx) => {
        await tx.run("INSERT INTO kv VALUES ('a', '1')");
        return { kind: 'stale' };
      },
    });
    expect(result).toEqual({ kind: 'stale' });
    expect(await s.rawDriver.all('SELECT * FROM kv')).toEqual([]);
    await s.close();
  });
});

describe('SqlDriver.run returns the change count', () => {
  it('on the main connection and inside an exclusive transaction', async () => {
    const s = await openTempStorage(env, { migrations: MIGRATIONS });
    expect(await s.rawDriver.run("INSERT INTO kv VALUES ('a', '1')")).toEqual({ changes: 1 });
    expect(await s.rawDriver.run("UPDATE kv SET v = '2' WHERE k = 'zzz'")).toEqual({ changes: 0 });
    const inTx = await s.rawDriver.exclusiveTransaction((tx) =>
      tx.run("UPDATE kv SET v = '3' WHERE k = 'a'"),
    );
    expect(inTx).toEqual({ changes: 1 });
    await s.close();
  });
});

describe('write failures do not block the queue', () => {
  it('a STORAGE_FULL write is followed by a write that applies', async () => {
    const s = await openTempStorage(env, {
      migrations: MIGRATIONS,
      faults: [{ op: 'commit', nth: 1, kind: 'noSpace' }],
    });
    const insert = (k: string) =>
      s.store.write({
        transaction: async (tx) => {
          await tx.run('INSERT INTO kv VALUES (?, ?)', [k, 'x']);
          return { kind: 'applied', value: k };
        },
      });
    const first = insert('a');
    const second = insert('b');
    await expect(first).rejects.toMatchObject({ code: 'STORAGE_FULL' });
    await expect(second).resolves.toEqual({ kind: 'applied', value: 'b' });
    expect(await s.rawDriver.all('SELECT k FROM kv')).toEqual([{ k: 'b' }]);
    await s.close();
  });
});

describe('reads on the main connection see only committed data (R-CP-36)', () => {
  it('a read during an open write transaction returns the last commit, and the new one after', async () => {
    const s = await openTempStorage(env, { migrations: MIGRATIONS });
    await s.store.write({
      transaction: async (tx) => {
        await tx.run("INSERT INTO kv VALUES ('a', 'old')");
        return { kind: 'applied', value: null };
      },
    });
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const writing = s.store.write({
      transaction: async (tx) => {
        await tx.run("UPDATE kv SET v = 'new' WHERE k = 'a'");
        await gate;
        return { kind: 'applied', value: null };
      },
    });
    await flush();
    const during = await s.store.read((db) => db.get('SELECT v FROM kv WHERE k = ?', ['a']));
    expect(during).toEqual({ v: 'old' });
    release();
    await writing;
    const after = await s.store.read((db) => db.get('SELECT v FROM kv WHERE k = ?', ['a']));
    expect(after).toEqual({ v: 'new' });
    await s.close();
  });
});

describe('a failed write of any kind leaves the database as it was', () => {
  it('a plain error in the transaction rolls back and removes the pre-written file', async () => {
    const s = await openTempStorage(env, { migrations: MIGRATIONS });
    const before = await snapshotDb(s.rawDriver);
    await expect(
      s.store.write({
        files: [{ path: 'd/f', bytes: new Uint8Array([1, 2, 3]) }],
        transaction: async (tx) => {
          await tx.run("INSERT INTO kv VALUES ('a', '1')");
          throw new Error('boom');
        },
      }),
    ).rejects.toMatchObject({ code: 'STORE_FAILED' });
    expect(await snapshotDb(s.rawDriver)).toEqual(before);
    expect(await s.files.exists('d/f')).toBe(false);
    await s.close();
  });
});
