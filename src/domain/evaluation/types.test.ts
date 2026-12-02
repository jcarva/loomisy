import type { RejectedResult, ScoredResult } from './types';

const scored: ScoredResult = {
  status: 'scored',
  version: 1,
  score: 81,
  displayScore: 80,
  passed: true,
  passMark: 70,
  recall: 0.832,
  precision: 0.95,
  lines: [
    {
      id: 'ball.outline',
      nameKey: 'line.ball',
      role: 'construction',
      weight: 2,
      coverage: 0.98,
      found: true,
      finding: 'ok',
    },
    {
      id: 'side.oval',
      nameKey: 'line.sideOval',
      role: 'construction',
      weight: 2,
      coverage: 0.6,
      found: true,
      finding: 'shifted',
      direction: 'left',
    },
  ],
  notChecked: ['browLine.side.far'],
  drewAhead: [],
  explanation: [{ key: 'explain.shifted', params: { lines: ['line.sideOval'], n: 1 } }],
  warnings: ['ROOM'],
  placement: { C: { x: 800, y: 600 }, R: 120, phi: 7, delta: -3 },
  reference: { schemaVersion: 1, version: 1 },
};

const rejected: RejectedResult = {
  status: 'rejected',
  reason: 'PREVIOUS_LINES_NOT_FOUND',
  messageKey: 'reject.previousLinesNotFound',
  action: 'restartDrawing',
  version: 1,
};

describe('result types', () => {
  it('survive a JSON round trip', () => {
    expect(JSON.parse(JSON.stringify(scored))).toStrictEqual(scored);
    expect(JSON.parse(JSON.stringify(rejected))).toStrictEqual(rejected);
  });

  it('reject invalid shapes at compile time', () => {
    // @ts-expect-error a scored result needs a placement
    const noPlacement: ScoredResult = { ...scored, placement: undefined };
    // @ts-expect-error unknown reason
    const badReason: RejectedResult = { ...rejected, reason: 'SOMETHING_ELSE' };
    // @ts-expect-error a scored result has no reason
    const mixed: ScoredResult = { ...scored, reason: 'NO_DRAWING' };
    // @ts-expect-error only the ROOM warning exists
    const badWarning: ScoredResult = { ...scored, warnings: ['OTHER'] };
    expect([noPlacement, badReason, mixed, badWarning]).toHaveLength(4);
  });
});
