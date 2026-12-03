# LM-013 — Construction: input checks and model fit

- **Status:** done (#19, PR #32)
- **Type:** feature
- **Size:** L
- **Depends on:** LM-001
- **Specs:** domain-construction.md §4 (R-IN-1…R-IN-5), §5 (R-MOD-1…R-MOD-6), §9 (R-DET-1…R-DET-3), Appendix A, Appendix C; AC-1, AC-4, AC-5, AC-11, AC-12

## Goal

The first half of `construct`: validate the landmark input and fit the Loomis model (ball, pose, proportions) to it, as a pure, deterministic TypeScript module.

## Scope

**In:**
- Input types (R-IN-1, R-IN-2) and the exported limit constants (R-IN-5, `EPS`), used later by complexity.
- Validity checks in order, with reason codes (R-IN-4); bounds inclusive.
- Rotation and projection, pose, ball fit (pass 1), individual proportions in `'fitted'` and `'ideal'` modes (pass 2), fit quality (R-MOD-1…R-MOD-6).
- A test helper that projects the model with known parameters into synthetic landmarks (round trip), reused by later items.

**Out:** visibility, stages, lines and output sampling (LM-014); the landmark adapter (LM-035); tuning the proportion defaults (LM-041).

## Acceptance

- AC-1, AC-4, AC-5, AC-11, AC-12.
- Two runs on the same input give deep-equal output; the module passes the domain-purity lint (LM-002).

## Notes

- Constants are the spec's proposals; they are tuned once in LM-041 (OQ-9).
- **Risk:** the named landmarks L1–L18 (R-IN-2) are at risk until the landmark ADR (LM-012) confirms the chosen library can give or derive them; a gap there may need a spec change.
- The plan checks a property-testing library (for example fast-check): current version and licence.
