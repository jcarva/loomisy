import { openDatabaseAsync, type SQLiteBindValue } from 'expo-sqlite';

import { toStorageError } from './errors';
import type { SqlDriver, SqlParams, SqlStatements } from './sqlDriver';

// The only importer of expo-sqlite. Statements inside an exclusive transaction always use the
// callback's own database object (a separate connection), never the outer one (ADR-0006 section 3).

type NativeDb = {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: SQLiteBindValue[]): Promise<{ changes: number }>;
  getFirstAsync<T>(sql: string, params: SQLiteBindValue[]): Promise<T | null>;
  getAllAsync<T>(sql: string, params: SQLiteBindValue[]): Promise<T[]>;
};

async function mapped<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    throw toStorageError(error);
  }
}

const bind = (params: SqlParams | undefined): SQLiteBindValue[] => [...(params ?? [])];

function statementsOn(db: NativeDb): SqlStatements {
  return {
    exec: (sql) => mapped(() => db.execAsync(sql)),
    run: (sql, params) =>
      mapped(async () => ({ changes: (await db.runAsync(sql, bind(params))).changes })),
    get: <T>(sql: string, params?: SqlParams) =>
      mapped(() => db.getFirstAsync<T>(sql, bind(params))) as Promise<T | null>,
    all: <T>(sql: string, params?: SqlParams) =>
      mapped(() => db.getAllAsync<T>(sql, bind(params))) as Promise<T[]>,
  };
}

export async function openExpoSqliteDriver(name = 'loomisy.db'): Promise<SqlDriver> {
  const db = await mapped(() => openDatabaseAsync(name));
  return {
    ...statementsOn(db),
    async exclusiveTransaction<T>(fn: (tx: SqlStatements) => Promise<T>): Promise<T> {
      let result: T | undefined;
      await mapped(() =>
        db.withExclusiveTransactionAsync(async (txn) => {
          result = await fn(statementsOn(txn));
        }),
      );
      return result as T;
    },
    close: () => mapped(() => db.closeAsync()),
  };
}
