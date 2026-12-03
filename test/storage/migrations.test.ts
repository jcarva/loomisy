import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

import { APP_MIGRATIONS } from '../../src/platform/storage/appMigrations';
import { StorageError } from '../../src/platform/storage/errors';
import {
  BUSY_TIMEOUT_MS,
  openDatabase,
  validateMigrations,
  type Migration,
} from '../../src/platform/storage/migrations';
import { createNodeSqliteDriver } from '../support/storage/nodeSqliteDriver';
import { createTempEnv, openTempStorage, type TempEnv } from '../support/storage/tempStorage';

let env: TempEnv;
beforeEach(() => {
  env = createTempEnv();
});
afterEach(() => env.cleanup());

const noLog = () => undefined;
const latest = APP_MIGRATIONS.length;

describe('migrations: an empty database reaches the current schema (T-1a)', () => {
  it('sets user_version, creates settings, enables WAL and the busy timeout', async () => {
    const s = await openTempStorage(env, { migrations: APP_MIGRATIONS });
    expect(await s.rawDriver.get('PRAGMA user_version')).toEqual({ user_version: latest });
    expect(await s.rawDriver.get('PRAGMA journal_mode')).toEqual({ journal_mode: 'wal' });
    expect(await s.rawDriver.get('PRAGMA busy_timeout')).toEqual({ timeout: BUSY_TIMEOUT_MS });
    expect(BUSY_TIMEOUT_MS).toBe(2000);
    expect(
      await s.rawDriver.all('SELECT type, name, sql FROM sqlite_master ORDER BY name'),
    ).toEqual([
      {
        type: 'table',
        name: 'settings',
        sql: 'CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID',
      },
    ]);
    await s.close();
  });

  it('starts at user_version 1 with settings only (reading R-1)', () => {
    expect(APP_MIGRATIONS.map((m) => m.version)).toEqual([1]);
  });
});

describe('migrations: each step runs once and a failure keeps earlier steps (T-1b, T-1c)', () => {
  const counting: Migration[] = [
    { version: 1, sql: ['CREATE TABLE ran (n INTEGER)', 'INSERT INTO ran VALUES (1)'] },
    { version: 2, sql: ['INSERT INTO ran VALUES (2)'] },
  ];

  it('runs every step once across two opens', async () => {
    const first = await openTempStorage(env, { migrations: counting });
    await first.close();
    const second = await openTempStorage(env, { migrations: counting });
    expect(await second.rawDriver.all('SELECT n FROM ran ORDER BY n')).toEqual([
      { n: 1 },
      { n: 2 },
    ]);
    expect(await second.rawDriver.get('PRAGMA user_version')).toEqual({ user_version: 2 });
    await second.close();
  });

  it('a step that throws gives STORE_UNAVAILABLE/MIGRATION_FAILED and leaves earlier steps', async () => {
    const failing: Migration[] = [
      { version: 1, sql: ['CREATE TABLE a (x INTEGER)'] },
      { version: 2, sql: ['CREATE TABLE b (x INTEGER)', 'INSERT INTO missing VALUES (1)'] },
    ];
    const logs: string[] = [];
    const driver = createNodeSqliteDriver(env.dbFile);
    const error = await openDatabase(driver, failing, (c) => void logs.push(c)).catch((e) => e);
    expect(error).toBeInstanceOf(StorageError);
    expect(error).toMatchObject({ code: 'STORE_UNAVAILABLE', reason: 'MIGRATION_FAILED' });
    expect(error.message).toBe('STORE_UNAVAILABLE');
    expect(logs).toEqual(['MIGRATION_FAILED']);
    expect(await driver.get('PRAGMA user_version')).toEqual({ user_version: 1 });
    const names = await driver.all<{ name: string }>('SELECT name FROM sqlite_master');
    expect(names.map((n) => n.name)).toEqual(['a']);
    await driver.close();
  });
});

describe('migrations: list validation (T-1d)', () => {
  it('rejects a gap, a duplicate and a list not starting at 1', () => {
    expect(() =>
      validateMigrations([
        { version: 1, sql: [] },
        { version: 3, sql: [] },
      ]),
    ).toThrow();
    expect(() =>
      validateMigrations([
        { version: 1, sql: [] },
        { version: 1, sql: [] },
      ]),
    ).toThrow();
    expect(() => validateMigrations([{ version: 2, sql: [] }])).toThrow();
  });

  it('accepts a contiguous list and an empty one', () => {
    expect(() =>
      validateMigrations([
        { version: 1, sql: [] },
        { version: 2, sql: [] },
      ]),
    ).not.toThrow();
    expect(() => validateMigrations([])).not.toThrow();
  });
});

describe('migrations: a newer database is reported, not overwritten (T-2)', () => {
  it('throws DB_NEWER and changes nothing', async () => {
    const seed = createNodeSqliteDriver(env.dbFile);
    await seed.exec('CREATE TABLE sentinel (v TEXT)');
    await seed.exec("INSERT INTO sentinel VALUES ('keep')");
    await seed.exec(`PRAGMA user_version = ${latest + 1}`);
    await seed.close();
    const hash = () => createHash('sha256').update(readFileSync(env.dbFile)).digest('hex');
    const before = hash();

    const driver = createNodeSqliteDriver(env.dbFile);
    const exclusive = jest.spyOn(driver, 'exclusiveTransaction');
    const error = await openDatabase(driver, APP_MIGRATIONS, noLog).catch((e) => e);
    expect(error).toMatchObject({ code: 'STORE_UNAVAILABLE', reason: 'DB_NEWER' });
    expect(exclusive).not.toHaveBeenCalled();
    await driver.close();

    const check = createNodeSqliteDriver(env.dbFile);
    expect(await check.get('PRAGMA user_version')).toEqual({ user_version: latest + 1 });
    expect(await check.all('SELECT v FROM sentinel')).toEqual([{ v: 'keep' }]);
    expect(await check.get('PRAGMA journal_mode')).toEqual({ journal_mode: 'delete' });
    await check.close();
    expect(hash()).toBe(before);
  });
});
