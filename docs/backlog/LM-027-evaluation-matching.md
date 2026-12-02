# LM-027 — Evaluation: new lines, attribution and coverage

- **Status:** todo
- **Type:** feature
- **Size:** L
- **Depends on:** LM-026, LM-058
- **Specs:** domain-evaluation.md §7 (R-EV-20…R-EV-24), §8.1–§8.2 (R-EV-25…R-EV-28); domain-construction.md R-ST-5; AC-EV-6, AC-EV-23 (coverage), AC-EV-32, AC-EV-33, AC-EV-39, AC-EV-47 (coverage)

## Goal

Isolate this step's new ink, attribute ink to target lines, and compute per-line coverage, recall and precision.

## Scope

**In:** new ink against the reference (R-EV-20, R-EV-21); skipped target samples, including shared and off-page samples (R-EV-22); target sampling and the checked-line rule (R-EV-23); ink attribution between nearby lines (R-EV-24); credit and coverage (R-EV-25); line weights (R-EV-26); recall (R-EV-27); extra marks and precision (R-EV-28); coincident lines of R-ST-5 not counted as errors.

**Out:** rejections, findings and assembly (LM-028, LM-029).

## Acceptance

- AC-EV-6, AC-EV-32, AC-EV-33, AC-EV-39; the coverage parts of AC-EV-23 (0.63 ± 0.03) and AC-EV-47 (≥ 0.95).

## Notes

- Uses the renderer (LM-023, LM-072) and the frames of LM-025/LM-026.
- Starts only after LM-058 (user decision): the measured jitter against `NEW_SEP` informs new-ink isolation.
