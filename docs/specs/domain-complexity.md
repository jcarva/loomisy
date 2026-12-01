# Spec: domain-complexity (complexity rating and base points)

> Status: **approved by the user, 2026-12-01.** All sections approved; open questions decided (§11). The proportions factor was dropped (CQ-4) and its weight moved to turn.

Related: [02-product.md](../02-product.md) (P-02, P-03, P-04, P-05), [domain-construction.md](domain-construction.md) (approved 2026-12-01), [ADR-0003](../adr/0003-on-device-processing.md), constraints C-07, C-08 in [01-context.md](../01-context.md). Points, multipliers, levels and streaks belong to `gamification.md`.

## 1. Purpose

When the user picks a photo, the app rates how hard the head will be to draw. The rating gives the drawing its **base points** (P-05). This spec covers:

- which construction outputs the rating reads;
- the complexity factors, how each is normalised, and how they combine into one score;
- the tiers and reasons shown to the user, and their wording;
- the mapping from score to base points, and the interface to the gamification spec.

The rating is a **pure, deterministic, rule-based TypeScript function** in the domain module (ADR-0003). It runs on the phone, after the construction. It is never described as "AI", "smart" or "intelligent" (C-08).

## 2. Scope

**In scope (v1):**
- Rating any photo that `construct` accepts (`ok: true`), that is every pose inside P-02 and the construction limits (construction R-IN-5).
- Factors that follow from the head pose: turn, tilt, roll, and turn and tilt together.
- The base points for one drawing, and the reasons the UI shows.

**Out of scope (v1):**
- The step multiplier, the final points formula, levels and streaks (`gamification.md`). This spec only defines the interface (R-CX-13).
- Rejected photos. They have no rating (R-CX-3).
- The face's own proportions (CQ-4).
- Anything the construction does not output: hair, beards, glasses, headwear, expression, lighting, photo sharpness, skin texture (§4.3, CQ-7).
- Storing the rating. Persistence belongs to `capture.md` and `gamification.md`; this spec only says what must be stored (R-CX-1).
- Rating the user's drawing. That is `domain-evaluation.md`.

## 3. Where the rating sits in the flow

