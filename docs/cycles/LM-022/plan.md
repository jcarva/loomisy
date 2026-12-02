# Plan: LM-022 Evaluation: result types, score and placeOnPage

- Issue: #20 · Branch: `feat/20-evaluation-score-core` · Size: M
- Written 2026-12-02 by the architect, against the worktree at `main` 3d28b43 (LM-001 scaffold: `src/domain/math/clamp.ts` is the only domain module; jest projects `node` and `app`; domain-purity rule in `eslint.config.js`; `tsconfig.test.json` type-checks tests).

## Scope

Restated from [LM-022](../../backlog/LM-022-evaluation-score-core.md) and [domain-evaluation.md](../../specs/domain-evaluation.md):

- **Result type** (R-EV-54), including `placement: { C, R, phi, delta }`, JSON-serialisable, no pixels.
- **Constants** of §17.2 (all 56, provisional) and `EVALUATION_VERSION` = 1 (R-EV-47), with a version-tied snapshot test (AC-EV-42).
- **`credit(d)`** (R-EV-25).
- **Score, pass, pass mark** (R-EV-29, R-EV-30, R-EV-33) and **`displayScore`** rounded down to 5 (R-EV-31). R-EV-32 holds by construction: nothing here produces points.
- **`placeOnPage(placement, q)`** (R-EV-54, frames of R-EV-3).

**Not done here:** the `evaluateStep` input type and its validation (LM-028, R-EV-53); line weights, coverage, recall and precision computation (LM-027, R-EV-26…R-EV-28: tests here pass Rc and Pr in directly); reference contents (LM-025/LM-026, R-EV-18); findings and explanation logic (LM-029); translation keys and texts (LM-003); the scorer's use of `placeOnPage` and the spy part of AC-EV-50 (LM-028); final constant values (LM-058, LM-071, LM-063).

## Approach

### Module layout

| File | Contents |
|---|---|
| `src/domain/math/eps.ts` | `export const EPS = 1e-9;` (R-EV-48, construction R-DET-3). Shared, so construction (LM-013) and complexity (LM-016) import it instead of copying it. |
| `src/domain/math/round.ts` | `roundHalfUp(x) = Math.floor(x + 0.5 + EPS)` (the same definition as complexity R-CX-9; R-EV-29 writes it out). |
| `src/domain/math/vec2.ts` | `type Vec2 = { readonly x: number; readonly y: number }` (type only). |
| `src/domain/evaluation/constants.ts` | `EVALUATION_VERSION = 1` and `EVALUATION_CONSTANTS`: one frozen object holding the 56 constants of §17.2 under their spec names (`EPS` is the imported shared value, not a second literal). |
| `src/domain/evaluation/types.ts` | Result types (below). Types only, no runtime code. |
| `src/domain/evaluation/score.ts` | `credit`, `computeScore`, `isPassed`, `displayScore`, `scoreSummary`. |
| `src/domain/evaluation/placement.ts` | `placeOnPage`. |
| `src/domain/evaluation/index.ts` | Public exports of the above (where `evaluateStep` joins in LM-028). |

All files follow the domain-purity rule: relative imports inside `src/domain/` only, `Math.<name>` only, no `Date`, `Intl`, `console`, `process`. Names and comments say "score", "rule-based", "line match"; never "AI", "smart", "intelligent" or "accuracy" (C-08, R-EV-44).

### Constants (R-EV-47, §17.2)

