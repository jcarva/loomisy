import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

// LM-031 T-11: static checks on shipped code (src/ and app/, test files excluded). Each rule has
// a positive and a negative fixture. ESLint config is not used: eslint.config.js has other owners.

const root = path.resolve(__dirname, '../..');

type Rule = {
  name: string;
  /** Returns a description for each violation found in `text` of `file` (a `/` path from root). */
  check(file: string, text: string): string[];
};

function importsOf(text: string): string[] {
  const found: string[] = [];
  const pattern =
    /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bimport\s+)['"`]([^'"`]+)['"`]/g;
  for (const match of text.matchAll(pattern)) found.push(match[1]);
  return found;
}

/** A package may be imported only by one file. */
const onlyIn = (pkg: string, owner: string): Rule => ({
  name: `${pkg} is imported only in ${owner}`,
  check: (file, text) =>
    file === owner
      ? []
      : importsOf(text)
          .filter((m) => m === pkg || m.startsWith(`${pkg}/`))
          .map((m) => `imports ${m}`),
});

const NETWORK_APIS = [
  'downloadFileAsync',
  'createDownloadResumable',
  'createUploadTask',
  'createDownloadTask',
  'uploadAsync',
  'downloadAsync',
  'pickFileAsync',
  'pickDirectoryAsync',
];

const RULES: Rule[] = [
  onlyIn('expo-sqlite', 'src/platform/storage/expoSqliteDriver.ts'),
  onlyIn('expo-file-system', 'src/platform/storage/expoFilePort.ts'),
  onlyIn('expo-crypto', 'src/platform/cryptoIds.ts'),
  {
    name: 'no node: import and no test/ import in shipped code',
    check: (_file, text) =>
      importsOf(text)
        .filter((m) => m.startsWith('node:') || /(^|\/)test(\/|$)/.test(m))
        .map((m) => `imports ${m}`),
  },
  {
    name: 'no non-exclusive withTransactionAsync (R-CP-36)',
    check: (_file, text) =>
      /\bwithTransactionAsync\b/.test(text) ? ['uses withTransactionAsync'] : [],
  },
  {
    name: 'no expo-file-system network API (C-07, R-PV-3)',
    check: (_file, text) => [
      ...NETWORK_APIS.filter((api) => new RegExp(`\\b${api}\\b`).test(text)).map(
        (api) => `uses ${api}`,
      ),
      ...importsOf(text)
        .filter((m) => m === 'expo-file-system/legacy')
        .map((m) => `imports ${m}`),
    ],
  },
  {
    name: 'no global network client (C-07, R-PV-3)',
    check: (_file, text) => [
      ...['fetch', 'XMLHttpRequest', 'WebSocket']
        // Not a property or a declaration of our own: `x.fetch`, `function fetch`.
        .filter((api) => new RegExp(`(?<![.\\w$])${api}\\b(?!\\s*:)`).test(text))
        .map((api) => `uses ${api}`),
      ...importsOf(text)
        .filter((m) => m === 'expo/fetch' || m.startsWith('expo/fetch/'))
        .map((m) => `imports ${m}`),
    ],
  },
];

function shippedFiles(): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const rel = `${dir}/${entry.name}`;
      if (entry.isDirectory()) walk(rel);
      else if (
        /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name) &&
        !/\.test\.[jt]sx?$/.test(entry.name)
      ) {
        out.push(rel);
      }
    }
  };
  for (const dir of ['src', 'app']) walk(dir);
  return out;
}

describe('storage boundaries in shipped code', () => {
  const files = shippedFiles();

  it('scans the storage files', () => {
    expect(files).toEqual(
      expect.arrayContaining([
        'src/platform/storage/expoSqliteDriver.ts',
        'src/platform/storage/expoFilePort.ts',
        'src/platform/cryptoIds.ts',
      ]),
    );
  });

  it.each(RULES.map((r) => [r.name, r] as const))('%s', (_name, rule) => {
    const violations = files.flatMap((file) =>
      rule.check(file, readFileSync(path.join(root, file), 'utf8')).map((v) => `${file}: ${v}`),
    );
    expect(violations).toEqual([]);
  });
});

describe('storage boundary rules catch their fixtures', () => {
  const rule = (name: string) => RULES.find((r) => r.name.includes(name)) as Rule;

  it('package ownership', () => {
    const sqlite = rule('expo-sqlite');
    expect(sqlite.check('src/x/other.ts', "import { a } from 'expo-sqlite';")).toHaveLength(1);
    expect(
      sqlite.check('src/platform/storage/expoSqliteDriver.ts', "import { a } from 'expo-sqlite';"),
    ).toEqual([]);
    // Same basename in another folder is not the owner (S-2).
    expect(
      sqlite.check('src/other/expoSqliteDriver.ts', "import { a } from 'expo-sqlite';"),
    ).toHaveLength(1);
    // Backtick specifiers (S-2).
    expect(sqlite.check('src/x/other.ts', 'await import(`expo-sqlite`);')).toHaveLength(1);
    expect(sqlite.check('src/x/other.ts', 'require(`expo-sqlite`)')).toHaveLength(1);
    expect(sqlite.check('src/x/other.ts', "import { a } from './expo-sqlite-notes';")).toEqual([]);
    const fs = rule('expo-file-system');
    expect(fs.check('src/x/other.ts', "import { File } from 'expo-file-system';")).toHaveLength(1);
    expect(fs.check('src/x/other.ts', "require('expo-file-system/legacy')")).toHaveLength(1);
    expect(
      fs.check('src/platform/storage/expoFilePort.ts', "import { File } from 'expo-file-system';"),
    ).toEqual([]);
    const crypto = rule('expo-crypto');
    expect(crypto.check('app/index.tsx', "import * as C from 'expo-crypto';")).toHaveLength(1);
    expect(
      crypto.check('src/other/cryptoIds.ts', "import * as C from 'expo-crypto';"),
    ).toHaveLength(1);
    expect(crypto.check('src/platform/cryptoIds.ts', "import * as C from 'expo-crypto';")).toEqual(
      [],
    );
  });

  it('node: and test/ imports', () => {
    const r = rule('node:');
    expect(r.check('src/a.ts', "import fs from 'node:fs';")).toHaveLength(1);
    expect(
      r.check('src/a.ts', "import { x } from '../../test/support/storage/faults';"),
    ).toHaveLength(1);
    expect(r.check('src/a.ts', "import { x } from './latest';")).toEqual([]);
  });

  it('non-exclusive transactions', () => {
    const r = rule('withTransactionAsync');
    expect(r.check('src/a.ts', 'await db.withTransactionAsync(async () => {});')).toHaveLength(1);
    expect(r.check('src/a.ts', 'await db.withExclusiveTransactionAsync(async () => {});')).toEqual(
      [],
    );
  });

  it('network APIs', () => {
    const r = rule('network');
    for (const api of NETWORK_APIS) expect(r.check('src/a.ts', `${api}(url);`)).toHaveLength(1);
    expect(r.check('src/a.ts', "import * as L from 'expo-file-system/legacy';")).toHaveLength(1);
    expect(r.check('src/a.ts', 'file.write(bytes); file.move(other);')).toEqual([]);
  });

  it('global network clients (S-1)', () => {
    const r = rule('global network client');
    expect(r.check('src/a.ts', "await fetch('https://example.org');")).toHaveLength(1);
    expect(r.check('src/a.ts', 'const x = new XMLHttpRequest();')).toHaveLength(1);
    expect(r.check('src/a.ts', "new WebSocket('wss://example.org')")).toHaveLength(1);
    expect(r.check('src/a.ts', 'globalThis.fetch(u)')).toEqual([]);
    expect(r.check('src/a.ts', "import { fetch } from 'expo/fetch';")).toHaveLength(2);
    expect(r.check('src/a.ts', "import f from 'expo/fetch';")).toContain('imports expo/fetch');
    expect(r.check('src/a.ts', 'prefetch(x); const refetch = 1; api.fetch(1);')).toEqual([]);
  });

  it('file picker APIs (S-3)', () => {
    const r = rule('network API');
    expect(r.check('src/a.ts', 'await File.pickFileAsync();')).toHaveLength(1);
    expect(r.check('src/a.ts', 'await Directory.pickDirectoryAsync();')).toHaveLength(1);
  });
});
