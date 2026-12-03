// The SQL port (ADR-0006 section 9). Everything above it is plain TypeScript, so the logic runs
// in Node tests on real SQLite. Two thin bindings exist: expoSqliteDriver.ts (the app) and
// nodeSqliteDriver.ts (the test folder).

export type SqlValue = string | number | null | Uint8Array;
export type SqlRow = Record<string, SqlValue>;
export type SqlParams = readonly SqlValue[];

export interface SqlStatements {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlParams): Promise<{ changes: number }>;
  get<T extends SqlRow = SqlRow>(sql: string, params?: SqlParams): Promise<T | null>;
  all<T extends SqlRow = SqlRow>(sql: string, params?: SqlParams): Promise<T[]>;
}

/** The statements of one exclusive transaction. Never use the outer driver inside it. */
export type SqlTx = SqlStatements;

export interface SqlDriver extends SqlStatements {
  /**
   * Runs `fn` in one exclusive transaction on its own connection: COMMIT when `fn` resolves,
   * ROLLBACK when it throws (the error is rethrown, mapped to a StorageError).
   */
  exclusiveTransaction<T>(fn: (tx: SqlTx) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
