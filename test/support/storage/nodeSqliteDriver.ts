import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import { toStorageError } from '../../../src/platform/storage/errors';
import type {
  SqlDriver,
  SqlParams,
  SqlRow,
  SqlStatements,
} from '../../../src/platform/storage/sqlDriver';

// The test binding of the SqlDriver port (ADR-0006 section 9): real SQLite through node:sqlite.
// Two connections on one file, like the app: `main` for reads and maintenance, `txConn` for
// exclusive transactions. Everything that touches node:sqlite is in this one file.

function mapped<T>(fn: () => T): Promise<T> {
  return new Promise((resolve, reject) => {
    try {
      resolve(fn());
    } catch (error) {
      reject(toStorageError(error));
    }
  });
}

const input = (params: SqlParams | undefined) => [...(params ?? [])] as SQLInputValue[];

function statementsOn(db: DatabaseSync): SqlStatements {
  return {
    exec: (sql) => mapped(() => db.exec(sql)),
    run: (sql, params) =>
      mapped(() => ({ changes: Number(db.prepare(sql).run(...input(params)).changes) })),
    get: <T extends SqlRow>(sql: string, params?: SqlParams) =>
      mapped(() => {
        const row = db.prepare(sql).get(...input(params));
        return row === undefined ? null : ({ ...row } as T);
      }),
    all: <T extends SqlRow>(sql: string, params?: SqlParams) =>
      mapped(() =>
        db
          .prepare(sql)
          .all(...input(params))
          .map((row) => ({ ...row }) as T),
      ),
  };
}

export function createNodeSqliteDriver(file: string): SqlDriver {
  const main = new DatabaseSync(file);
  const txConn = new DatabaseSync(file);
  let closed = false;

  return {
    ...statementsOn(main),
    async exclusiveTransaction<T>(fn: (tx: SqlStatements) => Promise<T>): Promise<T> {
      try {
        // "Exclusive" in Expo's withExclusiveTransactionAsync means a separate connection, not
        // SQLite's EXCLUSIVE lock mode: expo-sqlite opens the transaction with a plain (deferred)
        // BEGIN. The test driver does the same.
        txConn.exec('BEGIN');
      } catch (error) {
        throw toStorageError(error);
      }
      try {
        const result = await fn(statementsOn(txConn));
        txConn.exec('COMMIT');
        return result;
      } catch (error) {
        try {
          if (txConn.isTransaction) txConn.exec('ROLLBACK');
        } catch {
          // The connection is closed or the rollback already happened.
        }
        throw toStorageError(error);
      }
    },
    close() {
      if (!closed) {
        closed = true;
        // Closing a connection with an open transaction rolls it back, like a dead process.
        txConn.close();
        main.close();
      }
      return Promise.resolve();
    },
  };
}
