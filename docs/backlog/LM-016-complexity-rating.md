# LM-016 — Complexity rating

- **Status:** done (#45, PR #53)
- **Type:** feature
- **Size:** M
- **Depends on:** LM-013, LM-003
- **Specs:** domain-complexity.md R-CX-2…R-CX-19 (R-CX-1's storage side is LM-032); AC-CX-1…AC-CX-12, AC-CX-14, AC-CX-15, AC-CX-17…AC-CX-21

## Goal

`rateComplexity(model)`: the factors, score, tier, base points and reasons, as a pure module with its version snapshot.

## Scope

**In:**
- Factors turn, tilt, roll and combined, normalised and combined into the score (R-CX-4…R-CX-9); tiers (R-CX-10); base points 10–30 with exported `BASE_MIN` and `BASE_MAX` (R-CX-11, R-CX-13).
- Output shape with factors and rounding (R-CX-12); reasons chosen in the pure function (R-CX-17).
- `COMPLEXITY_VERSION` and the constants snapshot (R-CX-14, AC-CX-17); invalid input throws (R-CX-3).

**Out:** showing the rating (LM-050); storing it per drawing (LM-032, AC-CX-13); tuning the weights (LM-041).

## Acceptance

- AC-CX-1…AC-CX-12, AC-CX-14 (via LM-003), AC-CX-15 (via LM-001's domain-purity lint rule), AC-CX-17…AC-CX-21.

## Notes

- Imports `YAW_MAX`, `PITCH_MAX`, `ROLL_MAX` and `EPS` from LM-013.
