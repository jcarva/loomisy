import type { Migration } from './migrations';

// Plain SQL only (no STRICT, RETURNING, JSON functions or extensions): the same text runs on the
// SQLite in Node (tests) and in expo-sqlite (the phone). Released steps are never edited; a later
// item appends the next version (LM-032 adds version 2).
export const APP_MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    sql: ['CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID'],
  },
];
