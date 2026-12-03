import { StorageError, toStorageError } from './errors';
import type { StorageLog } from './log';
import type { SqlDriver, SqlRow } from './sqlDriver';

export type Migration = { readonly version: number; readonly sql: readonly string[] };

/** Main-connection busy timeout in ms (ADR-0006 section 10, reading R-9). */
export const BUSY_TIMEOUT_MS = 2000;

/** Versions must be 1, 2, 3, ... with no gap or duplicate. A broken list is a programming error. */
export function validateMigrations(migrations: readonly Migration[]): void {
  migrations.forEach((m, index) => {
    if (m.version !== index + 1) throw new Error('BAD_MIGRATION_LIST');
  });
}

async function userVersion(db: { get: SqlDriver['get'] }): Promise<number> {
  const row = await db.get<SqlRow>('PRAGMA user_version');
  return Number(row?.user_version ?? 0);
}

/**
 * Opens the database to the latest schema. Order: version check (a newer database is reported
 * before anything is written), WAL and busy timeout, then one exclusive transaction per pending
 * migration. `user_version` is set inside the transaction, so a step is all or nothing.
 */
export async function openDatabase(
  driver: SqlDriver,
  migrations: readonly Migration[],
  log: StorageLog,
): Promise<void> {
  validateMigrations(migrations);
  const latest = migrations.length;

  let current: number;
  try {
    current = await userVersion(driver);
  } catch (error) {
    throw new StorageError('STORE_UNAVAILABLE', 'OPEN_FAILED', error);
  }
  if (current > latest) {
    log('DB_NEWER');
    throw new StorageError('STORE_UNAVAILABLE', 'DB_NEWER');
  }

  try {
    const mode = await driver.get<SqlRow>('PRAGMA journal_mode = WAL');
    if (String(mode?.journal_mode).toLowerCase() !== 'wal') throw new Error('WAL_NOT_ENABLED');
    await driver.exec(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`);
  } catch (error) {
    throw new StorageError('STORE_UNAVAILABLE', 'OPEN_FAILED', error);
  }

  for (const migration of migrations) {
    if (migration.version <= current) continue;
    try {
      await driver.exclusiveTransaction(async (tx) => {
        if ((await userVersion(tx)) >= migration.version) return;
        for (const statement of migration.sql) await tx.exec(statement);
        await tx.exec(`PRAGMA user_version = ${migration.version}`);
      });
    } catch (error) {
      log('MIGRATION_FAILED');
      const mappedError = toStorageError(error);
      throw new StorageError('STORE_UNAVAILABLE', 'MIGRATION_FAILED', mappedError);
    }
  }
}
