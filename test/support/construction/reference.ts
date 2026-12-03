/**
 * Stored reference cases for `construct` (R-DET-2): the case list, the tolerance comparison
 * and the update path. Test code only; never bundled. Inputs are synthetic landmarks (C-09).
 *
 * Update: `UPDATE_GOLDENS=1 npx jest src/domain/construction/reference.test.ts` rewrites the
 * files through prettier (so `format:check` passes). It refuses to write when `CI` is set.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { construct } from '../../../src/domain/construction/construct';
import type {
  ConstructionInput,
  ConstructResult,
  HeadPose,
  ProportionMode,
} from '../../../src/domain/construction/types';
import { defaultFace, syntheticInput, type SyntheticFace } from './synthetic';

export const REFERENCE_DIR = join(__dirname, 'reference');

export interface ReferenceFile {
  name: string;
  input: ConstructionInput;
  options: { proportionMode: ProportionMode };
  expected: ConstructResult;
}

export interface ReferenceCase {
  name: string;
  input: ConstructionInput;
  options: { proportionMode: ProportionMode };
}

const pose = (yaw: number, pitch: number, roll: number): HeadPose => ({ yaw, pitch, roll });
const make = (
  name: string,
  p: HeadPose,
  proportionMode: ProportionMode,
  extra: Partial<SyntheticFace> = {},
): ReferenceCase => ({
  name,
  input: syntheticInput({ ...defaultFace(p), ...extra }),
  options: { proportionMode },
});

/** Every pose avoids the cut-offs (5, 15, 25) and the clip thresholds. */
export const REFERENCE_CASES: readonly ReferenceCase[] = [
  make('front-fitted', pose(0, 0, 0), 'fitted'),
  make('yaw30-pitch10', pose(30, 10, 0), 'fitted'),
  make('yaw-45-pitch-20-roll20', pose(-45, -20, 20), 'fitted'),
  make('yaw45-pitch20-roll-20', pose(45, 20, -20), 'fitted'),
  make('pitch15', pose(0, 15, 0), 'fitted'),
  make('yaw-10-roll12', pose(-10, 0, 12), 'fitted'),
  make('yaw20-clamp-ends', pose(20, 0, 0), 'fitted', {
    proportions: { tN: 0.85, tC: 0.5, wC: 0.8, jaw: { y: -1.1, z: -1 / 6 } },
  }),
  make('ideal-yaw3-pitch-3', pose(3, -3, 0), 'ideal'),
  make('reject-yaw50', pose(50, 0, 0), 'fitted'),
];

export function referencePath(name: string): string {
  return join(REFERENCE_DIR, `${name}.json`);
}

export function readReference(name: string): ReferenceFile {
  return JSON.parse(readFileSync(referencePath(name), 'utf8')) as ReferenceFile;
}

/** The plain-JSON form of what `construct` returns for a case. */
export function computeReference(c: ReferenceCase): ReferenceFile {
  const expected = JSON.parse(JSON.stringify(construct(c.input, c.options))) as ConstructResult;
  return { name: c.name, input: c.input, options: c.options, expected };
}

/** Tolerances of I-11. */
export const TOLERANCE = Object.freeze({ image: 0.02, head: 2e-4, model: 1e-6 });

/**
 * Compares a stored result with a computed one. Returns the problems found (empty = match),
 * each naming the case, the line and the point index.
 */