- `EVALUATION_CONSTANTS` is `Object.freeze({...} as const)`, keys exactly the §17.2 names; paired cells become separate keys (`REG_SCALE_MIN`, `REG_SCALE_MAX`; `INK_T_HIGH_PM`, `INK_T_LOW_PM`; `NEW_SEP_R`, `NEW_SEP_PX`, ...). The 56 keys: `BORDER_FRAC`, `BG_WINDOW_FRAC`, `INK_T_HIGH_PM`, `INK_T_LOW_PM`, `SPECK_FRAC`, `SPUR_FRAC`, `WIDE_REL`, `WIDE_FLOOR_FRAC`, `PAPER_MIN`, `CLIP_LEVEL`, `CLIP_MAX`, `INK_MIN_FRAC`, `WIDE_MAX_FRAC`, `R_SEARCH_MIN_FRAC`, `R_MIN_FRAC`, `BALL_MIN_IN`, `FIT_ITER`, `OFF_PAGE_MAX`, `INK_MAX_FACTOR`, `NEW_MIN_FRAC`, `PREBLUR`, `NOISE_K`, `FOUND_MIN`, `SHIFT_AGREE`, `OK_COVER`, `EXTRA_NOTE_PR`, `AHEAD_MIN_COVER`, `ROT_FREE`, `ROT_STEP`, `REG_TRIM`, `REG_ROT_MAX`, `REG_SCALE_MIN`, `REG_SCALE_MAX`, `REG_SHIFT_MAX`, `REG_ITER`, `SEED_MARGIN`, `REG_TOL`, `REG_MIN_MATCH`, `REF_GRID`, `NEW_SEP_R`, `NEW_SEP_PX`, `SAMPLE_STEP`, `MIN_LINE_LEN`, `SKIP_MAX`, `TAU_IN`, `TAU_OUT`, `SEARCH`, `HEAD_MARGIN`, `EXTRA_PENALTY`, `PASS_MARK`, `SHADE_CELL`, `SHADE_LEN`, `SHADE_AREA_K`, `EXPLAIN_MAX`, `EXPLAIN_MIN_LOSS`, `EPS`.
- Units are those of the table and are kept in the value, not converted: `*_FRAC` = fraction of the short side (or of the interior / width as the table says), R-unit values as plain numbers in R, angles in **degrees** (`ROT_FREE` 5, `ROT_STEP` 0.5, `REG_ROT_MAX` 5), pixel values in px (`PREBLUR` 5, `NEW_SEP_PX` 6), `INK_T_*_PM` per mille (100, 50). A one-line comment per key names its unit and rule.
- A header comment says the values are provisional (LM-058, LM-071, LM-063) and that any change bumps `EVALUATION_VERSION` and adds a snapshot entry (below).
- *Rejected:* one `export const` per constant (56 exports to keep in sync with the snapshot by hand); a Jest `.snap` file (`jest -u` rewrites it silently, which is exactly the drift AC-EV-42 must catch).

### Version snapshot (AC-EV-42)

`constants.test.ts` holds a hand-written, append-only table:

```ts
const SNAPSHOTS: Record<number, { constants: Record<string, number>; outputs: {...} }> = {
  1: { constants: { BORDER_FRAC: 0.02, /* all 56 */ }, outputs: { /* below */ } },
};
```

- `SNAPSHOTS[EVALUATION_VERSION]` must exist; `EVALUATION_CONSTANTS` must `toStrictEqual` its `constants` (same keys, same values: a changed, added or removed constant fails while the version is unchanged).
- Because R-EV-47 also covers formulas, `outputs` records formula results at fixed inputs: `credit` at the AC-EV-1 distances, `computeScore`/`displayScore`/`isPassed` at E1–E5 and the two AC-EV-4 cases, and `placeOnPage` at one fixed placement and point (C = (800, 600), R = 120, phi = 7, delta = −3, q = (0.6, −0.8)). Integers compare with `toBe`; floats with `toBeCloseTo(v, 12)`. A formula change then also fails unless the version is bumped and a new entry added.
- Old entries stay (history). Editing entry `1` in place to make a change pass is a **blocking review finding** (the test cannot tell; review must).

### Formulas (exact rules)

Programming errors throw `RangeError` (same style as `clamp`); they never become a score.

