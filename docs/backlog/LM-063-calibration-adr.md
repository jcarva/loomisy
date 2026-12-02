# LM-063 — Calibration drawings and pass-mark ADR

- **Status:** todo
- **Type:** adr
- **Size:** L
- **Depends on:** LM-041, LM-052, LM-071
- **Specs:** [02-product.md](../02-product.md) P-12; domain-evaluation.md §9 (R-EV-33, R-EV-34), §19 item 4, AC-EV-44; gamification.md GQ-1 (multiplier may be tuned after calibration)

## Goal

Set the pass mark and, if needed, the tolerances from the user's own drawings, record the agreement in an ADR, and turn the calibration photos into golden fixtures.

## Scope

**In:** the R-EV-34 procedure: the user draws 3–5 heads from generated faces at N = 10, scanning every attempt in the app, with deliberate errors on some steps; the pending pages are copied off with LM-075's debug-only export; the user labels each attempt "accept" or "not yet" without seeing the score; synthetic anchors; choose the multiple of 5 with the best balanced accuracy, tuning listed constants first if agreement is below 80 %; record values, agreement table and score distribution; bump `EVALUATION_VERSION`; add the pages as fixtures.

**Out:** changing the multiplier table (only if the user asks, GQ-1).

## Acceptance

- The ADR is accepted by the user with the agreement table.
- AC-EV-44: every calibration attempt's stored golden score and pass reproduced exactly in Node.
- Calibration pages show only paper, metadata stripped, source and licence per file (C-09).

## Notes

- **Needs the user:** 3–5 calibration drawings and labels (P-12); the user runs `eas build`.
- Starts only after the construction constants are frozen (LM-041) and the real-paper constants are set (LM-071). Needs the scan path up to S-16 (LM-052), not the finish screens.
