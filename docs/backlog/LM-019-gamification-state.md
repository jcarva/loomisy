# LM-019 — Gamification state, awards and reconciliation

- **Status:** todo
- **Type:** feature
- **Size:** M
- **Depends on:** LM-017, LM-018
- **Specs:** gamification.md R-GM-3, R-GM-7…R-GM-17, R-GM-29 (`recordStepPass`, reconciling option), R-GM-31, R-GM-32, R-GM-35, R-GM-36; AC-GM-5 (`awardDrawing` inputs), AC-GM-9…AC-GM-15, AC-GM-24, AC-GM-26, AC-GM-27, AC-GM-33

## Goal

The pure gamification state: awards keyed by drawing ID, `recordStepPass`, `awardDrawing`, `reconcileAwards`, `totalPoints` and `loadState`.

## Scope

**In:** the state object and its initial value (R-GM-31); exactly-once awards and the finishing pass (R-GM-10, R-GM-11); reconciliation at start (R-GM-12); retries, abandoned, deleted and redrawn drawings (R-GM-13…R-GM-16); `recordStepPass` with `{ reconciling }` (R-GM-29); `loadState` validation and migration hook (R-GM-32); prototype-safe award keys (AC-GM-27).

**Out:** persistence and transactions (LM-031, LM-032); screens (LM-048, LM-055).

## Acceptance

- AC-GM-9…AC-GM-15, AC-GM-24, AC-GM-26 (via LM-002), AC-GM-27, AC-GM-33; AC-GM-5 for `awardDrawing`.

## Notes

- Persistence is LM-032; the store-level ACs are AC-GM-19 (LM-032) and AC-GM-32 (LM-073).
