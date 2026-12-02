# LM-029 — Evaluation: findings, notes and robustness suite

- **Status:** todo
- **Type:** feature
- **Size:** L
- **Depends on:** LM-028
- **Specs:** domain-evaluation.md §11 (R-EV-42…R-EV-46), §12, R-EV-31; AC-EV-7…AC-EV-11, AC-EV-12…AC-EV-15 (score parts), AC-EV-17, AC-EV-18, AC-EV-19, AC-EV-25, AC-EV-26, AC-EV-31, AC-EV-34, AC-EV-35, AC-EV-43, AC-EV-49

## Goal

Per-line findings and notes in the result, and the full robustness suite that proves the checker behaves on lighting, lean, placement and drawing habits.

## Scope

**In:** per-line `found`, offsets in the head frame, `missing` / `shifted` with direction / `incomplete` / `ok` (R-EV-42); at most two findings by weighted loss, notes `extraMarks` and `drewAhead`, `allGood` (R-EV-43); the explanation keys and params; the honest stance on cheating (R-EV-46, §12: nothing beyond what §12 lists).

**Out:** screens (LM-053).

## Acceptance

- AC-EV-7…AC-EV-11, AC-EV-17, AC-EV-18, AC-EV-19, AC-EV-25, AC-EV-26, AC-EV-31, AC-EV-34, AC-EV-35, AC-EV-49; the score parts of AC-EV-12…AC-EV-15; AC-EV-43 via LM-003.

## Notes

- If a robustness AC fails under the provisional constants, the item records it and the fix is a constants change under a version bump, reviewed with the user; LM-071 sets the constants for good.
