# Plan: LM-016 Complexity rating

- Issue: #45 · Branch: `feat/45-complexity-rating` · Size: M
- Written 2026-12-03 by the architect, against the worktree at `main` 4f41297 (LM-013/LM-014 construction in `src/domain/construction/`, LM-003 translations in `src/i18n/` with `complexity.json` and the text-rule tests in `test/i18n/`, LM-022 `src/domain/math/` with `EPS` and `roundHalfUp`, the domain-purity lint rule of LM-001 in `eslint.config.js`).

## Scope

Restated from [LM-016](../../backlog/LM-016-complexity-rating.md) and [domain-complexity.md](../../specs/domain-complexity.md) R-CX-2…R-CX-19:

- `rateComplexity(model)`: a pure, rule-based function of the construction model's `yaw`, `pitch` and `frame.roll` that returns `version`, `score`, `tier`, `tierKey`, `basePoints`, `reasons` and `factors` (R-CX-12).
- Factors turn, tilt, roll, combined (R-CX-4…R-CX-7), raw and score (R-CX-8, R-CX-9), tiers (R-CX-10), base points with exported `BASE_MIN` = 10 and `BASE_MAX` = 30 (R-CX-11, R-CX-13), reasons (R-CX-17), invalid input throws (R-CX-3).
- `COMPLEXITY_VERSION` = 1 and its append-only constants-and-outputs snapshot (R-CX-14, AC-CX-17).
- Acceptance: AC-CX-1…AC-CX-12, AC-CX-14, AC-CX-15, AC-CX-17…AC-CX-21.

**Not done here:**
- Showing the rating, and AC-CX-16 (LM-050).
- Storing the rating per drawing, R-CX-1's storage side and AC-CX-13 (LM-032).
- Tuning the weights, and the ADR that freezes them (LM-041, CQ-9). This item uses the spec's starting values.
- Translation texts. The nine keys already exist in `src/i18n/locales/en/complexity.json` (LM-003). No text changes.
- Points, multipliers and levels (LM-017). LM-017 imports `BASE_MIN` and `BASE_MAX` from here.

## Approach

### Module layout (`src/domain/complexity/`)

| File | Contents |
|---|---|
| `constants.ts` | `COMPLEXITY_VERSION = 1`; named constants `W_TURN` 0.5, `W_TILT` 0.3, `W_ROLL` 0.1, `W_COMBINED` 0.1, `TIER_EASY_MAX` 33, `TIER_MEDIUM_MAX` 66, `BASE_MIN` 10, `BASE_MAX` 30, `REASON_MIN_CONTRIBUTION` 3; and `COMPLEXITY_CONSTANTS`, a frozen object of those nine plus the imported `YAW_MAX`, `PITCH_MAX`, `ROLL_MAX`, `EPS` (13 keys). A header comment states the bump rule of R-CX-14 and points at the snapshot test. |
| `types.ts` | `ComplexityTier` (`'easy' \| 'medium' \| 'hard'`), `FactorId` (`'turn' \| 'tilt' \| 'roll' \| 'combined'`), `ComplexityFactor` (`{ id, value, contribution, labelKey }`), `ComplexityRating` (the R-CX-12 shape, readonly fields and arrays), `FACTOR_IDS` (frozen, in the fixed order). |
| `rate.ts` | `rateComplexity(model: LoomisModel): ComplexityRating` and its private helpers: `assertRateable`, `factorValues`, `tierOf(score)`, `basePointsOf(score)`, `chooseReasons(contributions)`. |
| `index.ts` | Public surface: `rateComplexity`, `COMPLEXITY_VERSION`, `COMPLEXITY_CONSTANTS`, `BASE_MIN`, `BASE_MAX`, `FACTOR_IDS`, and the types. |

Imports: `YAW_MAX`, `PITCH_MAX`, `ROLL_MAX`, `EPS` and the type `LoomisModel` from `../construction` (its index, which already re-exports `EPS` "so complexity can import it from here"); `roundHalfUp` and `roundTo` from `../math/round`; `clamp` from `../math/clamp` (or an inline `clamp01`). Nothing else. No constant is copied (R-CX-2).

### `roundTo` moves to `src/domain/math/round.ts`

