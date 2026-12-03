import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

import type { FilePort } from '../../../src/platform/storage/filePort';

/** The test binding of the FilePort: node:fs on a temporary folder. */
export function createNodeFilePort(root: string): FilePort {
  const abs = (rel: string) => path.join(root, ...rel.split('/').filter((s) => s !== ''));
  return {
    write: (rel, bytes) => writeFile(abs(rel), bytes),
    move: (fromRel, toRel) => rename(abs(fromRel), abs(toRel)),
    remove: (rel) => rm(abs(rel), { force: true }),
    exists: async (rel) => {
      try {
        await stat(abs(rel));
        return true;
      } catch {
        return false;
      }
    },
    read: async (rel) => new Uint8Array(await readFile(abs(rel))),
    list: async (relDir) => {
      try {
        return await readdir(abs(relDir));
      } catch (error) {
        if ((error as { code?: string }).code === 'ENOENT') return [];
        throw error;
      }
    },
    ensureDir: async (relDir) => {
      await mkdir(abs(relDir), { recursive: true });
    },
  };
}
