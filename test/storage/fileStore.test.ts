import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { StorageError } from '../../src/platform/storage/errors';
import { checkRelPath, type FilePort } from '../../src/platform/storage/filePort';
import { createFileStore } from '../../src/platform/storage/fileStore';
import { createFaultController } from '../support/storage/faults';
import { createNodeFilePort } from '../support/storage/nodeFilePort';
import { createTempEnv, listAllFiles, type TempEnv } from '../support/storage/tempStorage';

let env: TempEnv;
beforeEach(() => {
  env = createTempEnv();
});
afterEach(() => env.cleanup());

const data = (...n: number[]) => new Uint8Array(n);

describe('FileStore.writeAtomic (T-10)', () => {
  it('creates parent folders and writes the exact bytes', async () => {
    const files = createFileStore(createNodeFilePort(env.filesDir));
    await files.writeAtomic('a/b/c.bin', data(1, 2, 3));
    expect(listAllFiles(env)).toEqual(['a/b/c.bin']);
    expect(Array.from(await files.read('a/b/c.bin'))).toEqual([1, 2, 3]);
    expect(await files.exists('a/b/c.bin')).toBe(true);
    expect(await files.list('a/b')).toEqual(['c.bin']);
    expect(await files.list('missing')).toEqual([]);
  });

  it('the final file appears only after the rename: a crash at move leaves the .tmp', async () => {
    const faults = createFaultController([{ op: 'move', nth: 1, kind: 'crash' }]);
    const files = createFileStore(faults.wrapPort(createNodeFilePort(env.filesDir)));
    await expect(files.writeAtomic('x/f', data(7))).rejects.toBeInstanceOf(StorageError);
    expect(faults.crashed).toBe(true);
    expect(listAllFiles(env)).toEqual(['x/f.tmp']);
  });

  it('replaces a leftover .tmp and an existing unreferenced final file', async () => {
    mkdirSync(path.join(env.filesDir, 'x'));
    writeFileSync(path.join(env.filesDir, 'x/f.tmp'), 'half');
    writeFileSync(path.join(env.filesDir, 'x/f'), 'old');
    const files = createFileStore(createNodeFilePort(env.filesDir));
    await files.writeAtomic('x/f', data(5, 5));
    expect(listAllFiles(env)).toEqual(['x/f']);
    expect(Array.from(await files.read('x/f'))).toEqual([5, 5]);
  });

  it('removes its .tmp and maps a full disk on failure', async () => {
    const faults = createFaultController([{ op: 'move', nth: 1, kind: 'noSpace' }]);
    const files = createFileStore(faults.wrapPort(createNodeFilePort(env.filesDir)));
    const error = await files.writeAtomic('x/f', data(1)).catch((e) => e);
    expect(error).toMatchObject({ code: 'STORAGE_FULL', message: 'STORAGE_FULL' });
    expect(error.message).not.toContain('x/f');
    expect(listAllFiles(env)).toEqual([]);
  });

  it('never calls move with the final path existing (no overwrite)', async () => {
    const inner = createNodeFilePort(env.filesDir);
    const existsAtMove: boolean[] = [];
    const port: FilePort = {
      ...inner,
      move: async (from, to) => {
        existsAtMove.push(await inner.exists(to));
        return inner.move(from, to);
      },
    };
    writeFileSync(path.join(env.filesDir, 'f'), 'old');
    await createFileStore(port).writeAtomic('f', data(1));
    expect(existsAtMove).toEqual([false]);
  });
});

describe('FileStore.removeInOrder (T-10)', () => {
  it('removes in order and ignores missing files', async () => {
    writeFileSync(path.join(env.filesDir, 'a'), '1');
    writeFileSync(path.join(env.filesDir, 'c'), '3');
    const inner = createNodeFilePort(env.filesDir);
    const calls: string[] = [];
    const port: FilePort = {
      ...inner,
      remove: async (rel) => (calls.push(rel), inner.remove(rel)),
    };
    await createFileStore(port).removeInOrder(['c', 'missing', 'a']);
    expect(calls).toEqual(['c', 'missing', 'a']);
    expect(listAllFiles(env)).toEqual([]);
  });
});

describe('checkRelPath (T-10)', () => {
  it.each(['../x', '/x', 'a//b', 'a/./b', '', 'x.tmp', 'a/../b', 'a/b.tmp'])(
    'rejects %j',
    (rel) => {
      expect(() => checkRelPath(rel)).toThrow('BAD_REL_PATH');
    },
  );

  it.each(['x', 'a/b', 'drawings/id/page-1.png', 'a.b/c'])('accepts %j', (rel) => {
    expect(() => checkRelPath(rel)).not.toThrow();
  });

  it('the store rejects a bad path before touching the port', async () => {
    const files = createFileStore(createNodeFilePort(env.filesDir));
    await expect(files.writeAtomic('../x', data(1))).rejects.toThrow('BAD_REL_PATH');
    await expect(files.removeInOrder(['x.tmp'])).rejects.toThrow('BAD_REL_PATH');
  });
});
