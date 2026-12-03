import { StaleWrite, toStorageError } from './errors';
import type { FileStore } from './fileStore';
import { checkRelPath } from './filePort';
import type { StorageLog } from './log';
import type { SqlDriver, SqlStatements, SqlTx } from './sqlDriver';
import type { WriteQueue } from './writeQueue';

export type TxResult<T> = { kind: 'applied'; value: T } | { kind: 'stale' };
export type WriteResult<T> = TxResult<T>;

export type WritePlan<T> = {
  /** Written before the transaction, in order (R-CP-39). */
  files?: readonly { path: string; bytes: Uint8Array }[];
  /** By convention reads its target first; `stale` rolls everything back (R-CP-41). */
  transaction: (tx: SqlTx) => Promise<TxResult<T>>;
  /** Superseded files, deleted in order after the commit. */
  deleteAfterCommit?: readonly string[];
};

export type DrawingStore = {
  /** Reads on the main connection, outside the queue (WAL readers see the last commit). */
  read<T>(fn: (db: Pick<SqlStatements, 'get' | 'all'>) => Promise<T>): Promise<T>;
  /** The only write path: files, then one exclusive transaction, then ordered deletes. */
  write<T>(plan: WritePlan<T>): Promise<WriteResult<T>>;
  /** A queued job on the main connection, no transaction (LM-034: checkpoint and VACUUM). */
  maintenance<T>(fn: (db: SqlStatements) => Promise<T>): Promise<T>;
};

export function createDrawingStore(deps: {
  driver: SqlDriver;
  files: FileStore;
  queue: WriteQueue;
  log: StorageLog;
}): DrawingStore {
  const { driver, files, queue, log } = deps;

  async function removeCreated(created: readonly string[]): Promise<void> {
    try {
      await files.removeInOrder(created);
    } catch {
      // Best effort: whatever is left is an orphan for the next start's clean-up (R-CP-49).
    }
  }

  return {
    read(fn) {
      return fn({
        get: (sql, params) => driver.get(sql, params),
        all: (sql, params) => driver.all(sql, params),
      });
    },

    maintenance(fn) {
      return queue.enqueue(async () => {
        try {
          return await fn(driver);
        } catch (error) {
          throw toStorageError(error);
        }
      });
    },

    write<T>(plan: WritePlan<T>) {
      // A bad path is a programming error: throw before the job starts, never STORE_FAILED.
      for (const file of plan.files ?? []) checkRelPath(file.path);
      for (const rel of plan.deleteAfterCommit ?? []) checkRelPath(rel);
      return queue.enqueue(async (): Promise<WriteResult<T>> => {
        const created: string[] = [];
        let value: T | undefined;
        try {
          for (const file of plan.files ?? []) {
            await files.writeAtomic(file.path, file.bytes);
            created.push(file.path);
          }
          await driver.exclusiveTransaction(async (tx) => {
            const result = await plan.transaction(tx);
            if (result.kind === 'stale') throw new StaleWrite();
            value = result.value;
          });
        } catch (error) {
          await removeCreated(created);
          const mappedError = toStorageError(error);
          if (mappedError instanceof StaleWrite) {
            log('WRITE_STALE');
            return { kind: 'stale' };
          }
          throw mappedError;
        }
        try {
          await files.removeInOrder(plan.deleteAfterCommit ?? []);
        } catch {
          // The transaction has committed; the next start removes the orphan (R-CP-49, R-6).
          log('DELETE_AFTER_COMMIT_FAILED');
        }
        return { kind: 'applied', value: value as T };
      });
    },
  };
}
