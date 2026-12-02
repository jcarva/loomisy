# LM-028 — Evaluation: rejections and evaluateStep

- **Status:** todo
- **Type:** feature
- **Size:** L
- **Depends on:** LM-027
- **Specs:** domain-evaluation.md §10 (R-EV-35…R-EV-41), R-EV-48, R-EV-53, R-EV-54; AC-EV-5, AC-EV-20, AC-EV-21, AC-EV-22, AC-EV-27, AC-EV-28, AC-EV-29, AC-EV-30, AC-EV-36, AC-EV-37, AC-EV-38, AC-EV-40, AC-EV-48, AC-EV-50

## Goal

Assemble the stages into the pure `evaluateStep(input)`: checks in order, rejections with reasons and restart actions, the step-1 room warning, drawn-ahead lines, and the scored result.

## Scope

**In:** the final `evaluateStep` input type and its validation that throws (R-EV-53); rejection checks in order with `messageKey`, `{size}` params and `action: 'restartDrawing'` (R-EV-35, R-EV-37, R-EV-41); handling table (R-EV-38); `ROOM` warning (R-EV-39); drawn-ahead lines (R-EV-40); result shape with `placement` and the updated reference (R-EV-54); every target sample placed through `placeOnPage`.

**Out:** findings text and notes (LM-029); running on the phone (LM-038).

## Acceptance

- AC-EV-5, AC-EV-20, AC-EV-21, AC-EV-22, AC-EV-27, AC-EV-28, AC-EV-29, AC-EV-30, AC-EV-36, AC-EV-37, AC-EV-38, AC-EV-40, AC-EV-48.
- AC-EV-50: with `placeOnPage` spied, the scorer places samples only through it with the returned `placement`; scores equal the golden values.

## Notes

- Golden values regenerate on any `EVALUATION_VERSION` bump, with the diff reviewed (§16).
