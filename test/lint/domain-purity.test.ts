import path from 'node:path';

import { ESLint } from 'eslint';

// R-DET-1: src/domain is pure. Each source is linted with the repo's real ESLint config under a
// virtual path, so no impure file ever sits in src/domain/.
const root = path.resolve(__dirname, '../..');
// eslint.config.js is CommonJS; passing it as overrideConfig avoids ESLint's dynamic import().
// eslint-disable-next-line @typescript-eslint/no-require-imports
const config = require('../../eslint.config.js');
const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: config });

const domainFile = 'src/domain/geometry/foo.ts';

async function ruleIds(source: string, virtualPath: string = domainFile): Promise<string[]> {
  const [result] = await eslint.lintText(source, { filePath: path.join(root, virtualPath) });
  return result.messages.map((m) => m.ruleId ?? `fatal: ${m.message}`);
}

describe('domain purity: accepted', () => {
  it('accepts a pure file: relative import inside the domain, Math functions, typed arrays', async () => {
    const source = [
      "import { clamp } from '../math/clamp';",
      'export function pure(values: Float32Array): number {',
      '  const buffer = new Uint8Array(4);',
      '  return clamp(Math.max(Math.sqrt(values[0] ?? 0), buffer[0] ?? 0), 0, Math.PI);',
      '}',
    ].join('\n');
    expect(await ruleIds(source)).toEqual([]);
  });

  it('does not apply the purity rules outside src/domain', async () => {
    const ids = await ruleIds('export const a = Date.now();', 'src/ui/foo.ts');
    expect(ids).not.toContain('no-restricted-globals');
  });

  it('allows test tools in a domain test file, and rejects the same source in a domain file', async () => {
    const source = "import React from 'react';\nexport const a = [React, Date.now()];";
    expect(await ruleIds(source, 'src/domain/geometry/foo.test.ts')).toEqual([]);
    const ids = await ruleIds(source, 'src/domain/geometry/foo.ts');
    expect(ids).toContain('no-restricted-imports');
    expect(ids).toContain('no-restricted-globals');
  });
});

describe('domain purity: rejected, one forbidden thing at a time', () => {
  it.each([
    [
      'import of react',
      "import { useState } from 'react';\nexport const a = useState;",
      'no-restricted-imports',
    ],
    [
      'import of react-native',
      "import { View } from 'react-native';\nexport const a = View;",
      'no-restricted-imports',
    ],
    [
      'import of a Node built-in',
      "import fs from 'node:fs';\nexport const a = fs;",
      'no-restricted-imports',
    ],
    [
      'import through the @/ alias',
      "import { x } from '@/ui/x';\nexport const a = x;",
      'no-restricted-imports',
    ],
    [
      'relative import leaving the domain',
      "import { x } from '../../ui/screens/PlaceholderScreen';\nexport const a = x;",
      'import/no-restricted-paths',
    ],
    ['new Date()', 'export const a = new Date();', 'no-restricted-globals'],
    ['Date.now()', 'export const a = Date.now();', 'no-restricted-globals'],
    ['Intl', "export const a = new Intl.NumberFormat('en');", 'no-restricted-globals'],
    ['fetch', "export const a = fetch('x');", 'no-restricted-globals'],
    ['console', "export const a = console.log('x');", 'no-restricted-globals'],
    ['process', 'export const a = process.env;', 'no-restricted-globals'],
    ['setTimeout', 'export const a = setTimeout(() => 1, 1);', 'no-restricted-globals'],
    ['performance.now()', 'export const a = performance.now();', 'no-restricted-globals'],
    ['Math.random()', 'export const a = Math.random();', 'no-restricted-syntax'],
    ['require()', "export const a = require('x');", 'no-restricted-syntax'],
    ['dynamic import()', "export const a = import('./other');", 'no-restricted-syntax'],
  ])('rejects %s', async (_name, source, rule) => {
    expect(await ruleIds(source)).toContain(rule);
  });
});

describe('domain purity: known bypasses are closed', () => {
  it.each([
    ["Math['random']()", "export const a = Math['random']();", 'no-restricted-syntax'],
    [
      'destructuring from Math',
      'const { random } = Math;\nexport const a = random();',
      'no-restricted-syntax',
    ],
    ['aliasing Math', 'const M = Math;\nexport const a = M.max(1, 2);', 'no-restricted-syntax'],
    ['global.Date.now()', 'export const a = global.Date.now();', 'no-restricted-globals'],
    ['globalThis.Date.now()', 'export const a = globalThis.Date.now();', 'no-restricted-globals'],
    ['self', 'export const a = self;', 'no-restricted-globals'],
    ['eval', "export const a = eval('1');", 'no-restricted-globals'],
    ['new Function', "export const a = new Function('return 1');", 'no-restricted-globals'],
    ['Temporal', 'export const a = Temporal.Now.instant();', 'no-restricted-globals'],
    ['setImmediate', 'export const a = setImmediate(() => 1);', 'no-restricted-globals'],
    ['queueMicrotask', 'queueMicrotask(() => 1);\nexport const a = 1;', 'no-restricted-globals'],
    ['Buffer', "export const a = Buffer.from('x');", 'no-restricted-globals'],
    ['__dirname', 'export const a = __dirname;', 'no-restricted-globals'],
    ['__filename', 'export const a = __filename;', 'no-restricted-globals'],
    [
      'a JSX element',
      'export const a = <div />;',
      'no-restricted-syntax',
      'src/domain/geometry/foo.tsx',
    ],
    [
      'a JSX fragment',
      'export const a = <></>;',
      'no-restricted-syntax',
      'src/domain/geometry/foo.tsx',
    ],
    [
      'Date.now() in a .js file',
      'export const a = Date.now();',
      'no-restricted-globals',
      'src/domain/geometry/foo.js',
    ],
    [
      'Date.now() in a .mjs file',
      'export const a = Date.now();',
      'no-restricted-globals',
      'src/domain/geometry/foo.mjs',
    ],
    [
      'Date.now() in a .cjs file',
      'export const a = Date.now();',
      'no-restricted-globals',
      'src/domain/geometry/foo.cjs',
    ],
    [
      'react in a .jsx file',
      "import React from 'react';\nexport const a = React;",
      'no-restricted-imports',
      'src/domain/geometry/foo.jsx',
    ],
  ] as [string, string, string, string?][])('rejects %s', async (...row) => {
    // Rest parameters keep fn.length at 0, so Jest does not treat the 4th argument as a done callback.
    const [, source, rule, file] = row;
    expect(await ruleIds(source, file ?? domainFile)).toContain(rule);
  });
});
