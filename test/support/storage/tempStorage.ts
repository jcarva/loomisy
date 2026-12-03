import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { createDrawingStore, type DrawingStore } from '../../../src/platform/storage/drawingStore';
import { createFileStore, type FileStore } from '../../../src/platform/storage/fileStore';
import type { FilePort } from '../../../src/platform/storage/filePort';
import { openDatabase, type Migration } from '../../../src/platform/storage/migrations';
import { createSettingsStore, type SettingsStore } from '../../../src/platform/storage/settings';
import type { SqlDriver, SqlRow } from '../../../src/platform/storage/sqlDriver';
import { createWriteQueue, type WriteQueue } from '../../../src/platform/storage/writeQueue';
import { createFaultController, type Fault, type FaultController } from './faults';
import { createNodeFilePort } from './nodeFilePort';
import { createNodeSqliteDriver } from './nodeSqliteDriver';

/** A temporary folder holding one database file and one files folder. */
export type TempEnv = { dir: string; dbFile: string; filesDir: string; cleanup(): void };

export function createTempEnv(): TempEnv {
  const dir = mkdtempSync(path.join(tmpdir(), 'loomisy-storage-'));
  const filesDir = path.join(dir, 'files');
  mkdirSync(filesDir);
  return {
    dir,
    dbFile: path.join(dir, 'test.db'),
    filesDir,
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  };
}

export type TempStorage = {
  env: TempEnv;
  /** The real driver and port, without faults. */
  rawDriver: SqlDriver;
  rawPort: FilePort;
  /** The wrapped ones the store uses. */
  driver: SqlDriver;
  port: FilePort;
  faults: FaultController;
  queue: WriteQueue;
  files: FileStore;
  store: DrawingStore;
  settings: SettingsStore;
  /** Every code logged so far. */
  logs: string[];
  close(): Promise<void>;
};

/**
 * Opens a storage on `env`: real SQLite, the real file system, migrations run on the raw driver
 * (faults start counting after the open). Call it again on the same env to "restart".
 */
export async function openTempStorage(
  env: TempEnv,
  options: { migrations: readonly Migration[]; faults?: readonly Fault[] },
): Promise<TempStorage> {
  const logs: string[] = [];
  const log = (code: string) => void logs.push(code);
  const rawDriver = createNodeSqliteDriver(env.dbFile);
  try {
    await openDatabase(rawDriver, options.migrations, log);
  } catch (error) {
    await rawDriver.close();
    throw error;
  }
  const rawPort = createNodeFilePort(env.filesDir);
  const faults = createFaultController(options.faults);
  const driver = faults.wrapDriver(rawDriver);
  const port = faults.wrapPort(rawPort);
  const queue = createWriteQueue();
  const files = createFileStore(port);
  const store = createDrawingStore({ driver, files, queue, log });
  return {
    env,
    rawDriver,
    rawPort,
    driver,
    port,
    faults,
    queue,
    files,
    store,
    settings: createSettingsStore(store, log),
    logs,
    close: () => rawDriver.close(),
  };
}

/** Every table's rows (sorted by all columns; `settings` is WITHOUT ROWID) and `user_version`, for "database unchanged" checks. */
export async function snapshotDb(driver: SqlDriver): Promise<unknown> {
  const tables = await driver.all<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
  );
  const data: Record<string, SqlRow[]> = {};
  for (const { name } of tables) {
    const columns = await driver.all(`PRAGMA table_info("${name}")`);
    const order = columns.map((_c, i) => i + 1).join(', ');
    data[name] = await driver.all(
      `SELECT * FROM "${name}"${order === '' ? '' : ` ORDER BY ${order}`}`,
    );
  }
  const version = await driver.get('PRAGMA user_version');
  return { data, version };
}

/** All files under the files folder, as sorted relative `/` paths. */
export function listAllFiles(env: TempEnv): string[] {
  const out: string[] = [];
  const walk = (rel: string) => {
    for (const name of readdirSync(path.join(env.filesDir, rel))) {
      const next = rel === '' ? name : `${rel}/${name}`;
      if (statSync(path.join(env.filesDir, next)).isDirectory()) walk(next);
      else out.push(next);
    }
  };
  walk('');
  return out.sort();
}
