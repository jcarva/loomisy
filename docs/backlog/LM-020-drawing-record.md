# LM-020 — Drawing record and its state machine

- **Status:** todo
- **Type:** feature
- **Size:** M
- **Depends on:** LM-015, LM-016, LM-017, LM-022
- **Specs:** capture.md §7 (R-CP-29…R-CP-31), §8 (R-CP-32…R-CP-34), R-CP-42, R-CP-43 (record versions), R-CP-63 (`applyDrawingEvent`, `loadRecord`, `retryCounts`, `finishedForReconcile`); AC-CP-9, AC-CP-10, AC-CP-11 (pure part), AC-CP-14, AC-CP-15 (pure part), AC-CP-16, AC-CP-20

## Goal

The drawing record as plain data and its pure transitions, validation and derived values, so storage and screens build on a tested core.

## Scope

**In:** record type (R-CP-29); locked fields (R-CP-31); states and invariants (R-CP-32); `applyDrawingEvent` for `setPaper`, `submit`, `recordResult`, `dropPending`, `restart` (R-CP-33, R-CP-34); `loadRecord` with quarantine result (R-CP-42) and schema-version check (R-CP-43); `retryCounts` (scored, not passed, all sheets); `finishedForReconcile` (input to `reconcileAwards`).

**Out:** transactions and files (LM-032); `cleanupPlan` and page functions (LM-021).

## Acceptance

- AC-CP-9 (property test), AC-CP-10, AC-CP-14, AC-CP-16, AC-CP-20; the pure parts of AC-CP-11 and AC-CP-15 (record fields after the event; file deletion and gamification parts are LM-032).
- Pure-function lint (AC-CP-41 via LM-002) and two runs give identical output.

## Notes

- Uses the stored-field types of construction and step plan (LM-014/LM-015), rating (LM-016), points (LM-017) and evaluation results (LM-022).