R-CX-12 rounds `value` and `contribution` "as construction R-OUT-9". That function, `roundTo(v, scale)` (`Math.round(v · scale) / scale`, −0 → 0), lives today in `src/domain/construction/lines.ts` and is not exported from the construction index. The plan moves it, unchanged, next to `roundHalfUp` in `src/domain/math/round.ts`; `lines.ts` imports it from there; its four `R-OUT-9: roundTo` assertions move from `lines.test.ts` to `round.test.ts`. Behaviour does not change; the construction reference and determinism tests guard that.
*Rejected:* a deep import of `../construction/lines` (couples complexity to a private construction file); a local copy (two rounding rules that can drift).

### The computation, in order

1. **Check** (R-CX-3). Read `y = model.yaw`, `p = model.pitch`, `r = model.frame.roll`. Throw a `RangeError` when one is not a finite number (`Number.isFinite`), or when `Math.abs(y) > YAW_MAX + EPS`, `Math.abs(p) > PITCH_MAX + EPS` or `Math.abs(r) > ROLL_MAX + EPS`. The message names the field and the rule ("yaw is outside the accepted range"), **not the value**: angles are face-derived data (C-07), and messages can end up in logs.
2. **Factors** (R-CX-4, R-CX-6). `fTurn = clamp01(|y| / YAW_MAX)`, `fTilt = clamp01(|p| / PITCH_MAX)`, `fRoll = clamp01(|r| / ROLL_MAX)`, `fComb = fTurn · fTilt`. `Math.abs` makes every factor +0 or positive, so no −0 reaches the output.
3. **Raw and score** (R-CX-8, R-CX-9). `raw = W_TURN·fTurn + W_TILT·fTilt + W_ROLL·fRoll + W_COMBINED·fComb`, summed in that fixed order. `score = min(100, max(0, roundHalfUp(100 · raw)))`. Nothing is rounded before this.
4. **Tier** (R-CX-10). `score ≤ TIER_EASY_MAX` → `easy`; `≤ TIER_MEDIUM_MAX` → `medium`; else `hard`. `tierKey = 'complexity.tier.' + tier`.
5. **Base points** (R-CX-11). `BASE_MIN + roundHalfUp((BASE_MAX − BASE_MIN) · score / 100)`.
6. **Contributions.** `cᵢ = 100 · wᵢ · fᵢ`, unrounded, for the reasons.
7. **Reasons** (R-CX-17). See reading R2 below.
8. **Output.** A fresh plain object; `factors` in the order turn, tilt, roll, combined, with `value = roundTo(fᵢ, 1e4)`, `contribution = roundTo(cᵢ, 100)`, `labelKey = 'complexity.reason.' + id`. Not frozen (plain JSON-serialisable data is all R-CX-12 asks); the input is never mutated. No caching, no module state (R-CX-15).

The parameter type is the full `LoomisModel`, as R-CX-2 says "the `model` object of a successful `construct` result". *Rejected:* a narrow `{ yaw, pitch, frame: { roll } }` type, which would invite callers to rate a raw adapter pose that `construct` never accepted.

### Version snapshot (R-CX-14, AC-CX-17)

Follows the evaluation module's pattern (`src/domain/evaluation/constants.test.ts`).

- `constants.test.ts` holds `SNAPSHOTS: Record<number, { constants: Record<string, number>; outputs: Record<string, Expected> }>`, **append-only**. Entry `1` records the 13 values of `COMPLEXITY_CONSTANTS` and the full outputs (score, tier, basePoints, reasons, rounded factor values and contributions) of the nine worked examples of AC-CX-2.
- Tests: `COMPLEXITY_VERSION` is a positive integer with an entry; `COMPLEXITY_CONSTANTS` `toStrictEqual` the entry's constants and has exactly 13 keys; `rateComplexity` reproduces the entry's outputs; `COMPLEXITY_CONSTANTS` is frozen and its `YAW_MAX`, `PITCH_MAX`, `ROLL_MAX`, `EPS` are `toBe` the construction module's exports (imported, not copied).
- Effect: changing any weight, bound, base value or threshold here, **or a limit or `EPS` in the construction module**, fails the test until `COMPLEXITY_VERSION` is bumped and entry `N+1` is added. A formula change shows up through the recorded outputs. A comment says that editing an existing entry is a blocking review finding (the test cannot tell). Translation text changes touch none of this (R-CX-14).
- LM-041 will bump to version 2 with the tuned weights and add entry 2.

### Readings of the spec

