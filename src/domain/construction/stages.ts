/**
 * The stage catalogue (R-ST-1...R-ST-6): the single source for stage IDs, line IDs, roles,
 * `closed` flags and translation keys. `construct` maps over it in this order.
 *
 * R-ST-5, lines that touch or coincide by design (domain-evaluation R-EV-22 handles them
 * geometrically, so nothing is exported for it; construct.test.ts checks each one):
 *  1. the front edge of each ear lies on `side.earLine`;
 *  2. `hairline.ball` and `noseLine.ball` end on the top and bottom of `side.oval` (canonical t);
 *  3. `browLine.side` meets `browLine.ball` at the oval rim;
 *  4. `centre.ball` meets `centre.face` at B;
 *  5. `noseLine.face` crosses `centre.face` at N;
 *  6. `jaw` meets `chin.line` at C+-.
 */
import type { Side } from './model';
import type { LineId, LineRole, StageId } from './types';

export interface LineDef {
  readonly id: LineId;
  readonly stageId: StageId;
  readonly role: LineRole;
  readonly nameKey: string;
  readonly closed: boolean;
  /** `.l` is the subject's left (model +x), `.r` the right; null for centre lines. */
  readonly side: Side | null;
}

export interface StageDef {
  readonly id: StageId;
  readonly titleKey: string;
  readonly instructionKey: string;
  readonly lines: readonly LineDef[];
}

type LineSpec = readonly [id: LineId, role: LineRole, closed: boolean];

const SPECS: readonly (readonly [StageId, readonly LineSpec[]])[] = [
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

function sideOf(id: LineId): Side | null {
  if (id.endsWith('.l')) return 'left';
  if (id.endsWith('.r')) return 'right';
  return null;
}

function buildStages(): readonly StageDef[] {
  return Object.freeze(
    SPECS.map(([stageId, lines]) =>
      Object.freeze({
        id: stageId,
        titleKey: `construction.stage.${stageId}.title`,
        instructionKey: `construction.stage.${stageId}.instruction`,
        lines: Object.freeze(
          lines.map(([id, role, closed]) =>
            Object.freeze({
              id,
              stageId,
              role,
              nameKey: `construction.line.${id}`,
              closed,
              side: sideOf(id),
            }),
          ),
        ),
      }),
    ),
  );
}

export const STAGES: readonly StageDef[] = buildStages();

/** Relative stroke weights (R-OUT-7). The design system maps them to pixels. */
export const ROLE_WEIGHT: Readonly<Record<LineRole, number>> = Object.freeze({
  guide: 1,
  construction: 2,
});
