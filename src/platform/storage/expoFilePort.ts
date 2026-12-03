import { Directory, File, Paths } from 'expo-file-system';

import { toStorageError } from './errors';
import type { FilePort } from './filePort';

// The only importer of expo-file-system. Never `move(..., { overwrite: true })`: on Android that
// deletes the destination and then renames, which is not an atomic replace (plan section 2).
// No network API is used (C-07).

function make(root: Directory): FilePort {
  const file = (rel: string) => new File(root, ...rel.split('/'));
  const dir = (rel: string) => (rel === '' ? root : new Directory(root, ...rel.split('/')));
  const mapped = async <T>(fn: () => Promise<T> | T): Promise<T> => {
    try {
      return await fn();
    } catch (error) {
      throw toStorageError(error);
    }
  };

  return {
    write: (rel, bytes) => mapped(() => file(rel).write(bytes)),
    move: (fromRel, toRel) => mapped(() => file(fromRel).move(file(toRel))),
    remove: (rel) =>
      mapped(() => {
        const f = file(rel);
        if (f.exists) f.delete();
      }),
    exists: (rel) => mapped(() => file(rel).exists),
    read: (rel) => mapped(() => file(rel).bytes()),
    list: (relDir) =>
      mapped(() => {
        const d = dir(relDir);
        return d.exists ? d.list().map((entry) => entry.name) : [];
      }),
    ensureDir: (relDir) =>
      mapped(() => {
        dir(relDir).create({ intermediates: true, idempotent: true });
      }),
  };
}

/** Files that must survive: rooted at the document folder. */
export const createDocumentFilePort = (): FilePort => make(Paths.document);
/** Files the system may clear: rooted at the cache folder. */
export const createCacheFilePort = (): FilePort => make(Paths.cache);
