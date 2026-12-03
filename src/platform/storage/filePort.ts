// The file port (ADR-0006 section 6): seven operations over one root folder. Paths are relative
// and `/`-separated. Bindings: expoFilePort.ts (the app) and nodeFilePort.ts (the test folder).

export interface FilePort {
  write(rel: string, bytes: Uint8Array): Promise<void>;
  move(fromRel: string, toRel: string): Promise<void>;
  /** A missing file is fine. */
  remove(rel: string): Promise<void>;
  exists(rel: string): Promise<boolean>;
  read(rel: string): Promise<Uint8Array>;
  /** Names of the entries directly inside `relDir` (a missing folder lists nothing). */
  list(relDir: string): Promise<string[]>;
  ensureDir(relDir: string): Promise<void>;
}

export const TMP_SUFFIX = '.tmp';

/**
 * Relative, `/`-separated, no `..`, `.` or empty segment, no leading `/`, not ending in `.tmp`.
 * A bad path is a programming error: this throws a plain Error.
 */
export function checkRelPath(rel: string): void {
  const segments = rel.split('/');
  const bad =
    rel === '' ||
    rel.endsWith(TMP_SUFFIX) ||
    segments.some((s) => s === '' || s === '.' || s === '..' || s.includes('\\'));
  if (bad) throw new Error('BAD_REL_PATH');
}
