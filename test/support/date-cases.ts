/** The `localDateOf` (AC-GM-17) and adapter (AC-GM-18) cases of gamification.md section 12. */
export type DateCase = {
  readonly instant: string;
  readonly offset: number;
  readonly zone: string;
  readonly date: string;
};

export const DATE_CASES: readonly DateCase[] = [
  { instant: '2026-03-29T00:30:00Z', offset: 60, zone: 'Europe/Berlin', date: '2026-03-29' },
  { instant: '2026-03-29T22:30:00Z', offset: 120, zone: 'Europe/Berlin', date: '2026-03-30' },
  { instant: '2026-03-08T06:59:00Z', offset: -300, zone: 'America/New_York', date: '2026-03-08' },
  { instant: '2026-03-08T07:00:00Z', offset: -240, zone: 'America/New_York', date: '2026-03-08' },
  { instant: '2026-11-01T05:30:00Z', offset: -240, zone: 'America/New_York', date: '2026-11-01' },
  { instant: '2026-11-01T06:30:00Z', offset: -300, zone: 'America/New_York', date: '2026-11-01' },
  { instant: '2026-11-02T04:30:00Z', offset: -300, zone: 'America/New_York', date: '2026-11-01' },
  { instant: '2026-12-01T16:00:00Z', offset: 540, zone: 'Asia/Tokyo', date: '2026-12-02' },
  {
    instant: '2026-12-02T01:00:00Z',
    offset: -480,
    zone: 'America/Los_Angeles',
    date: '2026-12-01',
  },
  { instant: '2026-12-01T23:30:00Z', offset: 0, zone: 'Europe/Lisbon', date: '2026-12-01' },
  { instant: '2026-12-01T23:30:00Z', offset: 60, zone: 'Europe/Berlin', date: '2026-12-02' },
  { instant: '2026-12-01T18:14:00Z', offset: 345, zone: 'Asia/Kathmandu', date: '2026-12-01' },
  { instant: '2026-12-01T18:15:00Z', offset: 345, zone: 'Asia/Kathmandu', date: '2026-12-02' },
];
