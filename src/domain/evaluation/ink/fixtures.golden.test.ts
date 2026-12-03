import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { EVALUATION_VERSION } from '../constants';
import { checkGoldens } from '../../../../test/support/render/golden';
import { RENDERER_VERSION } from '../../../../test/support/render';
import {
  goldenEntry,
  INK_SCENE_NAMES,
  renderScene,
} from '../../../../test/support/evaluation/ink-scenes';
import { extractInk } from './extract';

const GOLDEN_FILE = join(__dirname, 'goldens', 'ink.json');

describe('golden values of the ink map and skeleton (AC-EV-41)', () => {
  const computed: Record<string, Record<string, unknown>> = {};

  it('has the 15 fixtures of the plan', () => {
    expect(INK_SCENE_NAMES).toHaveLength(15);
    expect(RENDERER_VERSION).toBeLessThan(1000);
  });

  it.each(INK_SCENE_NAMES)(
    'computes %s',
    (name) => {
      const { page } = renderScene(name);
      computed[name] = goldenEntry(page, extractInk(page));
      expect(computed[name].width).toBe(page.width);
    },
    20000,
  );

  it('computes the same entry again in a fresh module registry', () => {
    const { page } = renderScene('clean-a4');
    let again: Record<string, unknown> | undefined;
    jest.isolateModules(() => {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const other = require('./extract') as typeof import('./extract');
      again = goldenEntry(page, other.extractInk(page));
    });
    expect(again).toEqual(computed['clean-a4']);
  }, 20000);

  it('needs an EVALUATION_VERSION bump when the output changes on an unchanged page', () => {
    // A renderer-only bump may rewrite the file; this keeps it from hiding an output change.
    if (!existsSync(GOLDEN_FILE)) return;
    const stored = JSON.parse(readFileSync(GOLDEN_FILE, 'utf8')) as {
      inkGoldenVersion: number;
      fixtures: Record<string, Record<string, unknown>>;
    };
    const storedEvaluation = Math.floor(stored.inkGoldenVersion / 1000);
    const keys = ['inkSha256', 'skeletonSha256', 'outerSha256'];
    const stale: string[] = [];
    for (const [name, entry] of Object.entries(computed)) {
      const before = stored.fixtures[name];
      if (!before || before.pageSha256 !== entry.pageSha256) continue;
      if (keys.some((k) => before[k] !== entry[k])) stale.push(name);
    }
    if (stale.length > 0) expect(EVALUATION_VERSION).toBeGreaterThan(storedEvaluation);
  });

  it('match goldens/ink.json (regenerate with UPDATE_GOLDENS=1 after bumping a version)', () => {
    expect(Object.keys(computed)).toHaveLength(INK_SCENE_NAMES.length);
    checkGoldens(GOLDEN_FILE, EVALUATION_VERSION * 1000 + RENDERER_VERSION, computed, {
      versionKey: 'inkGoldenVersion',
      versionName: 'EVALUATION_VERSION (or RENDERER_VERSION)',
    });
  });
});
