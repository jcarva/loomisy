import fs from 'node:fs';
import path from 'node:path';

import { enFiles } from '@/i18n/resources';

import { expectedKeys, expectedPlural } from './expectedKeys';
import { checkTexts } from './textRules';

const files = enFiles as Record<string, Record<string, string>>;
const PLURAL_SUFFIX = /_(zero|one|other)$/;
const baseOf = (key: string) => key.replace(PLURAL_SUFFIX, '');
const all = Object.assign({}, ...Object.values(files)) as Record<string, string>;
const pick = (prefixes: string[]) =>
  Object.fromEntries(
    Object.entries(all).filter(([key]) => prefixes.some((p) => key.startsWith(p))),
  );
const keysOf = (entries: Record<string, string>) =>
  [...new Set(Object.keys(entries).map(baseOf))].sort();
const expected = (...namespaces: string[]) => namespaces.flatMap((ns) => expectedKeys[ns]).sort();

describe('the English texts', () => {
  it('AC-PR-54: every product key exists, within the limits, with plural forms, none banned', () => {
    const entries = files.product;
    expect(keysOf(entries)).toEqual(expected('product'));
    expect(checkTexts(entries)).toEqual([]);
  });

  it('AC-CX-14: every complexity key exists, within 100 characters, none banned', () => {
    expect(keysOf(files.complexity)).toEqual(expected('complexity'));
    expect(checkTexts(files.complexity)).toEqual([]);
  });

  it('AC-GM-25: every gamification key exists with its plural forms, within 100 characters, none banned', () => {
    expect(keysOf(files.gamification)).toEqual(expected('gamification'));
    expect(checkTexts(files.gamification)).toEqual([]);
    for (const key of [
      'gamification.points.earned',
      'gamification.streak.current',
      'gamification.streak.longest',
      'gamification.streak.restart',
    ]) {
      expect(files.gamification).toHaveProperty([`${key}_one`]);
      expect(files.gamification).toHaveProperty([`${key}_other`]);
    }
  });

  it('AC-EV-43: every evaluation key exists, including the ten reject reasons, within 120 characters, none banned', () => {
    expect(keysOf(files.evaluation)).toEqual(expected('evaluation'));
    expect(
      Object.keys(files.evaluation).filter((k) => k.startsWith('evaluation.reject.')),
    ).toHaveLength(10);
    expect(checkTexts(files.evaluation)).toEqual([]);
  });

  it('AC-CP-39: every capture key and the nine construction.reject keys exist, within the limits, none banned', () => {
    expect(keysOf(files.capture)).toEqual(expected('capture'));
    const rejects = pick(['construction.reject.']);
    expect(Object.keys(rejects)).toHaveLength(9);
    expect(checkTexts({ ...files.capture, ...rejects })).toEqual([]);
    expect(files.capture['capture.howItWorks']).toContain('machine-learning');
    expect(files.capture['capture.howItWorks']).toContain('fixed rules');
    expect([...files.capture['capture.howItWorks']].length).toBeLessThanOrEqual(180);
  });

  it('AC-17, R-ST-4, R-ST-6: ten stage titles and instructions, 22 line names, within their limits', () => {
    expect(keysOf(files.construction)).toEqual(expected('construction'));
    const stages = pick(['construction.stage.']);
    expect(Object.keys(stages)).toHaveLength(20);
    expect(Object.keys(pick(['construction.line.']))).toHaveLength(22);
    expect(checkTexts(files.construction)).toEqual([]);
  });

  it('AC-PV-11 (key part): every privacy key exists, with one and other forms for the two counts', () => {
    expect(keysOf(files.privacy)).toEqual(expected('privacy'));
    expect(checkTexts(files.privacy)).toEqual([]);
    for (const key of ['privacy.deleteAll.count', 'privacy.deleteAll.progress']) {
      expect(files.privacy).toHaveProperty([`${key}_one`]);
      expect(files.privacy).toHaveProperty([`${key}_other`]);
    }
  });

  it('has the plural keys the specs write, and no others', () => {
    const withForms = new Set(
      Object.keys(all)
        .filter((key) => PLURAL_SUFFIX.test(key))
        .map(baseOf),
    );
    expect([...withForms].sort()).toEqual([...expectedPlural].sort());
    expect(all).toHaveProperty(['product.home.allDrawings_zero']);
  });

  it('has no key outside the expected sets, and every key is covered by a rule', () => {
    const everyExpected = new Set(Object.values(expectedKeys).flat());
    for (const key of Object.keys(all)) expect(everyExpected).toContain(baseOf(key));
    expect(checkTexts(all)).toEqual([]);
    expect(keysOf(all)).toHaveLength(everyExpected.size);
  });

  it('has no key twice inside one file (scanned in the raw text, where JSON.parse would hide it)', () => {
    const dir = path.resolve(__dirname, '../../src/i18n/locales/en');
    for (const namespace of Object.keys(files)) {
      const raw = fs.readFileSync(path.join(dir, `${namespace}.json`), 'utf8');
      const keys = [...raw.matchAll(/^\s*"([^"]+)"\s*:/gm)].map((m) => m[1]);
      expect(keys.length).toBeGreaterThan(0);
      expect(keys.filter((key, i) => keys.indexOf(key) !== i)).toEqual([]);
    }
  });

  it('keeps each namespace in its own file and no key in two files', () => {
    for (const [namespace, entries] of Object.entries(files)) {
      for (const key of Object.keys(entries)) expect(key.startsWith(`${namespace}.`)).toBe(true);
    }
    const total = Object.values(files).reduce(
      (sum, entries) => sum + Object.keys(entries).length,
      0,
    );
    expect(Object.keys(all)).toHaveLength(total);
  });
});
