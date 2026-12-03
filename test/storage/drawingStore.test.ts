import { StorageError } from '../../src/platform/storage/errors';
import type { Migration } from '../../src/platform/storage/migrations';
import type { Fault } from '../support/storage/faults';
import {
  createTempEnv,
  listAllFiles,
  openTempStorage,
  snapshotDb,
  type TempEnv,
} from '../support/storage/tempStorage';

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    sql: ['CREATE TABLE rows (id TEXT PRIMARY KEY, file TEXT)', 'CREATE TABLE big (v BLOB)'],
  },
];

const bytes = (n: number, fill = 1) => new Uint8Array(n).fill(fill);

let env: TempEnv;
beforeEach(() => {
  env = createTempEnv();
});
afterEach(() => env.cleanup());

const open = (faults?: Fault[]) => openTempStorage(env, { migrations: MIGRATIONS, faults });

describe('DrawingStore.write: applied', () => {
  it('writes files, runs the transaction, then deletes the superseded files', async () => {
    const s = await open();
    await s.rawPort.ensureDir('d');
    await s.rawPort.write('d/old1', bytes(2));
    await s.rawPort.write('d/old2', bytes(2));
    const result = await s.store.write({
      files: [{ path: 'd/new', bytes: bytes(4, 9) }],
      transaction: async (tx) => {
        await tx.run('INSERT INTO rows VALUES (?, ?)', ['r1', 'd/new']);
        return { kind: 'applied', value: 'done' };
      },
      deleteAfterCommit: ['d/old1', 'd/old2'],
    });
    expect(result).toEqual({ kind: 'applied', value: 'done' });
    expect(listAllFiles(env)).toEqual(['d/new']);
    expect(await s.store.read((db) => db.all('SELECT id, file FROM rows'))).toEqual([
      { id: 'r1', file: 'd/new' },
    ]);
    await s.close();
  });

  it('a failed delete after the commit is logged and does not fail the write (R-6)', async () => {
    const s = await open([{ op: 'remove', nth: 1, kind: 'noSpace' }]);
    await s.rawPort.write('old', bytes(2));
    const result = await s.store.write({
      transaction: async (tx) => {
        await tx.run('INSERT INTO rows VALUES (?, ?)', ['r1', null]);
        return { kind: 'applied', value: 1 };
      },
      deleteAfterCommit: ['old'],
    });
    expect(result).toEqual({ kind: 'applied', value: 1 });
    expect(s.logs).toContain('DELETE_AFTER_COMMIT_FAILED');
    expect(listAllFiles(env)).toEqual(['old']);
    expect(await s.rawDriver.all('SELECT id FROM rows')).toEqual([{ id: 'r1' }]);
    await s.close();
  });

  it('maintenance runs in the queue, behind earlier writes', async () => {
    const s = await open();
    const order: string[] = [];
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const write = s.store.write({
      transaction: async () => {
        await gate;
        order.push('write');
        return { kind: 'applied', value: null };
      },
    });
    const maintenance = s.store.maintenance(async () => void order.push('maintenance'));
    await new Promise((r) => setImmediate(r));
    expect(order).toEqual([]);
    release();
    await Promise.all([write, maintenance]);
    expect(order).toEqual(['write', 'maintenance']);
    await s.close();
  });
});

describe('STORAGE_FULL at a file write (T-4)', () => {
  it('removes the first file too and never runs the transaction (T-4a)', async () => {
    const s = await open([{ op: 'write', nth: 2, kind: 'noSpace' }]);
    const before = await snapshotDb(s.rawDriver);
    let ran = false;
    const error = await s.store
      .write({
        files: [
          { path: 'f/a', bytes: bytes(3) },
          { path: 'f/b', bytes: bytes(3) },
        ],
        transaction: async () => {
          ran = true;
          return { kind: 'applied', value: null };
        },
      })
      .catch((e) => e);
    expect(error).toBeInstanceOf(StorageError);
    expect(error).toMatchObject({ code: 'STORAGE_FULL', message: 'STORAGE_FULL' });
    expect(ran).toBe(false);
    expect(listAllFiles(env)).toEqual([]);
    expect(await snapshotDb(s.rawDriver)).toEqual(before);
    await s.close();
  });

  it('a later write that runs out of space replaces a half-written leftover and leaves no .tmp (T-4b)', async () => {
    const first = await open([{ op: 'write', nth: 1, kind: 'partialCrash' }]);
    await first.store
      .write({
        files: [{ path: 'f/a', bytes: bytes(10) }],
        transaction: async () => ({ kind: 'applied', value: null }),
      })
      .catch(() => undefined);
    expect(listAllFiles(env)).toEqual(['f/a.tmp']);
    await first.close();

    const second = await open([{ op: 'write', nth: 1, kind: 'noSpace' }]);
    const error = await second.store
      .write({
        files: [{ path: 'f/a', bytes: bytes(10) }],
        transaction: async () => ({ kind: 'applied', value: null }),
      })
      .catch((e) => e);
    expect(error).toMatchObject({ code: 'STORAGE_FULL' });
    expect(listAllFiles(env)).toEqual([]);
    await second.close();
  });
});

