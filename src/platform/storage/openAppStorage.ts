import { StorageError } from './errors';
import { createDrawingStore, type DrawingStore } from './drawingStore';
import { APP_MIGRATIONS } from './appMigrations';
import { createCacheFilePort, createDocumentFilePort } from './expoFilePort';
import { openExpoSqliteDriver } from './expoSqliteDriver';
import { createFileStore, type FileStore } from './fileStore';
import { devLog } from './log';
import { openDatabase } from './migrations';
import { createSettingsStore, type SettingsStore } from './settings';
import type { SqlDriver } from './sqlDriver';
import { createWriteQueue } from './writeQueue';

export type AppStorage = {
  store: DrawingStore;
  files: FileStore;
  cacheFiles: FileStore;
  settings: SettingsStore;
  close(): Promise<void>;
};

/** The app's storage. LM-033's start sequence calls this at step 1. */
export async function openAppStorage(): Promise<AppStorage> {
  let driver: SqlDriver;
  try {
    driver = await openExpoSqliteDriver();
  } catch (e) {
    throw new StorageError('STORE_UNAVAILABLE', 'OPEN_FAILED', e);
  }
  try {
    await openDatabase(driver, APP_MIGRATIONS, devLog);
  } catch (error) {
    await driver.close().catch(() => undefined);
    throw error;
  }
  const files = createFileStore(createDocumentFilePort());
  const cacheFiles = createFileStore(createCacheFilePort());
  const queue = createWriteQueue();
  const store = createDrawingStore({ driver, files, queue, log: devLog });
  return {
    store,
    files,
    cacheFiles,
    settings: createSettingsStore(store, devLog),
    close: () => queue.enqueue(() => driver.close()),
  };
}
