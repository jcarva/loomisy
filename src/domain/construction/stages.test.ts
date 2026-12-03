import { enFiles } from '../../i18n/resources';
import { ROLE_WEIGHT, STAGES } from './stages';
import { REJECTION_REASONS } from './types';

const keys = Object.keys(enFiles.construction);
const text = enFiles.construction as Record<string, string>;

const EXPECTED: [string, [string, string, boolean][]][] = [
  ['ball', [['ball.outline', 'construction', true]]],
  [
    'sidePlane',
    [
      ['side.oval.l', 'construction', true],
      ['side.oval.r', 'construction', true],
      ['side.earLine.l', 'guide', false],
      ['side.earLine.r', 'guide', false],
    ],
  ],
  [
    'centreLine',
    [
      ['centre.ball', 'guide', false],
      ['centre.face', 'guide', false],
    ],
  ],
  [
    'browLine',
    [
      ['browLine.ball', 'guide', false],
      ['browLine.side.l', 'guide', false],
      ['browLine.side.r', 'guide', false],
    ],
  ],
  [
    'thirds',
    [
      ['hairline.ball', 'guide', false],
      ['noseLine.ball', 'guide', false],
      ['noseLine.face', 'guide', false],
    ],
  ],
  ['chin', [['chin.line', 'construction', false]]],
  [
    'jaw',
    [
      ['jaw.l', 'construction', false],
      ['jaw.r', 'construction', false],
    ],
  ],
  [
    'ears',
    [
      ['ear.l', 'construction', true],
      ['ear.r', 'construction', true],
    ],
  ],
  [
    'eyes',
    [
      ['eye.l', 'construction', true],
      ['eye.r', 'construction', true],
    ],
  ],
  [
    'noseMouth',
    [
      ['nose.base', 'construction', false],
      ['mouth.line', 'construction', false],
    ],
  ],
];

function deepFrozen(value: unknown): boolean {
  if (value === null || typeof value !== 'object') return true;
  return Object.isFrozen(value) && Object.values(value).every(deepFrozen);
}

describe('R-ST-3, R-ST-4, R-ST-6: the stage catalogue', () => {
  it('lists the ten stages and 22 lines in order with their roles and closed flags', () => {
    const actual = STAGES.map((s) => [s.id, s.lines.map((l) => [l.id, l.role, l.closed])]);
    expect(actual).toEqual(EXPECTED);
    expect(STAGES.flatMap((s) => s.lines)).toHaveLength(22);
  });

  it('is deep-frozen', () => {
    expect(deepFrozen(STAGES)).toBe(true);
  });

  it('builds the keys from the IDs', () => {
    for (const stage of STAGES) {
      expect(stage.titleKey).toBe(`construction.stage.${stage.id}.title`);
      expect(stage.instructionKey).toBe(`construction.stage.${stage.id}.instruction`);
      for (const line of stage.lines) {
        expect(line.nameKey).toBe(`construction.line.${line.id}`);
        expect(line.stageId).toBe(stage.id);
      }
    }
  });

  it('puts .l on the subject left (model +x) and .r on the right', () => {
    for (const line of STAGES.flatMap((s) => s.lines)) {
      if (line.id.endsWith('.l')) expect(line.side).toBe('left');
      else if (line.id.endsWith('.r')) expect(line.side).toBe('right');
      else expect(line.side).toBeNull();
    }
  });
});

describe('R-OUT-7: stroke weight', () => {
  it('is guide 1, construction 2, frozen', () => {
    expect(ROLE_WEIGHT).toEqual({ guide: 1, construction: 2 });
    expect(Object.isFrozen(ROLE_WEIGHT)).toBe(true);
  });
});

describe('AC-17: stage texts and keys', () => {
  const used = new Set<string>();
  for (const stage of STAGES) {
    used.add(stage.titleKey);
    used.add(stage.instructionKey);
    for (const line of stage.lines) used.add(line.nameKey);
  }
  for (const reason of REJECTION_REASONS) used.add(`construction.reject.${reason}`);

  it('has no missing and no orphan text for the stage, line and reject prefixes', () => {
    for (const prefix of ['construction.stage.', 'construction.line.', 'construction.reject.']) {
      const inFile = keys.filter((k) => k.startsWith(prefix)).sort();
      const inCode = [...used].filter((k) => k.startsWith(prefix)).sort();
      expect(inCode).toEqual(inFile);
    }
    expect(keys.filter((k) => k.startsWith('construction.stage.'))).toHaveLength(20);
    expect(keys.filter((k) => k.startsWith('construction.line.'))).toHaveLength(22);
    expect(keys.filter((k) => k.startsWith('construction.reject.'))).toHaveLength(9);
  });

  it('keeps each stage title and instruction short and honest', () => {
    for (const stage of STAGES) {
      for (const key of [stage.titleKey, stage.instructionKey]) {
        expect(text[key].length).toBeGreaterThan(0);
        expect(text[key].length).toBeLessThanOrEqual(140);
        expect(text[key]).not.toMatch(/\b(ai|smart|intelligen\w*)\b/i);
      }
    }
  });
});
