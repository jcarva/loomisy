import path from 'node:path';

import { ESLint } from 'eslint';

// LM-023: test code never ships. Policy: test/support is imported only from test/ and from test
// files under src/; non-test src/ files and all of app/ (test files included) may not.
// Each source is linted with the repo's real ESLint config under a
// virtual path (the same method as domain-purity.test.ts).
const root = path.resolve(__dirname, '../..');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const config = require('../../eslint.config.js');
const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: config });

async function ruleIds(source: string, virtualPath: string): Promise<string[]> {
  const [result] = await eslint.lintText(source, { filePath: path.join(root, virtualPath) });
  return result.messages.map((m) => m.ruleId ?? `fatal: ${m.message}`);
}

const importRender = (from: string) =>
  `import { render } from '${from}';\nexport const a = render;`;

describe('test code isolation: imports of test/ from shipped code', () => {
  it.each([
    ['a UI file', 'src/ui/screens/foo.ts', '../../../test/support/render'],
    ['an app route', 'app/foo.tsx', '../test/support/render'],
    ['a domain file', 'src/domain/geometry/foo.ts', '../../../test/support/render'],
  ])('rejects %s', async (_name, file, up) => {
    expect(await ruleIds(importRender(up), file)).toContain('import/no-restricted-paths');
  });

  it('keeps the domain zone: a domain file importing the UI still fails', async () => {
    const source = "import { x } from '../../ui/screens/PlaceholderScreen';\nexport const a = x;";
    expect(await ruleIds(source, 'src/domain/geometry/foo.ts')).toContain(
      'import/no-restricted-paths',
    );
  });

  it('accepts the same import from test/ and from a test file under src/', async () => {
    expect(await ruleIds(importRender('./support/render'), 'test/foo.test.ts')).toEqual([]);
    expect(
      await ruleIds(
        importRender('../../../test/support/render'),
        'src/domain/geometry/foo.test.ts',
      ),
    ).toEqual([]);
    expect(
      await ruleIds(importRender('../../../test/support/render'), 'src/ui/screens/foo.test.ts'),
    ).toEqual([]);
    expect(await ruleIds(importRender('../test/support/render'), 'src/x.test.ts')).toEqual([]);
  });

  it('rejects the import from a test file under app/ (Expo Router bundles all of app/)', async () => {
    expect(await ruleIds(importRender('../test/support/render'), 'app/foo.test.tsx')).toContain(
      'import/no-restricted-paths',
    );
  });
});

describe('test code isolation: the renderer stays reproducible', () => {
  const file = 'test/support/render/foo.ts';

  it.each([
    ['Math.random', 'export const a = Math.random();', 'no-restricted-syntax'],
    [
      'Math destructuring',
      'const { random } = Math;\nexport const a = random();',
      'no-restricted-syntax',
    ],
    ['Date.now()', 'export const a = Date.now();', 'no-restricted-globals'],
    ['performance', 'export const a = performance.now();', 'no-restricted-globals'],
    [
      'crypto',
      'export const a = crypto.getRandomValues(new Uint8Array(1));',
      'no-restricted-globals',
    ],
  ])('rejects %s', async (_name, source, rule) => {
    expect(await ruleIds(source, file)).toContain(rule);
  });

  it('accepts captured Math functions and Node imports', async () => {
    const source =
      "import { createHash } from 'node:crypto';\nexport const floor = Math.floor;\nexport const h = createHash;";
    expect(await ruleIds(source, file)).toEqual([]);
  });

  it('does not apply to test files in the renderer folder', async () => {
    expect(
      await ruleIds('export const a = process.hrtime.bigint();', 'test/support/render/x.test.ts'),
    ).toEqual([]);
  });
});