The product flow ([02-product.md §2.2](../02-product.md#22-core-flow)) lists "rate the complexity" before "generate the sketch". Technically the rating needs the fitted model, so `construct` runs first and the rating is computed from its result. The UI may show the rating before it shows the sketch. Nothing about the flow changes for the user.

**R-CX-1.** The rating is computed once, when the user confirms the photo for a new drawing. These fields are stored with the drawing: `version`, `score`, `tier`, `basePoints`, `reasons` (R-CX-12). Points awarded when the drawing is finished use the stored `basePoints`, never a fresh computation (CQ-10). How and where they are stored is owned by `capture.md` and `gamification.md`.

*Why:* the landmark model may give slightly different landmarks for the same photo on another run or device. The pure function is deterministic, but its input may not be. Storing the rating keeps the promised points stable.

*Note:* the construction model has the same re-run drift. The sketch and step targets must also come from one stored construction result, not be recomputed between steps. That belongs where the drawing is stored (`capture.md`), not here.

## 4. Inputs

### 4.1 What is read

**R-CX-2.** The input is the `model` object of a successful `construct` result (construction R-OUT-2). Only these fields are read:

| Field (construction name) | Unit | Used for |
|---|---|---|
| `yaw` | degrees, sign per R-IN-3 | turn factor, combined factor |
| `pitch` | degrees, sign per R-IN-3 | tilt factor, combined factor |
| `frame.roll` | degrees, sign per R-IN-3 | roll factor |

The limit constants `YAW_MAX`, `PITCH_MAX`, `ROLL_MAX` and `EPS` are imported from the construction module (construction R-IN-5, R-DET-3), not copied.

**R-CX-3. Invalid input.** A photo that `construct` rejects has no model, so it has no rating and no points. `rateComplexity` accepts only a model. It throws (a programming error; `construct` never returns such a model, construction AC-18) when:
- yaw, pitch or roll is not finite;
- \|yaw\| > `YAW_MAX` + `EPS`, \|pitch\| > `PITCH_MAX` + `EPS` or \|roll\| > `ROLL_MAX` + `EPS`.

### 4.2 What is deliberately not read

| Item | Why it is not a factor |
|---|---|
| `frame.c`, `frame.r` | Position and size in the photo do not change how hard the head is to draw. |
| Line visibility (construction R-MOD-7), hidden lines | Visibility is a fixed function of the pose: yaw cut-offs (5°, 15°, 25°) and the facing test on the ball, which depends on yaw and pitch. Counting it would count the pose twice and add steps to an otherwise smooth score. |
| `t_n`, `t_c` | Dropped (CQ-4). The fitted thirds move with landmark noise, and an error in the estimated pitch leaks into them, because they are fitted with the pose fixed (construction R-MOD-5). |
| `w_c`, `J` | Chin width and jaw position are drawn from the person's landmarks whatever their value; they do not add a measuring task in the Loomis method. |
| `t_h` | Always canonical (construction R-MOD-5). |
| Proportion mode | Only affects t_n and t_c, which are not read. |
| Fit residual | It measures how well the model fits the landmarks, not how hard the drawing is. Using it would give more points for worse photos. |
| Stages, steps, N | The number of steps is handled by the step multiplier (P-05), not by complexity. |

`confidence` is a field of the construction **input** (construction R-IN-1), not of the model. The rating never sees it, and would not use it for the same reason as the residual.

### 4.3 What cannot be measured on the device from these outputs

The construction receives 18 landmarks and a head pose (construction R-IN-1, R-IN-2). It sees no hair, beard, glasses, headwear or clothing, and it does not classify expression. Glasses, beards and fringes are accepted silently (construction OQ-7). So "detail" in the sense of hair or accessories **cannot be derived** from the available data, and v1 does not rate it (CQ-7).

## 5. Factors

Each factor is a number in [0, 1]. 0 means "no extra difficulty", 1 means "the most this factor can add inside the accepted range". `clamp01(x) = min(1, max(0, x))`.

**R-CX-4. Factors.**

| ID | Factor | Formula | Why it adds difficulty (own reasoning) |
|---|---|---|---|
| `turn` | Head turn | f_turn = clamp01(\|yaw\| / `YAW_MAX`) | One side plane opens up, the centre line moves toward the turn, the far ear, jaw and side oval drop out, and the far half of the face is compressed. Most lines change shape. |
| `tilt` | Head tilt up or down | f_tilt = clamp01(\|pitch\| / `PITCH_MAX`) | The brow, hairline and nose latitudes bend into curves. On the page the top third (hairline to brow) changes differently from the two lower thirds, which shrink together (construction Appendix C), so equal-thirds measuring no longer works directly. |
| `roll` | Sideways lean | f_roll = clamp01(\|roll\| / `ROLL_MAX`) | The geometry is only rotated in the picture plane, but the drawer must hold every line at an angle instead of square to the page. Smaller effect than turn or tilt (CQ-5). |
| `combined` | Turn and tilt together | f_comb = f_turn · f_tilt | A head that is both turned and tilted is foreshortened in two directions at once; this is harder than either alone. The product is 0 when either angle is 0. |

**R-CX-5. Symmetry.** Every factor depends only on absolute angles. A pose and its mirror (yaw → −yaw, roll → −roll) get the same rating. Tilting up and tilting down by the same angle get the same rating (CQ-6).

**R-CX-6. Boundary poses.** `construct` accepts angles up to the limit plus `EPS` (construction R-DET-3). Clamping keeps every factor ≤ 1, so a pose exactly at, or up to `EPS` beyond, a limit gets factor 1.

**R-CX-7. Shape.** Factors are linear in the angle in v1. A curved mapping (for example slow growth for small angles) is not used; changing that would be a new version (R-CX-14).

## 6. Combining into one score

**R-CX-8. Raw value.** `raw = Σ wᵢ · fᵢ` over the four factors. The weights are ≥ 0 and sum to 1 within 1e-12, so raw is in [0, 1] up to float error.

| Weight | Value | Reasoning |
|---|---|---|
| `W_TURN` | 0.50 | Turn changes the most lines and decides which lines exist. Includes the 0.05 freed by dropping proportions (CQ-4). |
| `W_TILT` | 0.30 | Tilt bends the guide lines; its range (20°) is smaller than for turn. |
| `W_ROLL` | 0.10 | In-plane only; the drawer can partly undo it by turning the paper. |
| `W_COMBINED` | 0.10 | Extra for compound foreshortening. |

These are this spec's own starting values. They are tuned once on the generated reference faces (P-11), together with the construction defaults (construction OQ-9), then recorded in an ADR and frozen (CQ-9).

In score points (100 · wᵢ · fᵢ): turn adds 10/9 per degree of yaw, tilt 1.5 per degree of pitch, roll 0.5 per degree of roll, and combined 10 · f_turn · f_tilt.

**R-CX-9. Score.** `score = min(100, max(0, roundHalfUp(100 · raw)))`, an integer from 0 to 100, where `roundHalfUp(x) = Math.floor(x + 0.5 + EPS)`. Factor values and raw are not rounded before this step.

**R-CX-10. Tiers.** The score maps to one of three tiers with inclusive integer bounds (CQ-3):

| Tier ID | Score | Label key | English draft label |
|---|---|---|---|
| `easy` | 0–33 | `complexity.tier.easy` | Easy |
| `medium` | 34–66 | `complexity.tier.medium` | Medium |
| `hard` | 67–100 | `complexity.tier.hard` | Hard |

**Tier calibration (intent of the values).**
- A straight front view is Easy. A full 20° tilt alone scores 30 and stays Easy; with a full 20° roll as well it scores 40 (Medium).
- A full 45° turn alone scores 50: Medium. Turn alone can never reach Hard: at most 50 + 10 (full roll) = 60.
- Hard needs turn and tilt together. At a 45° turn, the score is 50 + 1.5·t + 0.5·t = 50 + 2t for a tilt of t degrees. It reaches 67 when 100·raw ≥ 66.5, that is 0.5 + 0.3·t/20 + 0.1·t/20 ≥ 0.665, so t ≥ 8.25°.
- Most everyday photos are near frontal, so most real photos are expected to rate Easy. That is intended: harder heads are the exception and earn more.

When tuning (CQ-9), the tier bounds stay fixed and only the weights are tuned, so the meaning of each tier is stable. The tuning also checks how the reference faces spread across tiers.

## 7. Base points

**R-CX-11. Mapping.** `basePoints = BASE_MIN + roundHalfUp((BASE_MAX − BASE_MIN) · score / 100)`. It is an integer, computed from the integer score, so it never depends on float detail beyond R-CX-9. Points follow the score continuously, not the tier (CQ-2).

| Constant | Value | Note |
|---|---|---|
| `BASE_MIN` | 10 | Points for the easiest accepted photo. Must be ≥ 1, so every finished drawing earns something. |
| `BASE_MAX` | 30 | Points for the hardest accepted photo. |

The hardest accepted head is worth three times the easiest (CQ-1). With these values (BASE_MAX − BASE_MIN) · score / 100 = score / 5, whose fraction is always .0, .2, .4, .6 or .8, so the rounding never meets a half.

## 8. Output and interface

**R-CX-12. API.** One function: `rateComplexity(model)` returns

```
{
  version,      // COMPLEXITY_VERSION (R-CX-14)
  score,        // integer 0–100 (R-CX-9)
  tier,         // 'easy' | 'medium' | 'hard' (R-CX-10)
  tierKey,      // translation key of the tier label
  basePoints,   // integer, BASE_MIN..BASE_MAX (R-CX-11)
  reasons,      // 1–2 translation keys, chosen by R-CX-17
  factors       // list in the fixed order turn, tilt, roll, combined:
                //   { id, value, contribution, labelKey }
}
```

- `value` is fᵢ rounded to 1e-4; `contribution` is 100 · wᵢ · fᵢ (in score points) rounded to 1e-2. Rounding follows construction R-OUT-9: `Math.round(v · k) / k`, and −0 becomes 0. Both are for display and tests only; the score and the reasons use unrounded values.
- `labelKey` is the factor's reason key, for example `complexity.reason.turn`.
- The output is plain, JSON-serialisable data with no image pixels. It is face-derived data and stays on the phone (C-07).

**R-CX-13. Interface to gamification.** The gamification spec receives:
- `basePoints`, an integer in [`BASE_MIN`, `BASE_MAX`] (both exported constants, so gamification can size its levels);
- the chosen step count N, an integer in 3–10 (P-04).

It owns the step multiplier, the final points formula and its rounding (P-05), and retries keep full points (P-03). This spec makes no assumption about the multiplier beyond P-05 ("fewer steps = higher multiplier").

## 9. Determinism and versioning

**R-CX-14. Version.** Every constant the output depends on is part of the rating version: the four weights, the tier bounds, `BASE_MIN`, `BASE_MAX`, `REASON_MIN_CONTRIBUTION`, and the imported `YAW_MAX`, `PITCH_MAX`, `ROLL_MAX`, `EPS`. `COMPLEXITY_VERSION` is an integer, starting at 1. Any change to one of these constants or to a formula bumps it, including a change made in the construction module. A change to translation texts only (the words behind a key) does not bump it. Drawings keep the rating and version they were created with (R-CX-1).

**R-CX-15.** `rateComplexity` is a pure function: no randomness, no clock, no I/O, no network, no global state. The same model gives exactly the same output.

**R-CX-16. Monotonic.** With the other inputs fixed, a larger \|yaw\|, \|pitch\| or \|roll\| never gives a lower score, tier or base points.

## 10. What the user sees and wording

**R-CX-17. Reasons (pure, in the output).** `reasons` is computed in `rateComplexity`; the UI only displays it.
1. Candidates are `turn`, `tilt` and `roll` whose unrounded contribution (100 · wᵢ · fᵢ) is ≥ `REASON_MIN_CONTRIBUTION` − `EPS`. `REASON_MIN_CONTRIBUTION` = 3 score points.
2. Candidates are sorted by contribution, largest first. Two contributions that differ by at most `EPS` are a tie; ties keep the fixed factor order (turn, tilt, roll).
3. The first two are taken.
4. If those two are `turn` and `tilt` (in either order), `reasons` is the single key `complexity.reason.combined` instead.
5. If there are no candidates, `reasons` is `['complexity.reason.none']`.

`combined` is not a candidate in step 1. Its contribution (10 · f_turn · f_tilt) is never larger than that of turn or tilt, so it could never rank in the top two; step 4 is how it is shown.

The UI shows, after the photo is accepted:
- the tier label;
- the base points (before the step multiplier, or the final points once N is chosen, as the product spec decides);
- the `reasons`, in order.

Draft texts (English, translation keys per P-09):

| Key | Draft |
|---|---|
| `complexity.reason.turn` | The head is turned to the side. |
| `complexity.reason.tilt` | The head is tilted up or down. |
| `complexity.reason.roll` | The head leans to one side. |
| `complexity.reason.combined` | The head is both turned and tilted. |
| `complexity.reason.none` | Front view: a good place to start. |

**R-CX-18. Honest wording (C-08).** Rating texts describe the rating as based on the head's estimated angle. They never use "AI", "smart" or "intelligent". Where the method is explained, the text may say it is rule-based, for example "Rated by fixed rules from the head's estimated angle." The score number is not shown, so the rating does not look more precise than it is (CQ-8).

**R-CX-19.** Every rating text exists in the translation files and is at most 100 characters in English.

## 11. Decisions (user, 2026-12-01)

| ID | Question | Decision | Rationale |
|---|---|---|---|
| CQ-1 | Base point range | **10–30** (`BASE_MIN`, `BASE_MAX`) | Small, readable numbers; a 3× spread rewards hard heads without dwarfing easy practice. |
| CQ-2 | Points follow the score or the tier? | **Continuous from the score** (R-CX-11); the tier is a label | No cliff at tier bounds where 1° would change the points by 10. |
| CQ-3 | Number of tiers and names | **3: Easy / Medium / Hard** | Enough to set expectations; generic labels (C-10). |
| CQ-4 | Count the face's proportions? | **No; dropped.** Its weight (0.05) goes to turn | Fitted thirds move with landmark noise, saturate at the construction clamps, and absorb pitch-estimate errors. |
| CQ-5 | Count roll? | **Yes, weight 0.10** | A leaning head is somewhat harder for beginners, though the geometry is the same. |
| CQ-6 | Tilt up vs tilt down | **Same rating** | No measured reason to prefer one; can be revisited with calibration drawings (P-12). |
| CQ-7 | "Detail" (hair, glasses, beard, accessories) | **Left out of v1** | Not measurable from the construction outputs (§4.3); hand tagging would be easy to game. |
| CQ-8 | Show the 0–100 score? | **No**: tier, base points and reasons only | A number suggests more precision than fixed rules on an estimated pose give (C-08). |
| CQ-9 | Weights and constants | **Tune once on the reference faces, record the final values in an ADR, freeze them** (as construction OQ-9) | Tier bounds stay fixed; the user orders the faces by eye, and weights are adjusted to follow that order and the intended tier spread (§6). |
| CQ-10 | Rating after a constants change | **Keep the stored rating per drawing** (R-CX-1) | Points promised to the user do not change mid-drawing. |

## 12. Acceptance criteria

Tests build `model` objects directly (finite values inside the construction limits), or take them from `construct` on synthetic landmarks and generated-face fixtures (P-11). No real faces (C-09). Unlisted angles are 0.

| ID | Given | When | Then |
|---|---|---|---|
| AC-CX-1 | yaw = pitch = roll = 0 | `rateComplexity` | score 0, tier `easy`, basePoints = `BASE_MIN` (10), every factor value 0, reasons = `['complexity.reason.none']` |
| AC-CX-2 | The worked examples below | `rateComplexity` | Exactly the score, tier, basePoints and reasons listed |
| AC-CX-3 | \|yaw\| = `YAW_MAX`, \|pitch\| = `PITCH_MAX`, \|roll\| = `ROLL_MAX` | `rateComplexity` | score 100, tier `hard`, basePoints = `BASE_MAX` (30) |
| AC-CX-4 | yaw = `YAW_MAX` + 1e-10 (accepted by `construct` under R-DET-3) | `rateComplexity` | f_turn = 1; same output as at `YAW_MAX` |
| AC-CX-5 | Any model and its mirror (yaw → −yaw, roll → −roll); and pitch p vs −p | `rateComplexity` | Identical output |
| AC-CX-6 | Property test: random valid models; one of \|yaw\|, \|pitch\|, \|roll\| increased, the rest fixed | `rateComplexity` | score, tier rank and basePoints never decrease |
| AC-CX-7 | Property test: random valid models | `rateComplexity` | score is an integer in 0–100; basePoints an integer in `BASE_MIN`..`BASE_MAX`; every factor value in [0, 1]; reasons has 1–2 keys; no NaN; output is JSON-serialisable |
| AC-CX-8 | Two models differing only in `frame.c`, `frame.r`, `t_n`, `t_c`, `w_c`, `J` or the residual | `rateComplexity` | Identical output |
| AC-CX-9 | yaw = 29.7° and 30.6°; yaw = 45° with pitch = 8° and 8.5° | `rateComplexity` | Scores 33, 34, 66, 67 (100·raw = 33.0, 34.0, 66.0, 67.0); tiers `easy`, `medium`, `medium`, `hard` |
| AC-CX-10 | The same model twice | `rateComplexity` | Deep-equal output, including `version` |
| AC-CX-11 | A model with: a NaN or infinite yaw, pitch or roll; \|yaw\| = `YAW_MAX` + 1e-6; \|pitch\| = `PITCH_MAX` + 1e-6; \|roll\| = `ROLL_MAX` + 1e-6 | `rateComplexity` | Throws in each case |
| AC-CX-12 | The weight constants | read | Each is ≥ 0; they sum to 1 within 1e-12 |
| AC-CX-13 | A drawing created and stored (version, score, tier, basePoints, reasons), then the app updated with a new `COMPLEXITY_VERSION` | the drawing is finished | The stored fields are unchanged and points use the stored basePoints (store-level or end-to-end test, in the items for `capture.md` / `gamification.md`) |
| AC-CX-14 | The English translation file | scanned | Every key in R-CX-10 and R-CX-17 exists and is ≤ 100 characters; none matches `/\b(ai\|smart\|intelligen\w*)\b/i` |
| AC-CX-15 | The domain module source | static check (review or lint rule) | `rateComplexity` imports nothing outside `src/domain/` and uses no `Math.random`, `Date` or I/O |
| AC-CX-16 | A rated photo on a phone | the user confirms the photo | The tier label, the base points and the reasons (one or two lines) are shown. No 0–100 number is shown. |
| AC-CX-17 | A snapshot of the four weights, the tier bounds, `BASE_MIN`, `BASE_MAX`, `REASON_MIN_CONTRIBUTION` and the imported `YAW_MAX`, `PITCH_MAX`, `ROLL_MAX`, `EPS`, stored together with `COMPLEXITY_VERSION` | the test runs | It fails if any value differs from the snapshot while `COMPLEXITY_VERSION` is unchanged |
| AC-CX-18 | yaw = 1°; and yaw = 2.7° | `rateComplexity` | yaw 1°: turn contribution 1.11 (< 3), reasons = `['complexity.reason.none']`. yaw 2.7°: contribution 3.00 (at the threshold), reasons = `['complexity.reason.turn']` |
| AC-CX-19 | yaw = 45°, pitch = 20° | `rateComplexity` | reasons = `['complexity.reason.combined']` (turn and tilt are the top two) |
| AC-CX-20 | Tie order: yaw = 9°, roll = 20° (turn 50·9/45 = 10, roll 10·1 = 10; equal within `EPS`) | `rateComplexity` | reasons = `['complexity.reason.turn', 'complexity.reason.roll']` |
| AC-CX-21 | yaw = 45°, roll = 20° (turn 50, roll 10) | `rateComplexity` | reasons = `['complexity.reason.turn', 'complexity.reason.roll']` |

### Worked examples for AC-CX-2

Factor order: turn, tilt, roll, combined. raw = 0.50·f_turn + 0.30·f_tilt + 0.10·f_roll + 0.10·f_comb. basePoints = 10 + roundHalfUp(score / 5). No 100·raw value below lies within 0.1 of a half.

| # | yaw | pitch | roll | Factors | raw (arithmetic) | score | tier | basePoints | reasons |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 0 | 0 | 0 | 0, 0, 0, 0 | 0 | 0 | easy | 10 | none |
| 2 | 45 | 0 | 0 | 1, 0, 0, 0 | 0.50 | 50 | medium | 10 + 10 = 20 | turn |
| 3 | 0 | −20 | 0 | 0, 1, 0, 0 | 0.30 | 30 | easy | 10 + 6 = 16 | tilt |
| 4 | 0 | 0 | 20 | 0, 0, 1, 0 | 0.10 | 10 | easy | 10 + 2 = 12 | roll |
| 5 | 30 | 10 | 5 | 0.6667, 0.5, 0.25, 0.3333 | 0.33333 + 0.15 + 0.025 + 0.03333 = 0.54167 | 54 | medium | 10 + round(10.8) = 21 | combined |
| 6 | 45 | 8 | 0 | 1, 0.4, 0, 0.4 | 0.50 + 0.12 + 0.04 = 0.66 | 66 | medium | 10 + round(13.2) = 23 | combined |
| 7 | 45 | 8.5 | 0 | 1, 0.425, 0, 0.425 | 0.50 + 0.1275 + 0.0425 = 0.67 | 67 | hard | 10 + round(13.4) = 23 | combined |
| 8 | −45 | 20 | 0 | 1, 1, 0, 1 | 0.50 + 0.30 + 0.10 = 0.90 | 90 | hard | 10 + 18 = 28 | combined |
| 9 | 45 | 20 | 20 | 1, 1, 1, 1 | 0.50 + 0.30 + 0.10 + 0.10 = 1.00 | 100 | hard | 30 | combined |

In row 5 the contributions are turn 33.33, tilt 15, roll 2.5. Roll is below 3, so the top two candidates are turn and tilt, and step 4 of R-CX-17 gives `combined`.

The user also looks at the ratings of the reference faces on a phone and confirms the order and the tier spread look right (CQ-9).

## Sources

No external sources are used beyond those of [domain-construction.md](domain-construction.md#sources). The factors, weights, tiers and point values are this spec's own reasoning about which pose changes make a head harder to draw. They are confirmed on the reference faces (CQ-9).
