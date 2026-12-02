# LM-017 — Points, step multiplier and levels

- **Status:** todo
- **Type:** feature
- **Size:** M
- **Depends on:** LM-016
- **Specs:** gamification.md R-GM-1, R-GM-2, R-GM-4…R-GM-6, R-GM-18…R-GM-22, R-GM-33, R-GM-34, R-GM-36 (points and level functions); AC-GM-1…AC-GM-4, AC-GM-5 (points and level inputs), AC-GM-6, AC-GM-7, AC-GM-8, AC-GM-22 (points and levels part), AC-GM-23

## Goal

The pure points and level functions: `stepMultiplierPct`, `finalPoints`, `levelThreshold`, `levelForPoints`, `levelProgress`, with the version snapshot.

## Scope

**In:** `MULT_PCT` table (R-GM-4); final points formula and rounding (R-GM-6); level curve with `LEVEL_STEP` 20 and `P_MAX` (R-GM-18…R-GM-20); progress object (R-GM-22); `GAMIFICATION_VERSION` and snapshot (R-GM-33, AC-GM-22); the `LEVEL_CURVES` list and its test (R-GM-34, AC-GM-23).

**Out:** streak (LM-018); state and awards (LM-019).

## Acceptance

- AC-GM-1…AC-GM-4, AC-GM-6, AC-GM-7, AC-GM-8, AC-GM-23; AC-GM-5 for `finalPoints`, `levelForPoints`, `levelProgress`, `levelThreshold`; AC-GM-22's `finalPoints` table and T(1)…T(50).

## Notes

- R-GM-34: constants can be tuned freely until the first public release; `LEVEL_CURVES` gets its first entry then (LM-068 checks it).
- Depends on LM-016 for the exported `BASE_MIN`/`BASE_MAX` (AC-GM-6).
