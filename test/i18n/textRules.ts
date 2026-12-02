/**
 * The text rules of the specs as one pure checker. `checkTexts` takes the English entries (keys with
 * their plural suffixes, templates as written) and returns the violations; it never throws.
 * Length is counted in code points on the template as written, the way the specs count.
 */

export type Violation = { key: string; rule: ViolationRule; detail: string };
export type ViolationRule =
  | 'limit'
  | 'banned'
  | 'plural-missing'
  | 'plural-incomplete'
  | 'content'
  | 'title-format'
  | 'line-format'
  | 'no-rule';

type Pattern = { name: string; regex: RegExp; source: string };

/** Honest wording (C-08): R-CP-60, R-PR-67, R-PV-37. */
export const HONEST: Pattern = {
  name: 'HONEST',
  regex: /\b(ai|smart|intelligen\w*|accura\w*|perfect\w*|permanent\w*|unrecoverable)\b/i,
  source: 'R-CP-60, R-PR-67, R-PV-37',
};
/** No dark patterns: AC-GM-25, R-PR-67, R-PV-37. */
export const DARK: Pattern = {
  name: 'DARK',
  regex: /\b(lose|lost|broke|broken|hurry|last chance)\b/i,
  source: 'AC-GM-25, R-PR-67, R-PV-37',
};
/** The C-08 words only: AC-17, AC-CX-14, AC-GM-25. */
export const C08: Pattern = {
  name: 'C08',
  regex: /\b(ai|smart|intelligen\w*)\b/i,
  source: 'AC-17, AC-CX-14, AC-GM-25',
};
/** Evaluation texts: AC-EV-43. */
export const EVAL: Pattern = {
  name: 'EVAL',
  regex: /\b(ai|smart|intelligen\w*|accura\w*|perfect)\b/i,
  source: 'AC-EV-43',
};
/** Privacy claims the app cannot make: R-PV-38, AC-PV-11. */
export const CLAIMS: Pattern = {
  name: 'CLAIMS',
  regex:
    /\b(no data (is )?(collected|shared)|nothing leaves|nothing (is )?copied off|100 ?% private|anonymous|fully offline|encrypted)\b/i,
  source: 'R-PV-38, AC-PV-11',
};

type Rule = {
  id: string;
  matches: (baseKey: string) => boolean;
  limit: number;
  patterns: Pattern[];
  /** Placeholders that hold a count, so the text needs plural forms (R-PR-67, R-GM-41, R-PV-37). */
  counts: string[];
};

const starts = (prefix: string) => (key: string) => key.startsWith(prefix);

/** The first rule that matches wins, so the specific rules come first. */
export const RULES: Rule[] = [
  // R-CP-60: one capture text may be longer (user decision 2026-12-02); every other capture text is <= 120.
  {
    id: 'capture.howItWorks',
    matches: (k) => k === 'capture.howItWorks',
    limit: 180,
    patterns: [HONEST],
    counts: [],
  },
  {
    id: 'construction.stage.*.instruction',
    matches: (k) => starts('construction.stage.')(k) && k.endsWith('.instruction'),
    limit: 140, // R-ST-4, AC-17
    patterns: [C08],
    counts: [],
  },
  {
    id: 'construction.stage.*.title',
    matches: (k) => starts('construction.stage.')(k) && k.endsWith('.title'),
    limit: 24, // R-ST-4
    patterns: [C08],
    counts: [],
  },
  {
    id: 'construction.line.*',
    matches: starts('construction.line.'),
    limit: 45,
    patterns: [C08],
    counts: [],
  }, // R-ST-6
  // The texts are capture §6.1's, so they follow R-CP-60.
  {
    id: 'construction.reject.*',
    matches: starts('construction.reject.'),
    limit: 120,
    patterns: [HONEST],
    counts: [],
  },
  {
    id: 'product.*',
    matches: starts('product.'),
    limit: 120,
    patterns: [HONEST, DARK],
    counts: ['count', 'points', 'base'],
  },
  { id: 'capture.*', matches: starts('capture.'), limit: 120, patterns: [HONEST], counts: [] },
  { id: 'complexity.*', matches: starts('complexity.'), limit: 100, patterns: [C08], counts: [] }, // R-CX-19, AC-CX-14
  {
    id: 'gamification.*',
    matches: starts('gamification.'),
    limit: 100,
    patterns: [C08, DARK],
    counts: ['points', 'days'],
  },
  { id: 'evaluation.*', matches: starts('evaluation.'), limit: 120, patterns: [EVAL], counts: [] },
  {
    id: 'privacy.*',
    matches: starts('privacy.'),
    limit: 120,
    patterns: [HONEST, DARK, CLAIMS],
    counts: ['count'],
  },
];

