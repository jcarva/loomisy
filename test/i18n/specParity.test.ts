import fs from 'node:fs';
import path from 'node:path';

import { enFiles } from '@/i18n/resources';

/**
 * Every English value must be wording a spec approved: it appears verbatim in the spec row that
 * defines its key. Rows that list several keys ("Next / Done / Cancel") or write a plural form as a
 * note ("(one: 1 day)") are covered by the same check, because each value is a piece of that row;
 * the few values that are assembled from a row are listed in FRAGMENTS and checked piece by piece.
 * Coupling, accepted: a later spec change to a draft must update the JSON in the same PR.
 */

const specsDir = path.resolve(__dirname, '../../docs/specs');
const readLines = (name: string) => fs.readFileSync(path.join(specsDir, name), 'utf8').split('\n');

const SPEC_BY_PREFIX: [string, string[]][] = [
  ['construction.reject.', ['capture.md']],
  ['construction.', ['domain-construction.md']],
  ['product.', ['product.md']],
  ['capture.', ['capture.md']],
  ['complexity.', ['domain-complexity.md']],
  ['gamification.', ['gamification.md']],
  ['evaluation.', ['domain-evaluation.md']],
  ['privacy.', ['privacy.md']],
];

/** Values assembled from a spec row: each piece must appear in the row. */
const FRAGMENTS: Record<string, string[]> = {
  'evaluation.find.higher': ['{line} looks', 'too high'],
  'evaluation.find.lower': ['{line} looks', 'too low'],
  'evaluation.find.left': ['{line} looks', 'too far left'],
  'evaluation.find.right': ['{line} looks', 'too far right'],
  'evaluation.find.bigger': ['{line} looks', 'too big'],
  'evaluation.find.smaller': ['{line} looks', 'too small'],
  'gamification.streak.longest_one': ['Longest streak: ', '(one: 1 day)'],
  'gamification.streak.restart_one': ['New streak started. Your longest is ', '(one: 1 day)'],
  'gamification.streak.restart_other': [
    'New streak started. Your longest is {days} days',
    '(one: 1 day)',
  ],
  'product.drawing.finished_one': ['Finished · {points}', '(one: {points} point)'],
};

const PLURAL_SUFFIX = /_(zero|one|other)$/;

/** Does this spec line define `base`? Handles "`a.b` / `.c`" shorthand rows, stage rows and line rows. */
function lineDefines(line: string, base: string): boolean {
  const stage = /^construction\.stage\.([^.]+)\.(title|instruction)$/.exec(base);
  if (stage) return new RegExp(`\\|\\s*\`${stage[1]}\`\\s*\\|`).test(line);
  const lineName = /^construction\.line\.(.+)$/.exec(base);
  if (lineName) return line.includes(`\`${lineName[1]}\``);
  const reject = /^evaluation\.reject\.(.+)$/.exec(base);
  if (reject) return line.includes(`\`${reject[1]}\``);
  if (line.includes(`\`${base}\``)) return true;
  const dot = base.lastIndexOf('.');
  return line.includes(`\`${base.slice(dot)}\``) && line.includes(`\`${base.slice(0, dot + 1)}`);
}

const ticks = (cell: string) => [...cell.matchAll(/`([^`]+)`/g)].map((m) => m[1]);

/** The keys written in a key cell: "`a.b` / `.c`" is `a.b` and `a.c`; line IDs are bare. */
function expandKeys(cell: string): string[] {
  const tokens = ticks(cell);
  if (tokens.length === 0) return [];
  const parent = tokens[0].slice(0, tokens[0].lastIndexOf('.') + 1);
  return tokens.map((token, i) =>
    i > 0 && token.startsWith('.') ? parent + token.slice(1) : token,
  );
}

/**
 * For a shorthand row ("`a` / `.b` | X / Y"), the value of the i-th key must be the i-th part of the
 * value cell, not just any part of the row. Rows with one key have nothing to check.
 */
function sameIndex(line: string, base: string, value: string): boolean {
  if (!line.startsWith('|')) return true;
  const cells = line.split('|').map((cell) => cell.trim());
  const keyCell = cells.find((cell) => expandKeys(cell).length > 1);
  if (!keyCell) return true;
  const keys = expandKeys(keyCell);
  const index = keys.findIndex((key) => key === base || `construction.line.${key}` === base);
  if (index < 0) return true;
  return cells.some((cell) => {
    if (cell === keyCell) return false;
    const parts = cell.split(' / ');
    if (parts.length !== keys.length) return false;
    // "{line} looks too high / too low": only the first part carries the shared start.
    return value === parts[index] || (index > 0 && value === `{line} looks ${parts[index]}`);
  });
}

describe('English texts match the approved spec wording', () => {
  const entries = Object.entries(enFiles).flatMap(([, file]) =>
    Object.entries(file as Record<string, string>),
  );

  it('finds the specs', () => {
    expect(readLines('product.md').length).toBeGreaterThan(100);
  });

  it.each(entries)('%s', (key, value) => {
    const base = key.replace(PLURAL_SUFFIX, '');
    const files = SPEC_BY_PREFIX.find(([prefix]) => key.startsWith(prefix))?.[1] ?? [];
    const lines = files.flatMap(readLines);
    const pieces = FRAGMENTS[key] ?? FRAGMENTS[base] ?? [value];
    const found = lines.some(
      (line) =>
        lineDefines(line, base) &&
        pieces.every((piece) => line.includes(piece)) &&
        sameIndex(line, base, value),
    );
    expect(found).toBe(true);
  });
});

describe('side names (R-ST-6)', () => {
  const lines = Object.entries(enFiles.construction as Record<string, string>).filter(([key]) =>
    key.startsWith('construction.line.'),
  );

  it.each(lines.filter(([key]) => key.endsWith('.l')))(
    '%s is on the right of the photo',
    (_key, value) => {
      expect(value.endsWith('on the right')).toBe(true);
    },
  );

  it.each(lines.filter(([key]) => key.endsWith('.r')))(
    '%s is on the left of the photo',
    (_key, value) => {
      expect(value.endsWith('on the left')).toBe(true);
    },
  );
});