| # | Where | Ambiguity | Reading taken |
|---|---|---|---|
| R1 | R-CX-3 | Error type and message | `RangeError`; message names field and rule, never the value (C-07). Tests use `toThrow(RangeError)`. |
| R2 | R-CX-17 step 2 | "Sort with ties within `EPS`" is not a transitive comparator; `Array.prototype.sort` with one is implementation-defined in edge cases | Select instead of sort: scan the candidates in the fixed order turn, tilt, roll and take the first whose contribution is not exceeded by more than `EPS` by any later one (a later one replaces the current best only if `c > best + EPS`); remove it; repeat once. Same result as the spec for every case where ties are pairwise (all ACs); deterministic in the pathological chain case (three values spread over < 2·`EPS`). |
| R3 | R-CX-17 step 4 | "Those two are turn and tilt" | Applies only when exactly two keys were taken and they are `{turn, tilt}`; result `['complexity.reason.combined']`. A single candidate stays a single key. |
| R4 | R-CX-12 | Which key is a factor's `labelKey` for `combined` | `complexity.reason.combined` (same pattern as the others). |
| R5 | R-CX-8, R-CX-9 | Sum order and whether score comes from raw or from the summed contributions | From `raw` summed in the fixed factor order; contributions are separate (reasons and display). No example lies within 0.1 of a half, so either would pass; fixing one order keeps runs bit-identical (R-CX-15). |
| R6 | R-CX-12 | Is `combined` a reason candidate | No (R-CX-17 says so); it is in `factors` only. |
| R7 | R-CX-9 | The `min/max` clamp on the score | Kept as a guard against float error at raw ≈ 1 (0.5 + 0.3 + 0.1 + 0.1 may sum to 0.9999999999999999). |
| R8 | AC-CX-5, AC-CX-10 | Jest `toEqual` treats +0 and −0 as different | Step 2 and `roundTo` keep −0 out of the output, so mirrored inputs with zero angles deep-equal. |
| R9 | Backlog "AC-CX-15 (via LM-002)" | Which item owns the static check | See AC-CX-15 below: the domain-purity rule is LM-001's and already runs; LM-002's scope excludes it. |

### AC-CX-15: what this item does and what is left to LM-002

AC-CX-15 asks for a static check that `rateComplexity` imports nothing outside `src/domain/` and uses no `Math.random`, `Date` or I/O.

