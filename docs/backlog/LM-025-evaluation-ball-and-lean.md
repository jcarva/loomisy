# LM-025 — Evaluation: step-1 ball fit and head lean

- **Status:** todo
- **Type:** feature
- **Size:** L
- **Depends on:** LM-024, LM-072
- **Specs:** domain-evaluation.md §6.1–§6.3 (R-EV-13…R-EV-16), R-EV-3; AC-EV-24; stage-level parts of AC-EV-21, AC-EV-22

## Goal

Place the head on the page at step 1 by finding the drawn ball, and estimate the drawing's lean, giving the similarity transform the scorer uses.

## Scope

**In:** one drawing frame per drawing (R-EV-13); ball search and fit with fixed grids and iterations (R-EV-14); ball found and large enough (R-EV-15); head lean δ, provisional on the side plane and fixed on the centre lines (R-EV-16).

**Out:** registration at k ≥ 2 (LM-026); matching (LM-027).

## Acceptance

- AC-EV-24: N = 3, step 1, yaw ±45°, pitch ±20°: C within 0.02 R and R within 2 %.
- Stage level: ball radius 0.06 of the short side reported too small, 0.09 accepted (AC-EV-21 inputs); ellipse aspect 1.1 found, 1.3 not found (AC-EV-22 inputs); a 4° and a 7° lean estimated within 1°.

## Notes

- Score-level checks of these cases run in LM-028 and LM-029.
