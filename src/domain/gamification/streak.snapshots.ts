/* Test-only data: not exported from the module index. */
import type { StreakChange, StreakLine } from './streak';

/*
 * STREAK_SNAPSHOTS is append-only and tied to GAMIFICATION_VERSION (AC-GM-22, streak part).
 * Entry 1 is the AC-GM-16 table. A rule change bumps the version and adds a new entry; editing
 * an existing entry in place is a blocking review finding.
 */
export type At = { readonly date: string } | { readonly instant: string; readonly offset: number };
export type ViewExpect = {
  readonly on: string;
  readonly shown: number;
  readonly activeToday: boolean | 'unknown';
  readonly line: StreakLine | null;
};
export type Step =
  | {
      readonly row: string;
      readonly at: At;
      readonly state: readonly [number, number, string];
      readonly change: StreakChange;
      readonly view?: ViewExpect;
    }
  | { readonly row: string; readonly view: ViewExpect };
export type Sequence = {
  readonly name: string;
  readonly start: readonly [number, number, string | null];
  readonly steps: readonly Step[];
};

export const STREAK_SNAPSHOTS: Record<number, readonly Sequence[]> = {
  1: [
    {
      name: 'A',
      start: [0, 0, null],
      steps: [
        {
          row: 'A1',
          at: { date: '2026-12-01' },
          state: [1, 1, '2026-12-01'],
          change: 'started',
          view: { on: '2026-12-01', shown: 1, activeToday: true, line: 'doneToday' },
        },
        {
          row: 'A2',
          at: { date: '2026-12-01' },
          state: [1, 1, '2026-12-01'],
          change: 'same',
          view: { on: '2026-12-02', shown: 1, activeToday: false, line: 'notYet' },
        },
        {
          row: 'A3',
          at: { date: '2026-12-02' },
          state: [2, 2, '2026-12-02'],
          change: 'extended',
          view: { on: '2026-12-04', shown: 0, activeToday: false, line: 'startNew' },
        },
        {
          row: 'A4',
          at: { date: '2026-12-04' },
          state: [1, 2, '2026-12-04'],
          change: 'restarted',
          view: { on: '2026-12-04', shown: 1, activeToday: true, line: 'doneToday' },
        },
      ],
    },
    {
      name: 'B1',
      start: [4, 9, '2026-12-31'],
      steps: [
        { row: 'B1', at: { date: '2027-01-01' }, state: [5, 9, '2027-01-01'], change: 'extended' },
      ],
    },
    {
      name: 'B2',
      start: [1, 1, '2028-02-28'],
      steps: [
        { row: 'B2', at: { date: '2028-02-29' }, state: [2, 2, '2028-02-29'], change: 'extended' },
      ],
    },
    {
      name: 'B3',
      start: [1, 1, '2027-02-28'],
      steps: [
        { row: 'B3', at: { date: '2027-03-01' }, state: [2, 2, '2027-03-01'], change: 'extended' },
      ],
    },
    {
      name: 'C1-C2',
      start: [3, 3, '2026-03-28'],
      steps: [
        {
          row: 'C1',
          at: { instant: '2026-03-29T00:30:00Z', offset: 60 },
          state: [4, 4, '2026-03-29'],
          change: 'extended',
        },
        {
          row: 'C2',
          at: { instant: '2026-03-29T22:30:00Z', offset: 120 },
          state: [5, 5, '2026-03-30'],
          change: 'extended',
        },
      ],
    },
    {
      name: 'C3',
      start: [2, 2, '2026-10-31'],
      steps: [
        {
          row: 'C3a',
          at: { instant: '2026-11-01T05:30:00Z', offset: -240 },
          state: [3, 3, '2026-11-01'],
          change: 'extended',
        },
        {
          row: 'C3b',
          at: { instant: '2026-11-01T06:30:00Z', offset: -300 },
          state: [3, 3, '2026-11-01'],
          change: 'same',
        },
        {
          row: 'C3c',
          at: { instant: '2026-11-02T04:30:00Z', offset: -300 },
          state: [3, 3, '2026-11-01'],
          change: 'same',
        },
      ],
    },
    {
      name: 'D',
      start: [5, 5, '2026-12-01'],
      steps: [
        {
          row: 'D1',
          at: { instant: '2026-12-01T16:00:00Z', offset: 540 },
          state: [6, 6, '2026-12-02'],
          change: 'extended',
        },
        {
          row: 'D2',
          at: { instant: '2026-12-02T01:00:00Z', offset: -480 },
          state: [6, 6, '2026-12-02'],
          change: 'ignored',
          view: { on: '2026-12-01', shown: 6, activeToday: 'unknown', line: null },
        },
        {
          row: 'D3',
          at: { instant: '2026-12-02T20:00:00Z', offset: -480 },
          state: [6, 6, '2026-12-02'],
          change: 'same',
        },
        {
          row: 'D4',
          at: { instant: '2026-12-03T20:00:00Z', offset: -480 },
          state: [7, 7, '2026-12-03'],
          change: 'extended',
        },
      ],
    },
    {
      name: 'E',
      start: [5, 5, '2026-11-30'],
      steps: [
        {
          row: 'E1',
          at: { instant: '2026-12-02T04:00:00Z', offset: -480 },
          state: [6, 6, '2026-12-01'],
          change: 'extended',
        },
        {
          row: 'E2',
          at: { instant: '2026-12-02T17:00:00Z', offset: 540 },
          state: [1, 6, '2026-12-03'],
          change: 'restarted',
        },
      ],
    },
    {
      name: 'F',
      start: [10, 10, '2026-12-01'],
      steps: [
        {
          row: 'F1',
          at: { date: '2026-12-10' },
          state: [1, 10, '2026-12-10'],
          change: 'restarted',
        },
        { row: 'F2', view: { on: '2026-12-02', shown: 1, activeToday: 'unknown', line: null } },
        {
          row: 'F3',
          at: { date: '2026-12-02' },
          state: [1, 10, '2026-12-02'],
          change: 'reanchored',
          view: { on: '2026-12-02', shown: 1, activeToday: true, line: 'doneToday' },
        },
        { row: 'F4', at: { date: '2026-12-03' }, state: [2, 10, '2026-12-03'], change: 'extended' },
      ],
    },
    {
      name: 'G1',
      start: [3, 5, '2026-12-05'],
      steps: [
        {
          row: 'G1',
          at: { date: '2026-12-01' },
          state: [3, 5, '2026-12-01'],
          change: 'reanchored',
        },
      ],
    },
  ],
};