- **Already in place (LM-001):** the block for `src/domain/**/*.{ts,…}` in `eslint.config.js` (non-test files) bans package and alias imports, relative imports that leave `src/domain/`, `Math.random` and any aliasing of `Math`, the globals `Date`, `Temporal`, `performance`, `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `process`, `console`, `localStorage`, `crypto`, `globalThis`, timers, `require()` and dynamic `import()`. `test/lint/domain-purity.test.ts` proves each ban with a blocked and an allowed case. The glob covers the new `src/domain/complexity/` folder with no config change.
- **This item:** puts the code only in `src/domain/complexity/` (non-test files), imports only `../construction` and `../math/*`, and runs `npm run lint` (part of `npm run verify`) with zero warnings. The reviewer confirms the import list. That meets AC-CX-15 in full; `verify.md` records it as "lint (LM-001 domain-purity rule) + review".
- **Left to LM-002:** nothing for AC-CX-15. LM-002's scope lists "the domain-purity rule (LM-001)" as out; its app-wide rules (network, console, media modules) do not narrow the domain further. The backlog line "AC-CX-15 (via LM-002)" should read "via LM-001" (see the summary; the architect does not edit backlog files).
- No change to `eslint.config.js` and no new lint test.

### AC-CX-14

Already met by LM-003: `test/i18n/texts.test.ts` ("AC-CX-14: every complexity key exists, within 100 characters, none banned") checks `complexity.json` against `test/i18n/expectedKeys.ts` with the `complexity.*` rule of `test/i18n/textRules.ts` (limit 100, C-08 pattern). This item adds the link from the domain side: every key `rateComplexity` can emit (`tierKey`, every `reasons` entry, every `labelKey`) satisfies `isTranslationKey` from `src/i18n/keys.ts`. A domain **test** file may import `src/i18n` (the purity rule skips test files); production code does not.

### Wording (C-08)

Identifiers, comments, error messages and test names say "rating", "rule", "factor", "estimated angle". Never "AI", "smart" or "intelligent". The rating is described as rule-based where it is described at all.

## Files

| Change | Path |
|---|---|
| add | `src/domain/complexity/constants.ts`, `types.ts`, `rate.ts`, `index.ts` |
| add | `src/domain/complexity/rate.test.ts`, `rate.property.test.ts`, `constants.test.ts`, `keys.test.ts`, `construct.test.ts` |
| add | `test/support/complexity/model.ts`: `modelOf({ yaw, pitch, roll }, overrides?)` builds a valid `LoomisModel` (fixed frame and proportions), and `arbModel()` (fast-check: `arbValidPose`, `arbFrame`, `arbProportions` from `test/support/construction/arbitraries.ts`, plus residual and proportion mode) |
| change | `src/domain/math/round.ts`, `round.test.ts` (receive `roundTo` and its tests) |
| change | `src/domain/construction/lines.ts`, `lines.test.ts` (import `roundTo` from `../math/round`; tests moved) |
| fill | `docs/cycles/LM-016/plan.md` (this file); `verify.md` and `review.md` later in the cycle |

No change to `app/`, `src/i18n/`, `eslint.config.js`, `package.json` or any protected path.

- **Dependencies:** none new. `fast-check` (already a dev dependency) for the property tests.
- **Native changes:** none. No permission, config plugin or build profile.
- **Data and API changes:** new public domain API (`rateComplexity`, constants, types). No storage schema change (LM-032).

## Risks

- **Float near thresholds.** AC-CX-18 (yaw 2.7°: contribution 3 ± 1 ulp) and AC-CX-20 (10 vs 10) sit exactly on a comparison. Both are covered by the `EPS` in the rules and asserted directly. The AC-CX-9 scores sit ≥ 0.5 from any half. Low.
- **Moving `roundTo`** touches merged construction code. Pure move, guarded by the construction reference and determinism tests. If review prefers no construction change, the fallback is to import `roundTo` from `../construction/lines` (noted as rejected above for coupling).
- **Version discipline** relies on review for "do not edit old snapshot entries", as in the evaluation module.
- **Weights will change** in LM-041. The snapshot mechanism makes that a version bump, not a silent change.
- **Verification is Node only.** No UI, no device step; WSL2 is enough. iOS is not involved.

## CI concurrency and ordering

Not applicable: no workflow changes.

## Test plan

All tests run in the Jest `node` project (`src/domain/**/*.test.ts`) through `npm run verify`. No component or Maestro tests: there is no UI in this item. Models are built with `modelOf` (unlisted angles 0) or taken from `construct` on synthetic landmarks; no real faces (C-09). Property tests use fast-check with a fixed seed recorded in the test, `numRuns` ≥ 500.

| AC | Test file | Cases |
|---|---|---|
| AC-CX-1 | `rate.test.ts` | (0, 0, 0): score 0, `easy`, `tierKey` `complexity.tier.easy`, basePoints 10, every factor `value` and `contribution` 0, reasons `['complexity.reason.none']`, `version` = `COMPLEXITY_VERSION`. |
| AC-CX-2 | `rate.test.ts` | `it.each` over the nine worked examples: exact score, tier, basePoints, reasons; factor values to 1e-4 as listed (0.6667, 0.5, 0.25, 0.3333 for row 5). |
| AC-CX-3 | `rate.test.ts` | All eight sign combinations of (±45, ±20, ±20): score 100, `hard`, basePoints 30. |
| AC-CX-4 | `rate.test.ts` | yaw `YAW_MAX + 1e-10` (and the same for pitch and roll, and at exactly limit + `EPS`): turn value 1, output `toEqual` the output at the limit. |
| AC-CX-5 | `rate.test.ts`, `rate.property.test.ts` | Fixed: row 5 and its mirror; pitch 10 vs −10; zeros vs −0. Property: any `arbModel`, mirrored (yaw, roll negated) and pitch negated give `toEqual` outputs. |
| AC-CX-6 | `rate.property.test.ts` | Property: random model, one axis, a larger \|angle\| up to the limit (same sign), others fixed: score, tier rank (easy 0 < medium 1 < hard 2) and basePoints never decrease. |
| AC-CX-7 | `rate.property.test.ts` | Property: score integer 0–100; basePoints integer 10–30; every factor value in [0, 1]; contributions finite; reasons length 1–2; no NaN anywhere; `JSON.parse(JSON.stringify(out))` `toEqual` `out`. |
| AC-CX-8 | `rate.test.ts`, `rate.property.test.ts` | Fixed pose, models differing only in `frame.c`, `frame.r`, `tN`, `tC`, `wC`, `jaw`, `residual`, `proportionMode` (and `tH`): identical outputs. Property over `arbModel` extras with the pose held. |
| AC-CX-9 | `rate.test.ts` | yaw 29.7 → 33 `easy`; 30.6 → 34 `medium`; (45, 8) → 66 `medium`; (45, 8.5) → 67 `hard`. |
| AC-CX-10 | `rate.test.ts` | Same deep-frozen model twice: outputs `toEqual`, including `version`; the input is unchanged (frozen input does not throw). |
| AC-CX-11 | `rate.test.ts` | Throws `RangeError` for NaN, +∞, −∞ in each of yaw, pitch, roll (9 cases); for yaw ±(45 + 1e-6), pitch ±(20 + 1e-6), roll ±(20 + 1e-6) (6 cases). Allowed counterparts at exactly the limit do not throw. The message does not contain the value. |
| AC-CX-12 | `constants.test.ts` | Each of the four weights ≥ 0; `\|sum − 1\| ≤ 1e-12`. |
| AC-CX-14 | `test/i18n/texts.test.ts` (existing, LM-003) and `keys.test.ts` | Existing test: keys exist, ≤ 100 characters, no C-08 word. New: every `tierKey`, `reasons` entry and `labelKey` produced over the worked examples plus a fast-check sample, and the five reason and three tier keys built from `FACTOR_IDS` and the tiers, satisfy `isTranslationKey`. |
| AC-CX-15 | `npm run lint` (LM-001 rule, `test/lint/domain-purity.test.ts`) and review | Lint passes with zero warnings on `src/domain/complexity/`; reviewer confirms imports are only `../construction` and `../math/*`. |
| AC-CX-17 | `constants.test.ts` | The snapshot mechanism above: constants `toStrictEqual` entry `COMPLEXITY_VERSION`, 13 keys, outputs reproduced, construction limits `toBe` the construction exports. Plus a negative check in the test itself: a copy of the snapshot with one value changed is not equal (proves the comparison bites). |
| AC-CX-18 | `rate.test.ts` | yaw 1: turn contribution 1.11, reasons `none`. yaw 2.7: contribution 3, reasons `['complexity.reason.turn']`. |
| AC-CX-19 | `rate.test.ts` | (45, 20, 0): reasons `['complexity.reason.combined']`. |
| AC-CX-20 | `rate.test.ts` | (9, 0, 20): reasons `['complexity.reason.turn', 'complexity.reason.roll']`; also (−9, 0, −20). Plus unit tests of `chooseReasons` for a tilt/roll tie (tilt first) and a tie of all three within `EPS` (turn, tilt → `combined`). |
| AC-CX-21 | `rate.test.ts` | (45, 0, 20): reasons `['complexity.reason.turn', 'complexity.reason.roll']`. |

Also covered (no AC number):
- **R-CX-3 vs construction AC-18** (`construct.test.ts`): `construct` on `syntheticInput(defaultFace(pose))` for the corner and edge poses (each angle at 0, ±limit) and a few interior poses returns `ok: true`, and `rateComplexity(result.model)` does not throw and yields a valid rating. This proves the real producer and the guard agree at the bounds.
- **R-CX-12 rounding:** `value` and `contribution` equal `roundTo(·, 1e4)` and `roundTo(·, 100)` of the unrounded values; no −0 (`Object.is`).
- **`roundTo` move:** the four existing R-OUT-9 assertions pass from `round.test.ts`; construction tests unchanged and green.

Evidence for `verify.md`: `npm run verify` output (typecheck, lint, format, Jest with the counts of the new files, doctor, export check).

## Summary for approval

1. A new pure module `src/domain/complexity/` with `rateComplexity(model)`, the spec's starting weights, three tiers, base points 10–30 and rule-based reasons.
2. Constants live in one frozen `COMPLEXITY_CONSTANTS` (13 values, including the imported construction limits and `EPS`), pinned by an append-only snapshot of constants and worked-example outputs per `COMPLEXITY_VERSION` (= 1).
3. `roundTo` moves from construction to `src/domain/math/round.ts` so both modules share the R-OUT-9 rounding.
4. AC-CX-14 and AC-CX-15 reuse what exists (LM-003 text tests; LM-001 purity lint); nothing is waiting on LM-002.
5. No new dependencies, no native or CI change, no UI, no storage.

**Risks:** float comparisons on exact thresholds (covered by `EPS` and direct tests); a small change to merged construction code (pure move); snapshot history relies on review.

**For the user / lead:** approve the plan (M item). The backlog item says "AC-CX-15 (via LM-002)"; it is LM-001's rule that covers it, so the lead may want to correct that line.
