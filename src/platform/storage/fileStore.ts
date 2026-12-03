import { toStorageError } from './errors';
import { checkRelPath, TMP_SUFFIX, type FilePort } from './filePort';

export type FileStore = {
  /** `<rel>.tmp`, then rename. A leftover `.tmp` or an unreferenced final file is replaced. */
  writeAtomic(rel: string, bytes: Uint8Array): Promise<void>;
  read(rel: string): Promise<Uint8Array>;
  exists(rel: string): Promise<boolean>;
  list(relDir: string): Promise<string[]>;
  /** Removes the files one by one, in order. Missing files are fine. */
  removeInOrder(rels: readonly string[]): Promise<void>;
};

function parentOf(rel: string): string | null {
  const at = rel.lastIndexOf('/');
  return at === -1 ? null : rel.slice(0, at);
}

async function mapped<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    throw toStorageError(error);
  }
}

export function createFileStore(port: FilePort): FileStore {
  return {
    async writeAtomic(rel, bytes) {
      checkRelPath(rel);
      const tmp = rel + TMP_SUFFIX;
      try {
        const parent = parentOf(rel);
        if (parent !== null) await port.ensureDir(parent);
        await port.remove(tmp);
        await port.write(tmp, bytes);
        // Names are unique (ADR-0006 section 6): a file already at the final name is an
        // unreferenced leftover, and replacing it is safe. A rename never overwrites (R-5).
        if (await port.exists(rel)) await port.remove(rel);
        await port.move(tmp, rel);
      } catch (error) {
        try {
          await port.remove(tmp);
        } catch {
          // The original error matters more; a leftover .tmp is an orphan for the next start.
        }
        throw toStorageError(error);
      }
    },

    read(rel) {
      checkRelPath(rel);
      return mapped(() => port.read(rel));
    },

    exists(rel) {
      checkRelPath(rel);
      return mapped(() => port.exists(rel));
    },

    list(relDir) {
      if (relDir !== '') checkRelPath(relDir);
      return mapped(() => port.list(relDir));
    },

    async removeInOrder(rels) {
      for (const rel of rels) checkRelPath(rel);
      await mapped(async () => {
        for (const rel of rels) await port.remove(rel);
      });
    },
  };
}
