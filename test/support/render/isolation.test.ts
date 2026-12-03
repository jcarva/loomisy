import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';

import { RENDERER_SENTINEL } from './render';

const root = resolve(__dirname, '../../..');

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return sources(full);
    return /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(name) ? [full] : [];
  });
}

describe('test code never ships', () => {
  // Policy: test files under src/ may import test support (they are not bundled); every other
  // file under src/ and everything under app/ (test files included) must not name it.
  const isSrcTest = (file: string) =>
    file.startsWith(join(root, 'src') + sep) && /\.test\.[^/\\]+$/.test(file);

  it('no shipped file under src/ or app/ names the test support path or the sentinel', () => {
    const offenders = [join(root, 'src'), join(root, 'app')]
      .flatMap(sources)
      .filter((file) => !isSrcTest(file))
      .filter((file) => {
        const text = readFileSync(file, 'utf8');
        return text.includes('test/support') || text.includes(RENDERER_SENTINEL);
      });
    expect(offenders).toEqual([]);
  });

  it('the bundle check script carries the exact sentinel the renderer writes', () => {
    const text = readFileSync(join(root, 'scripts/export-check.mjs'), 'utf8');
    expect(text).toContain(`'${RENDERER_SENTINEL}'`);
  });
});
