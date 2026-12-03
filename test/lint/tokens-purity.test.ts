import path from 'node:path';

import { ESLint } from 'eslint';

// The design tokens module must not import React or anything outside its folder (R-DS-39).
// Same method as domain-purity.test.ts: the real config, linted under virtual paths.
const root = path.resolve(__dirname, '../..');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const config = require('../../eslint.config.js');
const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: config });

async function ruleIds(source: string, virtualPath: string): Promise<string[]> {
  const [result] = await eslint.lintText(source, { filePath: path.join(root, virtualPath) });
  return result.messages.map((m) => m.ruleId ?? `fatal: ${m.message}`);
}

const FILES = ['src/ui/theme/tokens.ts', 'src/ui/theme/color.ts'];

describe.each(FILES)('tokens purity in %s', (file) => {
  it.each([
    ['react', "import { useState } from 'react';\nexport const a = useState;"],
    ['react-native', "import { View } from 'react-native';\nexport const a = View;"],
    ['an expo package', "import Constants from 'expo-constants';\nexport const a = Constants;"],
    ['the @/ alias', "import { keys } from '@/i18n/keys';\nexport const a = keys;"],
    [
      'a file outside the folder',
      "import { Screen } from '../screens/PlaceholderScreen';\nexport const a = Screen;",
    ],
    [
      'a ./.. path',
      "import { Screen } from './../screens/PlaceholderScreen';\nexport const a = Screen;",
    ],
  ])('rejects an import of %s', async (_label, source) => {
    expect(await ruleIds(source, file)).toContain('no-restricted-imports');
  });

  it.each([
    ['a dynamic import', "export const a = () => import('react');"],
    ['require()', "export const a = require('react');"],
  ])('rejects %s', async (_label, source) => {
    expect(await ruleIds(source, file)).toContain('no-restricted-syntax');
  });

  it('allows a same-folder relative import', async () => {
    const source = "import { contrastRatio } from './color';\nexport const a = contrastRatio;";
    expect(await ruleIds(source, file)).not.toContain('no-restricted-imports');
  });
});

describe('tokens purity elsewhere', () => {
  it('does not apply to other UI files', async () => {
    const ids = await ruleIds(
      "import React from 'react';\nexport const a = React;",
      'src/ui/screens/Foo.tsx',
    );
    expect(ids).not.toContain('no-restricted-imports');
  });
});