- **`credit(d)`** (R-EV-25 with R-EV-48 EPS comparisons): `d` must be a number ≥ 0 or `Infinity` (NaN or negative throws). `d ≤ TAU_IN + EPS` → 1; `d ≥ TAU_OUT − EPS` → 0 (`Infinity` included); else `(TAU_OUT − d) / (TAU_OUT − TAU_IN)`.
- **`computeScore(recall, precision)`** (R-EV-29): both must be finite and in [−EPS, 1 + EPS] (else throw), then clamped to [0, 1]. `S = 100 * recall * (1 - EXTRA_PENALTY * (1 - precision))`, evaluated **left to right exactly in this order** (golden values in LM-028 depend on the last bits), then `score = roundHalfUp(S)`, then `clamp(score, 0, 100)`. Returns an integer.
- **`isPassed(score)`** (R-EV-30): `score ≥ PASS_MARK` on the integer score; no EPS (integers).
- **`displayScore(score)`** (R-EV-31): `score` must be an integer in 0–100 (else throw); returns `5 * Math.floor(score / 5)`.
- **`scoreSummary(recall, precision)`** → `{ score, displayScore, passed, passMark }` (the four R-EV-54 fields; `passMark` = `PASS_MARK`), so LM-028 spreads it into the result.
- **`placeOnPage(placement, q)`** (R-EV-54): `p = C + R · Rot(phi) · Rot(delta) · q`, `Rot(θ) = [[cos θ, −sin θ], [sin θ, cos θ]]`, θ in degrees times `Math.PI / 180`, y down, so a positive angle turns **clockwise on screen**. Applied literally: rotate q by delta, then by phi, then scale by R and add C. All inputs must be finite and R > 0 (else throw). *Rejected:* one combined rotation by phi + delta (equal in exact arithmetic, but the two-step form traces line for line to the spec and to R-EV-3's `H_k(rot(δ)·q)`).

### Result types (R-EV-54)

In `types.ts`, all fields `readonly`, arrays `readonly T[]`:

- `Placement = { C: Vec2; R: number; phi: number; delta: number }` (page px, page px, degrees, degrees).
- `RejectReason` = `'LOW_CONTRAST' | 'NO_DRAWING' | 'UNCLEAR_LINES' | 'BALL_NOT_FOUND' | 'DRAWING_TOO_SMALL' | 'PREVIOUS_LINES_NOT_FOUND' | 'OFF_PAGE' | 'LINES_HIDDEN' | 'NOTHING_NEW' | 'TOO_MANY_MARKS'` (R-EV-37).
- `RejectedResult = { status: 'rejected'; reason; messageKey: string; messageParams?: Record<string, string | number>; action?: 'restartDrawing'; version: number }`.
- `LineRole = 'construction' | 'guide'` (construction R-OUT-3; moves to the construction module when LM-014 exists). `Finding = 'missing' | 'shifted' | 'incomplete' | 'ok'`; `Direction = 'higher' | 'lower' | 'left' | 'right' | 'bigger' | 'smaller'` (R-EV-42, R-EV-45).
- `LineResult = { id; nameKey; role; weight; coverage; found; finding; direction? }`.
- `ExplanationItem = { key: string; params: Record<string, string | number | readonly string[]> }` (the `{lines}` list of `drewAhead` is an array of name keys).
- `EvaluationReference = { schemaVersion: number; version: number }`: the two fields R-EV-18 fixes for this item; the rest (points, δ, H_k seed, page and paper size, drawn-ahead IDs) is added by LM-025/LM-026, which own R-EV-18.
- `ScoredResult = { status: 'scored'; version; score; displayScore; passed; passMark; recall; precision; lines; notChecked: readonly string[]; drewAhead: readonly string[]; explanation; warnings: readonly 'ROOM'[]; placement: Placement; reference: EvaluationReference }`.
- `EvaluationResult = RejectedResult | ScoredResult`, discriminated on `status`.

## Files

Add: `src/domain/math/eps.ts`, `round.ts`, `round.test.ts`, `vec2.ts`; `src/domain/evaluation/constants.ts`, `constants.test.ts`, `types.ts`, `types.test.ts`, `score.ts`, `score.test.ts`, `placement.ts`, `placement.test.ts`, `index.ts`. Plus `docs/cycles/LM-022/verify.md` (tester).
Change: nothing else. No protected path, no config, no `package.json`.

## Data and API changes

New pure domain API (`src/domain/evaluation/index.ts`): `EVALUATION_VERSION`, `EVALUATION_CONSTANTS`, `credit`, `computeScore`, `isPassed`, `displayScore`, `scoreSummary`, `placeOnPage` and the result types. `src/domain/math`: `EPS`, `roundHalfUp`, `Vec2`. No storage, no schema, no UI.

## Dependencies

None added. (Property tests use exhaustive or fixed-grid sweeps, see the test plan; `fast-check` is not needed for these bounded inputs.)

## Native changes

None. Pure TypeScript, verified in Node; no development build needed.

## Risks

- **Halves in floating point.** S = 69.5 (AC-EV-4, Pr = 0.39) may come out as 69.49999999999999; plain `Math.round`/`floor(S + 0.5)` would give 69. `roundHalfUp` with `EPS` is what makes 70; tests pin it. The implementer records the raw S of E1–E5 and AC-EV-4 in `verify.md` (printed from a test-local helper, not from domain code).
- **Evaluation order** of the score formula is fixed in this plan; changing it later is a formula change under R-EV-47 (bump).
- **`EPS` ownership.** LM-013's item says construction "exports `EPS`". It must re-export `src/domain/math/eps.ts`, not define a second literal; the lead should pass this to LM-013's plan. Complexity (R-CX-14) and evaluation snapshots both include `EPS`, so a change trips both.
- **Types fixed before their producers.** `EvaluationReference` is deliberately minimal and `LineRole` is local; LM-014, LM-025/LM-026 and LM-028 extend or move them. Type-only changes do not bump `EVALUATION_VERSION`.
- **Snapshot edited in place.** The test cannot detect a same-PR edit of both `constants.ts` and entry `1`; review must (stated in the test file's header comment).
- **Domain rule asks for fast-check** for invariants. Here every invariant has a small bounded domain, so exhaustive and grid sweeps are stronger and deterministic; noted as a conscious deviation, not a precedent.

## CI concurrency and ordering

Not applicable (no workflow changes).

## Test plan

All tests are Node unit tests in the `node` Jest project (`src/domain/**/*.test.ts`), type-checked by `tsconfig.test.json`. Verification: `npm run verify` locally on WSL2. No device, emulator, Maestro or iOS check: nothing here runs on a phone (C-12).

| Criterion / rule | Test (file) | Cases |
|---|---|---|
| **AC-EV-1**, R-EV-25 | `score.test.ts` › credit | d = 0, 0.06, 0.087, 0.105, 0.15, 0.3 → 1, 1, 0.7, 0.5, 0, 0 within 1e-9. Plus: `Infinity` → 0; d = `TAU_IN` + 0.5e-9 → 1 and d = `TAU_OUT` − 0.5e-9 → 0 (EPS comparisons); sweep d = 0…0.5 step 0.001: in [0, 1] and non-increasing; NaN and −0.01 throw. |
| **AC-EV-2**, R-EV-29…R-EV-31 | `score.test.ts` › worked examples | Table-driven E1–E5 from §8.3. Each row holds the weights and coverages; a test-local weighted mean gives Rc, asserted against the listed Rc (0.832, 2/3, 0.75, 0.70, 1.0) within 1e-12; then `scoreSummary(Rc, Pr)` equals exactly `{ score, displayScore, passed, passMark: 70 }`: E1 81/80/true, E2 63/60/false, E3 69/65/false, E4 70/70/true, E5 70/70/true. |
| **AC-EV-3**, R-EV-31, R-EV-33 | `score.test.ts` › displayScore | Exhaustive over every integer 0–100: a multiple of 5, ≤ score, > score − 5; < 70 for every score < 70, ≥ 70 for every score ≥ 70; and `isPassed(s) === (displayScore(s) >= PASS_MARK)` ("a fail never shows as 70 or more"). 2.5, −1 and 101 throw. |
| **AC-EV-4**, R-EV-30 | `score.test.ts` › pass boundary | (Rc 1, Pr 0.39) → score 70, passed; (Rc 1, Pr 0.38) → score 69, not passed. |
| R-EV-29 invariants | `score.test.ts` › grid | Rc, Pr over 0…1 step 0.005 (40 401 pairs): score an integer in 0–100, non-decreasing in Rc and in Pr; corners (0, ·) → 0, (1, 1) → 100, (1, 0) → 50. Inputs 1 + 1e-12 accepted, 1.01, −0.01 and NaN throw. |
| R-EV-30, R-EV-33 | `constants.test.ts` | `PASS_MARK` is an integer multiple of 5; `passMark` in `scoreSummary` equals it. |
| `roundHalfUp` (R-EV-29, R-EV-48) | `math/round.test.ts` | 2.5 → 3, 2.4999 → 2, 69.49999999999999 → 70, 69.4999 → 69, 0 → 0, 100 → 100. |
| **AC-EV-42**, R-EV-47, §17.2 | `constants.test.ts` › snapshot | `SNAPSHOTS[EVALUATION_VERSION]` exists; `EVALUATION_CONSTANTS` `toStrictEqual` its 56 constants; recorded formula outputs reproduce (integers exact, floats to 12 digits). `EVALUATION_VERSION` is a positive integer. `EVALUATION_CONSTANTS` is frozen; `EVALUATION_CONSTANTS.EPS === EPS`; sanity `TAU_IN < TAU_OUT < SEARCH`. The implementer shows the test failing once (change one value locally, run, revert) and records it in `verify.md`. |
| **AC-EV-50** (formula part), R-EV-54, R-EV-3 | `placement.test.ts` | phi = 90, delta = 0, C = (0, 0), R = 1: (1, 0) → (0, 1) within 1e-9. delta = 90, phi = 0: same. phi = 10, q = (0, −1) (top of the ball): x > 0 (clockwise on screen, y down). phi = delta = 0, C = (0, 0), R = 1: identity. C = (100, 200), R = 50, no rotation, q = (1, −1) → (150, 150). phi = 30, delta = 60 equals phi = 90 within 1e-9; phi = −20, delta = 20 equals no rotation within 1e-9. Similarity: over phi, delta in −180…180 step 15 and q on a small grid, |p − C| = R·|q| within 1e-9. Non-finite input or R ≤ 0 throws. |
| R-EV-54 result type | `types.test.ts` | A sample `ScoredResult` (with `placement`) and a `RejectedResult` built in the test survive `JSON.parse(JSON.stringify(x))` deep-equal; `// @ts-expect-error` cases (checked by `npm run typecheck`): a scored result without `placement`, an unknown `reason`, `status: 'scored'` with `reason`, a `warnings` entry other than `'ROOM'`. |
| Purity (R-EV-48) | `npm run lint` | The domain-purity rule passes on every new file. |
| Wording (C-08) | review | No "AI", "smart", "intelligent", "accuracy" in names or comments. |

Out of this item's tests: the "placed only through `placeOnPage`" spy and golden scores of AC-EV-50 (LM-028).
