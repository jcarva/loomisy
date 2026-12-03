import {
  isFileSystemFull,
  isSqliteFull,
  StorageError,
  toStorageError,
} from '../../src/platform/storage/errors';

describe('error classifiers (T-13)', () => {
  it.each([
    [{ errcode: 13 }],
    [{ errcode: 13 | 0x100 }],
    [new Error('Call to function NativeDatabase.run has been rejected: database or disk is full')],
    [{ message: 'SQLITE_FULL' }],
  ])('SQLite full: %j', (error) => {
    expect(isSqliteFull(error)).toBe(true);
    expect(toStorageError(error)).toMatchObject({ code: 'STORAGE_FULL', reason: 'SQLITE_FULL' });
  });

  it.each([
    [{ code: 'ENOSPC' }],
    [new Error('ENOSPC (No space left on device)')],
    ['No space left on device'],
    [new Error('The file could not be saved: there is not enough space on the device.')],
    [new Error('NSCocoaErrorDomain Code=640 "You can\u2019t save the file"')],
    [new Error('NSFileWriteOutOfSpaceError')],
    ['Not enough space'],
  ])('file system full: %j', (error) => {
    expect(isFileSystemFull(error)).toBe(true);
    expect(toStorageError(error)).toMatchObject({ code: 'STORAGE_FULL', reason: 'FS_FULL' });
  });

  it.each([[{ errcode: 5 }], [{ code: 'EACCES' }], [new Error('boom')], [undefined], [null]])(
    'everything else is STORE_FAILED: %j',
    (error) => {
      expect(isSqliteFull(error)).toBe(false);
      expect(isFileSystemFull(error)).toBe(false);
      expect(toStorageError(error)).toMatchObject({ code: 'STORE_FAILED' });
    },
  );

  it('the message is the code only and the cause stays in memory', () => {
    const cause = new Error('/data/user/0/app/files/secret-path database or disk is full');
    const error = toStorageError(cause) as StorageError;
    expect(error.message).toBe('STORAGE_FULL');
    expect(error.cause).toBe(cause);
    expect(new StorageError('STORE_UNAVAILABLE', 'DB_NEWER').message).toBe('STORE_UNAVAILABLE');
  });

  it('a StorageError passes through unchanged', () => {
    const own = new StorageError('STORE_UNAVAILABLE', 'DB_NEWER');
    expect(toStorageError(own)).toBe(own);
  });
});
