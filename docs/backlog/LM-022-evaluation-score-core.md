# LM-022 — Evaluation: result types, constants, score and placeOnPage

- **Status:** done (#20, PR #24)
- **Type:** feature
- **Size:** M
- **Depends on:** LM-001
- **Specs:** domain-evaluation.md R-EV-3 (frames), R-EV-25 (credit), R-EV-29…R-EV-33, R-EV-47, R-EV-54 (result type), §17.2; AC-EV-1…AC-EV-4, AC-EV-42, AC-EV-50 (`placeOnPage` formula part)

## Goal

The small, exact core of evaluation that does not touch pixels: the result type, the constants table with its version snapshot, the credit and score formulas, the displayed score and `placeOnPage`.

## Scope

**In:** the result type (R-EV-54, including `placement`); constants module and `EVALUATION_VERSION` snapshot (R-EV-47, AC-EV-42); `credit(d)` (R-EV-25); score formula, pass and pass mark (R-EV-29, R-EV-30, R-EV-33); `displayScore` rounded down to 5 (R-EV-31); `placeOnPage(placement, q)` (R-EV-54).

**Out:** the `evaluateStep` input type (finalised in LM-028, R-EV-53); every pixel stage (LM-024 onward).

## Acceptance

- AC-EV-1, AC-EV-2, AC-EV-3, AC-EV-4, AC-EV-42; `placeOnPage` with phi = 90, delta = 0, C = (0, 0), R = 1 maps (1, 0) to (0, 1) within 1e-9 (AC-EV-50).

## Notes

- Constants are provisional until LM-058, LM-071 and LM-063.
