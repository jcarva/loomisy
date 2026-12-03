import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

// Spike (LM-031 plan section 1): the Jest node project can load node:sqlite, WAL works, and a
// committed write on one connection is visible on a second one.
describe('node:sqlite under Jest', () => {
  it('opens a file database, enables WAL and shows commits across connections', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'loomisy-spike-'));
    const file = path.join(dir, 'spike.db');
    const a = new DatabaseSync(file);
    const b = new DatabaseSync(file);
    try {
      const mode = a.prepare('PRAGMA journal_mode = WAL').get() as { journal_mode: string };
      expect(mode.journal_mode).toBe('wal');
      a.exec('CREATE TABLE t (id INTEGER PRIMARY KEY, v TEXT)');
      a.exec("INSERT INTO t (v) VALUES ('x')");
      expect(b.prepare('SELECT v FROM t').all()).toEqual([{ v: 'x' }]);
    } finally {
      a.close();
      b.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
