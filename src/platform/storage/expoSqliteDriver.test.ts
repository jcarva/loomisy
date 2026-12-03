import { openDatabaseAsync } from 'expo-sqlite';

import { StorageError } from './errors';
import { openExpoSqliteDriver } from './expoSqliteDriver';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

function fakeDb() {
  const make = () => ({
    execAsync: jest.fn().mockResolvedValue(undefined),
    runAsync: jest.fn().mockResolvedValue({ changes: 3, lastInsertRowId: 1 }),
    getFirstAsync: jest.fn().mockResolvedValue({ a: 1 }),
    getAllAsync: jest.fn().mockResolvedValue([{ a: 1 }, { a: 2 }]),
    closeAsync: jest.fn().mockResolvedValue(undefined),
  });
  const txn = make();
  const db = {
    ...make(),
    txn,
    withExclusiveTransactionAsync: jest.fn(async (task: (t: typeof txn) => Promise<void>) => {
      await task(txn);
    }),
  };
  return db;
}

async function setup() {
  const db = fakeDb();
  (openDatabaseAsync as jest.Mock).mockResolvedValue(db);
  const driver = await openExpoSqliteDriver();
  return { db, driver };
}

describe('expoSqliteDriver (mocked native module)', () => {
  it('opens loomisy.db in the default directory', async () => {
    await setup();
    expect(openDatabaseAsync).toHaveBeenCalledWith('loomisy.db');
  });

  it('maps statements to the main connection', async () => {
    const { db, driver } = await setup();
    await driver.exec('PRAGMA x');
    expect(await driver.run('UPDATE t SET a = ?', [1])).toEqual({ changes: 3 });
    expect(await driver.get('SELECT 1')).toEqual({ a: 1 });
    expect(await driver.all('SELECT 1', ['p'])).toEqual([{ a: 1 }, { a: 2 }]);
    expect(db.execAsync).toHaveBeenCalledWith('PRAGMA x');
    expect(db.runAsync).toHaveBeenCalledWith('UPDATE t SET a = ?', [1]);
    expect(db.getAllAsync).toHaveBeenCalledWith('SELECT 1', ['p']);
  });

  it('inside an exclusive transaction, statements go to the callback connection, not the outer one', async () => {
    const { db, driver } = await setup();
    const value = await driver.exclusiveTransaction(async (tx) => {
      await tx.exec('CREATE TABLE t (a)');
      await tx.run('INSERT INTO t VALUES (?)', [1]);
      await tx.get('SELECT a FROM t');
      await tx.all('SELECT a FROM t');
      return 'result';
    });
    expect(value).toBe('result');
    expect(db.txn.execAsync).toHaveBeenCalledWith('CREATE TABLE t (a)');
    expect(db.txn.runAsync).toHaveBeenCalledTimes(1);
    expect(db.txn.getFirstAsync).toHaveBeenCalledTimes(1);
    expect(db.txn.getAllAsync).toHaveBeenCalledTimes(1);
    expect(db.execAsync).not.toHaveBeenCalled();
    expect(db.runAsync).not.toHaveBeenCalled();
    expect(db.getFirstAsync).not.toHaveBeenCalled();
    expect(db.getAllAsync).not.toHaveBeenCalled();
  });

  it('maps a rejected native call with the full-disk text to STORAGE_FULL', async () => {
    const { db, driver } = await setup();
    db.runAsync.mockRejectedValue(
      new Error('Call to function NativeDatabase.run has been rejected: database or disk is full'),
    );
    const error = await driver.run('INSERT INTO t VALUES (1)').catch((e) => e);
    expect(error).toBeInstanceOf(StorageError);
    expect(error).toMatchObject({ code: 'STORAGE_FULL', message: 'STORAGE_FULL' });
  });

  it('maps a full error raised inside an exclusive transaction and passes a StorageError through', async () => {
    const { db, driver } = await setup();
    db.txn.runAsync.mockRejectedValue(new Error('database or disk is full'));
    await expect(
      driver.exclusiveTransaction((tx) => tx.run('INSERT INTO t VALUES (1)')),
    ).rejects.toMatchObject({ code: 'STORAGE_FULL' });
    const own = new StorageError('STORE_FAILED', 'X');
    await expect(
      driver.exclusiveTransaction(async () => {
        throw own;
      }),
    ).rejects.toBe(own);
  });

  it('close calls closeAsync', async () => {
    const { db, driver } = await setup();
    await driver.close();
    expect(db.closeAsync).toHaveBeenCalledTimes(1);
  });
});
