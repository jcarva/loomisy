# LM-073 — Drawing transactions: drop pending, restart, paper

- **Status:** todo
- **Type:** feature
- **Size:** M
- **Depends on:** LM-032
- **Specs:** capture.md R-CP-27 (`dropPending`), R-CP-33, R-CP-34, R-CP-39, R-CP-47, R-CP-48; gamification.md R-GM-8; AC-CP-15 (file and gamification parts), AC-CP-17 (these transactions), AC-GM-32

## Goal

The remaining drawing writes, each one transaction with files in order: `dropPending`, `restart` on a new sheet, and `setPaper`.

## Scope

**In:** `dropPending` with the pending file deleted after commit; `restart` with the old reference file deleted after commit and the gamification state untouched (R-CP-34); `setPaper` while `created` without a pending attempt (R-CP-33); crash points for each.

**Out:** start-time recovery that uses `dropPending` (LM-033).

## Acceptance

- AC-CP-15's file and gamification parts; AC-CP-17 for the crash points of `dropPending`, `restart` and `setPaper`.
- AC-GM-32: restart on 2026-12-02, then all six steps pass on 2026-12-03: one award of 21 with `finishedOn` 2026-12-03, streak (3, 3, 2026-12-03), and `reconcileAwards` afterwards awards nothing.

## Notes

- Split from LM-032 (architect, 2026-12-02).
