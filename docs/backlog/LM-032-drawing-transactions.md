# LM-032 — Drawing and gamification tables: create, submit, record result

- **Status:** todo
- **Type:** feature
- **Size:** L
- **Depends on:** LM-019, LM-020, LM-031, LM-040
- **Specs:** capture.md R-CP-8 (record creation), R-CP-10, R-CP-23 (submit, steps 1–3), R-CP-25, R-CP-39, R-CP-47, R-CP-48; gamification.md R-GM-7, R-GM-10, R-GM-26, R-GM-31, R-GM-32; domain-complexity.md R-CX-1; domain-evaluation.md R-EV-60…R-EV-62; AC-CP-8 (crash part), AC-CP-11, AC-CP-12, AC-CP-13, AC-CP-17 (these transactions), AC-CP-42, AC-CP-43, AC-CX-13, AC-EV-16, AC-GM-19

## Goal

Schema v1 for records, attempts and the gamification state, and the three writes of a normal drawing, each one transaction with files in the right order, so a crash at any point leaves a consistent record and gamification state.

## Scope

**In:**
- Migration to schema v1: record, attempt and gamification-state tables; gamification persistence with `loadState` (R-GM-31, R-GM-32). Safe to change freely before the first release.
- Create record (photo moved first, then one transaction, R-CP-8).
- Submit service: clock gives `submittedAt`, offset and `submittedOn`; pending page file written; pending attempt added (R-CP-23 steps 1–3; the scanner JPEG deletion is LM-075).
- `recordResult` with the new reference file and `recordStepPass` or `awardDrawing` in the same exclusive transaction (R-CP-25); finishing pass writes no reference (R-CP-47); superseded reference and pending files deleted after commit (R-CP-39, R-CP-48). The reference is opaque bytes here (format owned by LM-026).
- Stored rating, construction and steps never recomputed (R-CX-1, R-CP-10).

**Out:** `dropPending`, `restart`, `setPaper` (LM-073); start sequence (LM-033); deletion (LM-034).

## Acceptance

- AC-CP-8's crash case, AC-CP-11, AC-CP-12 (covers AC-CX-13), AC-CP-13, AC-CP-42, AC-CP-43; AC-CP-17 for the crash points of create, submit and `recordResult`.
- AC-EV-16 (the reference changes only with the pass), AC-GM-19 (submit date used, not result date).

## Notes

- Uses a fake evaluator; the real `evaluateStep` is wired in LM-038.
- Split on the architect's advice (2026-12-02); the other transactions are LM-073.
- Waits for LM-040 (2026-12-02, LM-031 review finding S-4): the R-PV-22 device-transfer rules (`dataExtractionRules`) must be in place before drawing or face-derived data is stored.
