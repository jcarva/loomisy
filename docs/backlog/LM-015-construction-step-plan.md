# LM-015 — Construction: step plan

- **Status:** done (#44, PR #52)
- **Type:** feature
- **Size:** S
- **Depends on:** LM-014
- **Specs:** domain-construction.md §7 (R-STEP-1…R-STEP-4), R-OUT-6; AC-13, AC-14, AC-15, AC-16, AC-18 (step part)

## Goal

`planSteps(stages, N)`: split the ten stages into N steps by the fixed nested table, with each step's new and target lines.

## Scope

**In:** the R-STEP-1 table; `{ index, stageIds, titleKeys, instructionKeys, newLineIds, targetLineIds }` (R-OUT-6); cumulative targets (R-STEP-2); throwing on N outside 3–10 (R-STEP-4).

**Out:** the UI's step text (LM-051).

## Acceptance

- AC-13, AC-14, AC-15, AC-16.
- AC-18's step part: for random valid poses and every N, every step has at least one present new line.

## Notes

- Pure and deterministic like LM-013.
