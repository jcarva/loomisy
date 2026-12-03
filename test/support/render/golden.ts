import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import type { Page } from './types';

/** Pixels with luma (mean of R, G, B) below this count as dark in the stats. */
export const DARK_LUMA = 200;

export type PageStats = {
  width: number;
  height: number;
  sha256: string;
  darkPixels: number;
  meanLuma: number;
  /** [minX, minY, maxX, maxY] of the dark pixels, or null. */
  inkBBox: [number, number, number, number] | null;
};

export function pageHash(page: Page): string {
  const hash = createHash('sha256');
  hash.update(`${page.width}x${page.height}:`);
  hash.update(page.data);
  return hash.digest('hex');
}

/** Small readable numbers next to the hash, so a golden diff shows what changed. */
export function pageStats(page: Page): PageStats {
  const { width, height, data } = page;
  let dark = 0;
  let sum = 0;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const triple = data[i] + data[i + 1] + data[i + 2];
      sum += triple;
      if (triple < DARK_LUMA * 3) {
        dark++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return {
    width,
    height,
    sha256: pageHash(page),
    darkPixels: dark,
    meanLuma: Math.round((sum / (width * height * 3)) * 1000) / 1000,
    inkBBox: dark === 0 ? null : [minX, minY, maxX, maxY],
  };
}

export type GoldenEntry = Record<string, unknown>;
type GoldenFile = Record<string, unknown> & { fixtures: Record<string, GoldenEntry> };

export type GoldenOptions = {
  /** Name of the version field in the file. Default `rendererVersion`. */
  versionKey?: string;
  /** Name of the constant to bump, for the failure message. Default `RENDERER_VERSION`. */
  versionName?: string;
  /** Rewrite the file. Default: the UPDATE_GOLDENS=1 environment variable. */
  update?: boolean;
};

function format(value: unknown, indent: string): string {
  if (Array.isArray(value)) return `[${value.map((v) => format(v, indent)).join(', ')}]`;
  if (value && typeof value === 'object') {
    const keys = Object.keys(value).sort();
    if (keys.length === 0) return '{}';
    const inner = `${indent}  `;
    const body = keys.map(
      (k) =>
        `${inner}${JSON.stringify(k)}: ${format((value as Record<string, unknown>)[k], inner)}`,
    );
    return `{\n${body.join(',\n')}\n${indent}}`;
  }
  return JSON.stringify(value);
}

/** Stable text of a golden file: sorted keys, 2 spaces, number arrays on one line. */
export function formatGoldens(file: unknown): string {
  return `${format(file, '')}\n`;
}

function differences(expected: GoldenEntry | undefined, actual: GoldenEntry): string[] {
  if (!expected) return ['new fixture'];
  const keys = [...new Set([...Object.keys(expected), ...Object.keys(actual)])].sort();
  return keys
    .filter((k) => JSON.stringify(expected[k]) !== JSON.stringify(actual[k]))
    .map((k) => `${k}: ${JSON.stringify(expected[k])} -> ${JSON.stringify(actual[k])}`);
}

/**
 * Compares computed golden entries with a stored file. In a normal run any difference fails and
 * names the fixture and fields. With UPDATE_GOLDENS=1 the file is rewritten, but only when the
 * version in code is higher than the file's or when fixtures were only added.
 */
export function checkGoldens(
  file: string,
  version: number,
  computed: Record<string, GoldenEntry>,
  options: GoldenOptions = {},
): void {
  const versionKey = options.versionKey ?? 'rendererVersion';
  const versionName = options.versionName ?? 'RENDERER_VERSION';
  const update = options.update ?? process.env.UPDATE_GOLDENS === '1';
  const stored: GoldenFile | null = existsSync(file)
    ? (JSON.parse(readFileSync(file, 'utf8')) as GoldenFile)
    : null;
  const storedVersion = stored ? (stored[versionKey] as number) : -1;
  const fixtures = stored?.fixtures ?? {};

  const problems: string[] = [];
  let changed = false;
  for (const name of Object.keys(computed).sort()) {
    const diff = differences(fixtures[name], computed[name]);
    if (diff.length > 0) problems.push(`${name}: ${diff.join('; ')}`);
    if (fixtures[name] && diff.length > 0) changed = true;
  }
  for (const name of Object.keys(fixtures).sort()) {
    if (!(name in computed)) {
      problems.push(`${name}: fixture no longer computed`);
      changed = true;
    }
  }
  if (problems.length === 0 && storedVersion === version) return;
  if (storedVersion !== version) problems.push(`${versionKey}: ${storedVersion} -> ${version}`);

  const canWrite =
    storedVersion === -1 || version > storedVersion || (!changed && storedVersion === version);
  if (update) {
    if (!canWrite) {
      throw new Error(
        `Refusing to rewrite ${file}: output changed but ${versionName} (${version}) is not higher than the file's (${storedVersion}). Bump ${versionName} first.\n${problems.join('\n')}`,
      );
    }
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, formatGoldens({ [versionKey]: version, fixtures: computed }));
    return;
  }
  const hint =
    storedVersion === version
      ? `output changed: bump ${versionName} and regenerate with UPDATE_GOLDENS=1`
      : `regenerate with UPDATE_GOLDENS=1`;
  throw new Error(`Golden values differ in ${file} (${hint}):\n${problems.join('\n')}`);
}
