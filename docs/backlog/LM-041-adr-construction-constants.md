# LM-041 — ADR: construction and complexity constants tuned on reference faces

- **Status:** todo
- **Type:** adr
- **Size:** M
- **Depends on:** LM-016, LM-035, LM-045
- **Specs:** domain-construction.md OQ-9, §10 (user reviews the sketch over each fixture), R-ST-2, R-MOD-5, R-MOD-6; domain-complexity.md CQ-9, R-CX-14, AC-CX-17; domain-evaluation.md §16 (golden values)

## Goal

Tune the construction's proportion and limit defaults and the complexity weights once on the reference faces, record the final values, and freeze them before calibration.

## Scope

**In:**
- A **debug-only fixture viewer** (not in production builds) that shows the sketch over each generated-face fixture on the phone, using LM-045's canvas; the user reviews and approves each reference image (construction §10, P-16).
- Tune the proposed constants (OQ-9); the user orders the faces by difficulty by eye and the weights follow that order with fixed tier bounds (CQ-9).
- Record final values in an ADR; bump `COMPLEXITY_VERSION`; update snapshots and construction reference fixtures; **regenerate the evaluation goldens** whose inputs change (reviewed diff, with an `EVALUATION_VERSION` bump if any evaluation result changes).

**Out:** the evaluation pass mark (LM-063).

## Acceptance

- The ADR is accepted by the user with the before/after values and the user's approval of each fixture's sketch.
- AC-CX-17's snapshot, the construction reference fixtures and the evaluation goldens match the new values; `npm run verify` green.
- The viewer is absent from the production bundle (static check).

## Notes

- **Needs the user:** reviewing sketches on their phone and ordering the faces; the user runs `eas build`.
- Must be accepted before LM-063 (calibration happens after the construction constants are frozen, R-EV-34).