describe('STORAGE_FULL at the transaction (T-5)', () => {
  it('a real SQLITE_FULL removes the file and leaves the database unchanged (T-5a)', async () => {
    const s = await open();
    await s.store.write({
      transaction: async (tx) => {
        await tx.run('INSERT INTO rows VALUES (?, ?)', ['keep', null]);
        return { kind: 'applied', value: null };
      },
    });
    const before = await snapshotDb(s.rawDriver);
    const error = await s.store
      .write({
        files: [{ path: 'f/a', bytes: bytes(3) }],
        transaction: async (tx) => {
          const page = await tx.get<{ page_count: number }>('PRAGMA page_count');
          await tx.exec(`PRAGMA max_page_count = ${page?.page_count}`);
          await tx.run('INSERT INTO big VALUES (?)', [bytes(1_000_000)]);
          return { kind: 'applied', value: null };
        },
      })
      .catch((e) => e);
    expect(error).toMatchObject({ code: 'STORAGE_FULL', message: 'STORAGE_FULL' });
    expect(listAllFiles(env)).toEqual([]);
    expect(await snapshotDb(s.rawDriver)).toEqual(before);
    await s.close();
  });

  it('a full error at the commit gives the same result (T-5b)', async () => {
    const s = await open([{ op: 'commit', nth: 1, kind: 'noSpace' }]);
    const before = await snapshotDb(s.rawDriver);
    const error = await s.store
      .write({
        files: [{ path: 'f/a', bytes: bytes(3) }],
        transaction: async (tx) => {
          await tx.run('INSERT INTO rows VALUES (?, ?)', ['r', 'f/a']);
          return { kind: 'applied', value: null };
        },
      })
      .catch((e) => e);
    expect(error).toMatchObject({ code: 'STORAGE_FULL' });
    expect(listAllFiles(env)).toEqual([]);
    expect(await snapshotDb(s.rawDriver)).toEqual(before);
    await s.close();
  });

  it('a full error at the second statement rolls back the first (T-5c)', async () => {
    const s = await open([{ op: 'stmt', nth: 2, kind: 'noSpace' }]);
    const before = await snapshotDb(s.rawDriver);
    const error = await s.store
      .write({
        transaction: async (tx) => {
          await tx.run('INSERT INTO rows VALUES (?, ?)', ['one', null]);
          await tx.run('INSERT INTO rows VALUES (?, ?)', ['two', null]);
          return { kind: 'applied', value: null };
        },
      })
      .catch((e) => e);
    expect(error).toMatchObject({ code: 'STORAGE_FULL' });
    expect(await snapshotDb(s.rawDriver)).toEqual(before);
    await s.close();
  });

  it('another error maps to STORE_FAILED with the code as the message', async () => {
    const s = await open();
    const error = await s.store
      .write({
        transaction: async (tx) => {
          await tx.run('INSERT INTO nowhere VALUES (1)');
          return { kind: 'applied', value: null };
        },
      })
      .catch((e) => e);
    expect(error).toMatchObject({ code: 'STORE_FAILED', message: 'STORE_FAILED' });
    await s.close();
  });
});

describe('stale writes end as a no-op (T-8, R-CP-41)', () => {
  it('rolls back, removes its own files, keeps deleteAfterCommit files and logs', async () => {
    const s = await open();
    await s.rawPort.write('old', bytes(2));
    const before = await snapshotDb(s.rawDriver);
    const result = await s.store.write({
      files: [{ path: 'f/new', bytes: bytes(5) }],
      transaction: async (tx) => {
        const target = await tx.get('SELECT id FROM rows WHERE id = ?', ['gone']);
        await tx.run('INSERT INTO rows VALUES (?, ?)', ['wrote-before-stale', null]);
        return target === null ? { kind: 'stale' } : { kind: 'applied', value: null };
      },
      deleteAfterCommit: ['old'],
    });
    expect(result).toEqual({ kind: 'stale' });
    expect(listAllFiles(env)).toEqual(['old']);
    expect(await snapshotDb(s.rawDriver)).toEqual(before);
    expect(s.logs).toEqual(['WRITE_STALE']);
    await s.close();
  });
});

describe('DrawingStore.write: bad paths (R8)', () => {
  const tx = async () => ({ kind: 'applied', value: 1 }) as const;

  it.each([
    ['a file path', { files: [{ path: '../x', bytes: bytes(1) }] }],
    ['a .tmp file path', { files: [{ path: 'd/x.tmp', bytes: bytes(1) }] }],
    ['a delete path', { deleteAfterCommit: ['/abs'] }],
  ])('throws BAD_REL_PATH for %s before any job starts', async (_name, extra) => {
    const s = await open();
    const before = await snapshotDb(s.rawDriver);
    expect(() => s.store.write({ transaction: tx, ...extra })).toThrow('BAD_REL_PATH');
    expect(() => s.store.write({ transaction: tx, ...extra })).not.toThrow(StorageError);
    expect(await snapshotDb(s.rawDriver)).toEqual(before);
    expect(listAllFiles(env)).toEqual([]);
    await s.close();
  });
});
