export type StorageErrorCode = 'STORAGE_FULL' | 'STORE_UNAVAILABLE' | 'STORE_FAILED';

/**
 * The only error the storage layer throws on purpose. `message` is the code alone; `cause` stays
 * in memory for debugging and is never logged (R-PV-12).
 */
export class StorageError extends Error {
  readonly code: StorageErrorCode;
  readonly reason: string;

  constructor(code: StorageErrorCode, reason: string, cause?: unknown) {
    super(code, cause === undefined ? undefined : { cause });
    this.name = 'StorageError';
    this.code = code;
    this.reason = reason;
  }
}

/** Thrown inside a transaction to end a stale write as a rollback (R-CP-41). */
export class StaleWrite extends Error {
  constructor() {
    super('WRITE_STALE');
    this.name = 'StaleWrite';
  }
}

const SQLITE_FULL = 13;

function field(error: unknown, key: string): unknown {
  return typeof error === 'object' && error !== null
    ? (error as Record<string, unknown>)[key]
    : undefined;
}

function messageOf(error: unknown): string {
  const message = field(error, 'message');
  return typeof message === 'string' ? message : typeof error === 'string' ? error : '';
}

/** SQLite "database or disk is full": node:sqlite (errcode) and expo-sqlite (message text). */
export function isSqliteFull(error: unknown): boolean {
  const errcode = field(error, 'errcode');
  if (
    typeof errcode === 'number' &&
    (errcode === SQLITE_FULL || (errcode & 0xff) === SQLITE_FULL)
  ) {
    return true;
  }
  return /database or disk is full|SQLITE_FULL/i.test(messageOf(error));
}

/**
 * File system full: a Node-style code, the Android message text, or the iOS text
 * (`NSFileWriteOutOfSpaceError`, Cocoa code 640).
 */
export function isFileSystemFull(error: unknown): boolean {
  return (
    field(error, 'code') === 'ENOSPC' ||
    /ENOSPC|No space left on device|not enough space|NSFileWriteOutOfSpaceError|Code=640/i.test(
      messageOf(error),
    )
  );
}

/** Maps anything to a StorageError. StorageError and StaleWrite pass through unchanged. */
export function toStorageError(error: unknown): StorageError | StaleWrite {
  if (error instanceof StorageError || error instanceof StaleWrite) return error;
  if (isSqliteFull(error)) return new StorageError('STORAGE_FULL', 'SQLITE_FULL', error);
  if (isFileSystemFull(error)) return new StorageError('STORAGE_FULL', 'FS_FULL', error);
  return new StorageError('STORE_FAILED', 'UNKNOWN', error);
}