export function compareResults(
  name: string,
  stored: ConstructResult,
  actual: ConstructResult,
): string[] {
  const problems: string[] = [];
  const num = (label: string, a: unknown, b: unknown, tol: number) => {
    if (typeof a !== 'number' || typeof b !== 'number' || !(Math.abs(a - b) <= tol)) {
      problems.push(`${name}: ${label}: stored ${String(a)}, got ${String(b)} (tolerance ${tol})`);
    }
  };
  const exact = (label: string, a: unknown, b: unknown) => {
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      problems.push(`${name}: ${label}: stored ${JSON.stringify(a)}, got ${JSON.stringify(b)}`);
    }
  };
  exact('ok', stored.ok, actual.ok);
  if (!stored.ok || !actual.ok) {
    if (!stored.ok && !actual.ok) {
      exact('reason', stored.reason, actual.reason);
      exact('messageKey', stored.messageKey, actual.messageKey);
    }
    return problems;
  }
  const sm = stored.model;
  const am = actual.model;
  num('model.frame.c.x', sm.frame.c.x, am.frame.c.x, TOLERANCE.image);
  num('model.frame.c.y', sm.frame.c.y, am.frame.c.y, TOLERANCE.image);
  num('model.frame.r', sm.frame.r, am.frame.r, TOLERANCE.image);
  exact('model.frame.roll', sm.frame.roll, am.frame.roll);
  exact('model.yaw', sm.yaw, am.yaw);
  exact('model.pitch', sm.pitch, am.pitch);
  exact('model.proportionMode', sm.proportionMode, am.proportionMode);
  for (const k of ['tH', 'tN', 'tC', 'wC', 'residual'] as const) {
    num(`model.${k}`, sm[k], am[k], TOLERANCE.model);
  }
  num('model.jaw.y', sm.jaw.y, am.jaw.y, TOLERANCE.model);
  num('model.jaw.z', sm.jaw.z, am.jaw.z, TOLERANCE.model);

  exact(
    'stage ids',
    stored.stages.map((s) => s.id),
    actual.stages.map((s) => s.id),
  );
  stored.stages.forEach((ss, i) => {
    const as = actual.stages[i];
    if (!as || as.id !== ss.id) return;
    exact(`${ss.id} titleKey`, ss.titleKey, as.titleKey);
    exact(`${ss.id} instructionKey`, ss.instructionKey, as.instructionKey);
    exact(
      `${ss.id} line ids`,
      ss.lines.map((l) => l.id),
      as.lines.map((l) => l.id),
    );
    ss.lines.forEach((sl, j) => {
      const al = as.lines[j];
      if (!al || al.id !== sl.id) return;
      for (const k of ['stageId', 'role', 'nameKey', 'closed'] as const) {
        exact(`${sl.id} ${k}`, sl[k], al[k]);
      }
      for (const [field, tol] of [
        ['segments', TOLERANCE.image],
        ['segmentsHead', TOLERANCE.head],
      ] as const) {
        const sp = sl[field] as unknown as number[][][];
        const ap = al[field] as unknown as number[][][];
        exact(`${sl.id} ${field} polyline count`, sp.length, ap.length);
        sp.forEach((poly, k) => {
          const other = ap[k];
          if (!other) return;
          exact(`${sl.id} ${field}[${k}] point count`, poly.length, other.length);
          if (poly.length !== other.length) return;
          poly.forEach((pt, n) => {
            num(`${sl.id} ${field}[${k}][${n}].x`, pt[0], other[n][0], tol);
            num(`${sl.id} ${field}[${k}][${n}].y`, pt[1], other[n][1], tol);
          });
        });
      }
    });
  });
  return problems;
}

/** Rewrites one reference file, formatted by prettier. Needs UPDATE_GOLDENS=1; refuses when CI is set. */
export function writeReference(file: ReferenceFile): void {
  if (process.env.CI !== undefined) {
    throw new Error('Refusing to rewrite reference fixtures when CI is set.');
  }
  if (process.env.UPDATE_GOLDENS !== '1') {
    throw new Error('Rewriting reference fixtures needs UPDATE_GOLDENS=1.');
  }
  mkdirSync(REFERENCE_DIR, { recursive: true });
  const path = referencePath(file.name);
  writeFileSync(path, `${JSON.stringify(file)}\n`);
  const prettier = require.resolve('prettier/bin/prettier.cjs');
  execFileSync(process.execPath, [prettier, '--write', path], { stdio: 'ignore' });
}

export const referenceExists = (name: string): boolean => existsSync(referencePath(name));