/**
 * Keys with a count placeholder that need no plural forms, with the reason. The reason is part of the
 * spec: R-GM-41 (user, 2026-12-02).
 */
export const PLURAL_EXEMPT: Record<string, string> = {
  'gamification.points.option':
    'points per drawing are at least BASE_MIN x MULT_PCT[10] / 100 = 10, so a count of 1 never occurs (R-GM-41)',
};

const PLURAL_SUFFIX = /_(zero|one|other)$/;

const baseOf = (key: string) => key.replace(PLURAL_SUFFIX, '');
const length = (text: string) => [...text].length;
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);

export function checkTexts(entries: Record<string, string>): Violation[] {
  const violations: Violation[] = [];
  const add = (key: string, rule: ViolationRule, detail: string) =>
    violations.push({ key, rule, detail });
  const forms = new Map<string, Set<string>>();

  for (const [key, text] of Object.entries(entries)) {
    const base = baseOf(key);
    const suffix = key.slice(base.length + 1);
    if (suffix) {
      const set = forms.get(base) ?? new Set<string>();
      set.add(suffix);
      forms.set(base, set);
    }
    const rule = RULES.find((r) => r.matches(base));
    if (!rule) {
      add(key, 'no-rule', 'no text rule covers this key');
      continue;
    }
    if (length(text) > rule.limit)
      add(key, 'limit', `${length(text)} characters, limit ${rule.limit} (${rule.id})`);
    for (const pattern of rule.patterns) {
      const match = pattern.regex.exec(text);
      if (match) add(key, 'banned', `"${match[0]}" matches ${pattern.name} (${pattern.source})`);
    }
    if (rule.id === 'capture.howItWorks') {
      for (const needle of ['machine-learning', 'fixed rules']) {
        if (!text.toLowerCase().includes(needle))
          add(key, 'content', `must mention "${needle}" (AC-CP-39)`);
      }
    }
    if (rule.id === 'construction.stage.*.title' && text.endsWith('.')) {
      add(key, 'title-format', 'a title needs no full stop (R-ST-4)');
    }
    if (rule.id === 'construction.line.*') {
      const first = text.charAt(0);
      if (first !== first.toLowerCase() || text.endsWith('.')) {
        add(key, 'line-format', 'a line name starts lower-case and has no full stop (R-ST-6)');
      }
    }
    // A text with a count and no plural forms is found below, per base key.
  }

  for (const [base, set] of forms) {
    const hasOther = set.has('other');
    if ((set.has('one') || set.has('zero')) && !hasOther)
      add(base, 'plural-incomplete', 'has _one or _zero but no _other');
    if (hasOther && !set.has('one')) add(base, 'plural-incomplete', 'has _other but no _one');
  }

  for (const [key, text] of Object.entries(entries)) {
    if (PLURAL_SUFFIX.test(key) || key in PLURAL_EXEMPT) continue;
    const rule = RULES.find((r) => r.matches(key));
    if (rule && placeholders(text).some((name) => rule.counts.includes(name))) {
      add(key, 'plural-missing', 'a count needs _one and _other forms');
    }
  }
  return violations;
}
