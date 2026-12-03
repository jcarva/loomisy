# Plan: LM-014 Construction: stages, lines and output

- Issue: #34 · Branch: `feat/34-construction-stages-lines` · Size: L
- Written 2026-12-02 by the architect, against the worktree at `main` 131131b: LM-013's fit is merged in `src/domain/construction/` (`fitConstruction`, `fitModel`, `rotationMatrix`, `projectPoint`, the model-point builders, `nearSide`), and LM-003's English texts are merged (`src/i18n/locales/en/construction.json`).
- Spec: [domain-construction.md](../../specs/domain-construction.md) as amended 2026-12-02 (R-MOD-6 residual, Appendix C bound).

## Scope

Restated from [LM-014](../../backlog/LM-014-construction-stages-lines.md):

- `construct(input, options?)`: wraps LM-013's `fitConstruction` and returns `{ ok: false, reason, messageKey }` or `{ ok: true, model, stages }` (R-OUT-1, R-IN-6).
- Visibility (R-MOD-7): normal clipping of the ball lines, the far side oval / ear line / brow chord, far ear and far jaw cut-offs.
- The ten stages S1–S10, their line IDs, roles, `nameKey`s, title and instruction keys (R-ST-1…R-ST-4, R-ST-6); landmark-based eyes, nose base and mouth (R-ST-1, R-ST-2).
- Lines `{ id, stageId, role, nameKey, closed, segments, segmentsHead }` (R-OUT-3); hidden lines left out (R-OUT-4); anchors always present (R-OUT-5); stroke weight (R-OUT-7); sampling and clipping (R-OUT-8, Appendix B); rounding (R-OUT-9); plain JSON data (R-OUT-10).
- R-ST-5's coincident lines documented in code (and checked by tests).
- Acceptance: AC-2, AC-3, AC-6, AC-6b, AC-7, AC-8, AC-9, AC-10, AC-17 (with LM-003's text check), AC-18's construct part; stored reference fixtures at 0.02 px (R-DET-2).

**Not done here** (one line each):
- `planSteps`, `newLineIds`, `targetLineIds`, R-OUT-6, R-STEP-*, AC-13…AC-16, AC-18's step part: LM-015.
- Drawing the lines (pixel widths, colours, halos): LM-045 with LM-004's `lineStyle`. LM-014 only exports the relative weights.
- Generated-face fixtures and AC-19: LM-011 / LM-035. The reference fixtures here use synthetic landmarks.
- Tuning any constant (OQ-9) and regenerating the fixtures after it: LM-041.
- No change to the fit (R-IN-4, R-MOD-3…6): `fitConstruction` and `fitModel` stay as merged.

## Approach

### Pipeline

```
construct(input, options)
  fit = fitConstruction(input, options)                 // LM-013, unchanged; throws on a bad mode or shape
  if !fit.ok -> { ok: false, reason, messageKey: `construction.reject.${reason}` }
  rot = rotationMatrix({ yaw, pitch, roll: frame.roll })
  for each stage in STAGES (catalogue order):
    for each line in stage.lines (catalogue order):
      if !ruleVisible(line, yaw) -> skip                 // R-MOD-7 cut-offs
      polylines = sample(line)                          // Appendix B; ball lines clipped by normal z > EPS
      out = finishLine(polylines, frame)                // round, head coords, merge, drop < 2 points
      if out has no polyline -> skip                     // R-OUT-4
  -> { ok: true, model: fit.model, stages }
```

The model is passed through unchanged (R-OUT-2 is LM-013's `LoomisModel`). No new iteration except the clipping bisection (fixed 30 steps).

### Output types (added to `types.ts`)

```ts
type StageId = 'ball' | 'sidePlane' | 'centreLine' | 'browLine' | 'thirds'
             | 'chin' | 'jaw' | 'ears' | 'eyes' | 'noseMouth';
type LineId = 'ball.outline' | 'side.oval.l' | 'side.oval.r' | 'side.earLine.l' | ...;  // the 22 IDs of R-ST-6
type LineRole = 'construction' | 'guide';
type XY = readonly [number, number];
type Polyline = readonly XY[];

interface ConstructionLine {
  readonly id: LineId; readonly stageId: StageId; readonly role: LineRole;
  readonly nameKey: string;          // `construction.line.<id>`
  readonly closed: boolean;
  readonly segments: readonly Polyline[];      // image px, rounded 0.01
  readonly segmentsHead: readonly Polyline[];  // q = rotCCW(roll)((p - c)/r), rounded 1e-4
}
interface ConstructionStage {
  readonly id: StageId;
  readonly titleKey: string;         // `construction.stage.<id>.title`
  readonly instructionKey: string;   // `construction.stage.<id>.instruction`
  readonly lines: readonly ConstructionLine[];  // present lines only, catalogue order
}
type ConstructResult =
  | { readonly ok: false; readonly reason: RejectionReason; readonly messageKey: string }
  | { readonly ok: true; readonly model: LoomisModel; readonly stages: readonly ConstructionStage[] };
```

- `stages` always has the 10 stages in S1…S10 order (R-ST-3). Every stage keeps at least one line for every valid pose (each has an always-visible line: S1 ball; S2 near oval; S3 both anchors; S4 near chord; S5 `noseLine.face`; S6, S7 near jaw, S8 near ear, S9, S10), which LM-015's AC-18 step part relies on.
- Property order is fixed by one object literal per type, so `toStrictEqual` and `JSON.stringify` are stable. No `undefined` fields (they would be lost in JSON).

### Stage catalogue (`stages.ts`)

One frozen constant, `STAGES`, is the single source for stage IDs, line IDs, roles, `closed` and keys. `construct` maps over it; `LM-015` will read it too.

| Stage | Lines (order) | Role | Closed |
|---|---|---|---|
| `ball` | `ball.outline` | construction | yes |
| `sidePlane` | `side.oval.l`, `side.oval.r` / `side.earLine.l`, `side.earLine.r` | construction / guide | yes / no |
| `centreLine` | `centre.ball`, `centre.face` | guide | no |
| `browLine` | `browLine.ball`, `browLine.side.l`, `browLine.side.r` | guide | no |
| `thirds` | `hairline.ball`, `noseLine.ball`, `noseLine.face` | guide | no |
| `chin` | `chin.line` | construction | no |
| `jaw` | `jaw.l`, `jaw.r` | construction | no |
| `ears` | `ear.l`, `ear.r` | construction | yes |
| `eyes` | `eye.l`, `eye.r` | construction | yes |
| `noseMouth` | `nose.base`, `mouth.line` | construction | no |

- Keys are built from the IDs once, in the catalogue: `construction.stage.<id>.title`, `.instruction`, `construction.line.<lineId>`. The domain does not import `src/i18n` (purity); a test ties the catalogue to the English file (AC-17 below).
- Each line entry also carries its side (`'left'` for `.l`, `'right'` for `.r`, none otherwise), used by the visibility rules and the curve builders. `.l` is the subject's left = model +x (R-ST-6, R-MOD-1).
- `ROLE_WEIGHT = { guide: 1, construction: 2 }` (R-OUT-7), frozen and exported. LM-004 owns the pixel widths; nothing imports across.
- **R-ST-5** is a doc comment on `STAGES` that lists the six design coincidences and points to domain-evaluation R-EV-22 (same-step and shared lines are handled geometrically there). No exported data: evaluation does not need it. Tests check each coincidence geometrically (below).

### Visibility (`visibility.ts`, R-MOD-7)

- New limits in `limits.ts`: `SIDE_FAR_MAX = 5`, `EAR_FAR_MAX = 15`, `JAW_FAR_MAX = 25` (degrees, inclusive).
- `isFarSide(side, yaw)`: `side !== nearSide(yaw)` and `|yaw|` not within EPS of 0. At yaw within EPS of 0 both sides are near (R-MOD-4's definition), so nothing is cut. `nearSide` is reused from `fitBall.ts`.
- `ruleVisible(line, yaw)`: far `side.oval`, `side.earLine`, `browLine.side` need `!isAbove(|yaw|, SIDE_FAR_MAX)`; far `ear` needs `!isAbove(|yaw|, EAR_FAR_MAX)`; far `jaw` needs `!isAbove(|yaw|, JAW_FAR_MAX)`; every other line is rule-visible.
- `isFrontFacing(rot, v)`: `rotate(rot, v)[2] > EPS` (the turned ball normal of a point v on the unit sphere is v itself). Used only for the four ball lines (`centre.ball`, `browLine.ball`, `hairline.ball`, `noseLine.ball`). `ball.outline`, the side-plane lines, face-plane lines, ears, jaws and landmark lines are drawn whole when rule-visible, as R-MOD-7 says.
- Within bounds the four ball lines always keep a visible part (worst case `noseLine.ball` at t_n = 0.85, pitch −20°, yaw 45°: max normal z ≈ 0.20). The R-OUT-4 drop path is still implemented and unit-tested with a forced back-facing curve.

### Curves (`curves.ts`, Appendix B)

Model-space parametric curves, each a function of θ (degrees) plus its θ range; straight segments as two model points; image-space lines from landmarks.

| Line | Definition | Range |
|---|---|---|
| `ball.outline` | image space `(c.x + r cos θ, c.y + r sin θ)` | 0° → 360°, clockwise on screen |
| `side.oval.s` | `(s·d, (2/3) sin θ, (2/3) cos θ)` | 0° → 360° |
| `side.earLine.s` | `(s·d, 2/3, 0)` → `(s·d, −2/3, 0)` | segment |
| latitude t (brow 0, hairline t_h, nose −t_n) | ρ = √(1 − t²); `(ρ sin θ, t, ρ cos θ)` | −θm → +θm, θm = asin(min(1, d/ρ)) |
| `browLine.side.s` | `(s·d, 0, 2/3)` → `(s·d, 0, −2/3)` | segment |
| `centre.ball` | `(0, sin θ, cos θ)` | 90° → 0° |
| `centre.face` | B → K | segment |
| `noseLine.face` | `(−NOSE_HALF, −t_n, 1)` → `(NOSE_HALF, −t_n, 1)` | segment |
| `chin.line` | C− → C+ | segment |
| `jaw.s` | J_s → C_s (far J is the mirror x → −x) | segment |
| `ear.s` | b = 1/6 + (1/6) cos θ, y = −t_n/2 + (t_n/2) sin θ; `(s·(d + b sin φ_ear), y, −b cos φ_ear)` | 0° → 360° |
| `eye.s` | image space; right eye L4 (outer), L6 (inner); left eye L5, L7 | two arcs, 16 intervals each |
| `nose.base` | L8 → L2 → L9 | landmark points |
| `mouth.line` | L10 → L12 → L11 | landmark points |

- `s` = `sideSign(side)` (right −1, left +1), from `model.ts`. Model points are projected with LM-013's `projectPoint`.
- **Eyes (R-ST-2):** new constants in `model.ts`: `EYE_UPPER_SAGITTA = 0.2`, `EYE_LOWER_SAGITTA = 0.12` (fractions of the corner distance L). Each arc is the circular arc through the two corners with sagitta f·L, so its bulge is perpendicular to the chord. The bulge side is chosen with the head's up direction in the image, `up = (sin roll, −cos roll)` (y down): the upper arc bulges to the side where `perp · up > 0`, the lower arc to the other side. Radius `R = (L²/4 + h²)/(2h)`, half-angle `α = 2·atan(2h/L)`, sampled at 16 equal angle intervals. The polyline is upper arc outer → inner (17 points), then lower arc inner → outer (16 more points, the shared inner corner once): 33 points, first and last are the exact outer-corner landmark, `closed: true`.

### Sampling and clipping (`sampling.ts`, R-OUT-8, Appendix B)

- `ANGLE_STEP_DEG = 2`, `CLIP_ITERATIONS = 30`, `EYE_INTERVALS = 16`, exported for tests.
- **Angle list** for a range a → b: a, then every multiple of 2° strictly between a and b in the direction of travel, then b. Angles are computed as `k · 2` (integer k), never by repeated addition. A multiple of 2° within EPS of an end is not added twice. For the ranges that start on a multiple of 2° (0 → 360, 90 → 0) this is exactly "step by 2° and include the end": 181 and 46 samples.
- **Closed curves** (`ball.outline`, `side.oval`, `ear`): 0° → 360° inclusive; the last point is set to the first point, so the closure is exact before rounding.
- **Clipping** (ball lines only): each sample gets `visible = isFrontFacing`. Runs of visible samples become polylines. Between a visible and a hidden neighbour, bisection on θ for exactly 30 iterations (lo = visible end, hi = hidden end; `mid` visible → lo = mid, else hi = mid); the crossing point added as the polyline end is the point at the final **visible** end `lo`, so every output point is front-facing.
- Straight segments are their two end points; landmark lines are their landmark points (R-OUT-8).

### Finishing a line (`lines.ts`, R-OUT-3, R-OUT-9)

For each polyline of unrounded image points p:

1. `segmentsHead` point: `q = rotCCW(roll)((p − c)/r)` with `rotCCW(θ) = [[cos θ, sin θ], [−sin θ, cos θ]]` in y-down coordinates (the inverse of the clockwise-positive roll; domain-evaluation `placeOnPage` uses the same convention). c and r are the model's unrounded frame. Rounded with `Math.round(v · 1e4) / 1e4`.
2. `segments` point: `Math.round(v · 100) / 100` (R-OUT-9).
3. Both: −0 becomes 0.
4. A point whose rounded image point equals the previous point's is dropped from both arrays (same index), so no zero-length piece reaches evaluation.
5. A polyline with fewer than 2 points is dropped (Appendix B). A line with no polyline left is not output (R-OUT-4).

`roundTo(v, scale)` lives in `lines.ts`; nothing under `src/domain/math/` changes.

### Public API (`index.ts`)

Adds: `construct`; types `ConstructResult`, `ConstructionStage`, `ConstructionLine`, `StageId`, `LineId`, `LineRole`, `Polyline`, `XY`; constants `STAGES`, `ROLE_WEIGHT`, `SIDE_FAR_MAX`, `EAR_FAR_MAX`, `JAW_FAR_MAX`. `fitConstruction` stays exported (LM-041 tuning, LM-016).

### Determinism (R-DET-1…R-DET-3)

- Pure: relative imports inside `src/domain/` only; no clock, randomness, I/O or mutable module state; `STAGES` and `ROLE_WEIGHT` are deep-frozen.
- One fixed loop order (catalogue order, samples in θ order). Only fixed-count iteration (30-step bisection). Every threshold through `isAbove` / `isBelow` / `> EPS`.

### Dependencies

None new. Uses `fast-check` (already a dev dependency from LM-013) and `prettier` (already a dev dependency, used only by the fixture update path in a test helper).

### Native changes

None. No permission, config plugin or build-profile change.

### Verification on this machine

Pure TypeScript in the Jest `node` project on WSL2; `npm run verify` is the gate. No device or iOS cloud build: nothing is bundled into a screen yet.

## Files

Change (all inside `src/domain/construction/`):
- `types.ts`: output types above.
- `limits.ts`, `limits.test.ts`: `SIDE_FAR_MAX`, `EAR_FAR_MAX`, `JAW_FAR_MAX` and their spec values.
- `model.ts`, `model.test.ts`: `EYE_UPPER_SAGITTA`, `EYE_LOWER_SAGITTA`.
- `index.ts`: the exports above.
- `determinism.test.ts`: adds `construct` to the two-run property.

Add:
- `src/domain/construction/stages.ts`, `stages.test.ts` (catalogue, R-ST-3, R-ST-5 comment, R-OUT-7, the AC-17 key link)
- `src/domain/construction/visibility.ts`, `visibility.test.ts`
- `src/domain/construction/curves.ts`, `curves.test.ts`
- `src/domain/construction/sampling.ts`, `sampling.test.ts`
- `src/domain/construction/lines.ts`, `lines.test.ts`
- `src/domain/construction/construct.ts`, `construct.test.ts` (R-OUT-1…R-OUT-5, R-OUT-10, R-IN-6, R-ST-5 geometry)
- `src/domain/construction/constructAcceptance.test.ts` (AC-2, AC-3, AC-6, AC-6b, AC-7, AC-8, AC-9, AC-10, AC-18 by ID)
- `src/domain/construction/reference.test.ts` (R-DET-2)
- `test/support/construction/output.ts`: test helpers (`lineById`, `presentLineIds`, `allPoints`, `upOf`).
- `test/support/construction/reference.ts`: the fixture case list, the tolerance comparison, and the update path (`UPDATE_GOLDENS=1`, the same variable LM-023 uses; writes through prettier's API so `format:check` passes; refuses to write when `CI` is set).
- `test/support/construction/reference/<case>.json`: one file per case (input and expected output).
- `docs/cycles/LM-014/verify.md` (tester).

**Translation files: no change.** All 20 `construction.stage.*`, 22 `construction.line.*` and 9 `construction.reject.*` keys are already in `src/i18n/locales/en/construction.json`, and `test/i18n/expectedKeys.ts` already lists them. Neither file, nor anything under `test/i18n/` or `src/i18n/`, is edited. A domain test reads `src/i18n/resources.ts` (test files are outside the purity rule).

**Shared files: none.** No change to `package.json`, `package-lock.json`, `jest.config.js`, `eslint.config.js`, the tsconfigs, `.prettierignore`, `src/domain/math/` or `docs/backlog/README.md`. LM-031 works in `src/platform/storage` and LM-004 in the tokens module; neither touches `src/domain/construction/` or `test/support/construction/`. The one thing to watch: LM-023 (open, `test/support/render/`) adds a test-code isolation lint rule to `eslint.config.js`. If it merges first, rebase and re-run `npm run lint`; the domain tests here import `test/support/` the same way LM-013's already do.

## Risks

1. **The output shape binds LM-015, LM-024…LM-029, LM-045 and LM-072.** The stage object, polyline-as-tuples, merged duplicate points and the angle grid (readings I-1…I-6) are all observable. Mitigation: one catalogue constant and one `finishLine`, so a change is local, but the readings need approval at this gate, not after evaluation is built on them.
2. **Fixture brittleness.** A point near a clip crossing or a rounding half can change the point count across engines or with a tiny code change, so the 0.02 px comparison would fail on structure, not on values. Mitigation: cases avoid every threshold (yaw 5°, 11.54° = asin 0.2, 15°, 25°) and use exact pose values; point counts compared exactly, coordinates with tolerance; failure messages name the case, line and index.
3. **Fixture size.** About 2,500 formatted lines per case (≈ 60 KB), about 0.5 MB for the set; LM-041 will regenerate them in one diff. Accepted: the spec asks for stored fixtures; the alternative (compact one-line JSON under `.prettierignore`) touches a shared file.
4. **Synthetic feature points.** The eye, nose and mouth landmarks in `syntheticLandmarks` are fixed test-only positions, so S9–S10 are checked for geometry and shape, not against real faces. AC-19 on generated faces (LM-035) is the later check.
5. **Bisection covers one crossing per 2° interval.** Two crossings inside one interval would be missed. For the four ball lines within bounds each curve crosses the z = EPS level at most once per side, far apart (tested at the pose corners).
6. **Round trip is self-consistent, not independent** (as in LM-013): input and lines share `projectPoint`. Independent checks: closed-form crossings (brow latitude at yaw 45° clips at θ = 45°), the ball circle radius, AC-9's 0.912 r, and the Appendix C up values.

## CI concurrency and ordering

Not applicable: no workflow changes.

## Interpretive readings (for approval at the plan gate)

Each is a reading of text the spec leaves open. None changes a rule's meaning. Approve, or pick the alternative.

| # | Spec text | Reading | Alternative |
|---|---|---|---|
| I-1 | R-OUT-1 `{ ok, model, stages }`; R-OUT-4 "left out of `lines`" | Each stage is `{ id, titleKey, instructionKey, lines }`; `lines` holds only present lines; all 10 stages are always listed. | A flat `lines` array next to `stages` (stages then hold line IDs only). |
| I-2 | Appendix B "Angles step by 2°. Every arc includes its exact end angles"; R-OUT-8 "fixed angles" | The start, every multiple of 2° strictly inside the range, and the end. Pose-independent and mirror-symmetric (the brow line's middle sample is B, used by AC-7). Identical to the literal reading for 0→360 and 90→0. | Literal stepping from the start angle (−θm, −θm + 2°, …, θm): not symmetric, θ = 0 usually not sampled. |
| I-3 | Appendix B "includes its end point"; eye "upper arc … then lower arc" | Closed curves copy the first point as the last (exact closure); the eye's shared inner corner appears once (33 points); arc ends are the exact landmark points. `closed` is true for `ball.outline`, `side.oval.*`, `ear.*`, `eye.*`. | Compute the 360° sample by trig; keep the inner corner twice (34 points). |
| I-4 | Appendix B "crossing found by bisection … 30 iterations. The crossing point is added" | The added point is the final visible end of the bracket, so every output point passes z > EPS. (Differs from the midpoint by < 2°/2³⁰.) | The final midpoint. |
| I-5 | Appendix B "A segment with fewer than 2 points is dropped" | Before that, a point whose rounded image point equals the previous one is dropped from both `segments` and `segmentsHead`. | Keep duplicates (evaluation must then tolerate zero-length pieces). |
| I-6 | R-OUT-3 `q = rotCCW(roll)((p − c)/r)` | p is the unrounded image point; c, r are the unrounded fitted frame; `rotCCW(θ) = [[cos θ, sin θ], [−sin θ, cos θ]]` in y-down coordinates; rounding `Math.round(v·1e4)/1e4`, −0 → 0. | Compute q from the rounded image point. |
| I-7 | R-OUT-9 "Image coordinates are rounded" | Applies to line points only; `model` (including `frame.c`, `frame.r`) is returned unrounded, as LM-013 returns it. | Also round `frame.c` and `frame.r` to 0.01. |
| I-8 | R-ST-2 "bulges away from the chord, along the head's up or down direction" | Circular arcs, so the bulge is perpendicular to the chord; the head's up direction `(sin roll, −cos roll)` only picks the side (upper arc up, lower arc down). | Use the projected model up axis (includes pitch and yaw); same side for every valid pose. |
| I-9 | AC-8 "where the brow latitude and the nose latitude cross that side's ear line" | The latitude planes y = 0 and y = −t_n meet the ear line at (s·d, 0, 0) and (s·d, −t_n, 0). (The latitude circles themselves never touch the ear line, which lies inside the ball.) | None that is computable; flag to the analyst if rejected. |
| I-10 | AC-2 "drawn as vertical slivers" | Both side ovals present; each one's horizontal extent ≤ 0.02 r and vertical extent (4/3)·r within 1 %. | A looser width bound (for example 0.05 r). |
| I-11 | R-DET-2 "stored reference fixtures"; backlog "compared with 0.02 px" | Fixtures are synthetic-landmark inputs stored with their expected output (generated faces come with LM-035). Tolerances: image points and `frame.c`, `frame.r` 0.02 px; `segmentsHead` 2e-4 (two rounding units); other model numbers 1e-6; angles, IDs, keys, roles, `closed`, polyline and point counts exact. Location `test/support/construction/reference/` (the lead's file boundary; LM-023 keeps its goldens under `test/support/render/` too), not the `test/fixtures/` that `.claude/rules/app-domain.md` mentions. | `test/fixtures/construction/`. |
| I-12 | Backlog "R-ST-5's coincident lines documented in code" | A doc comment on `STAGES`, plus tests that each coincidence holds geometrically. No exported list (evaluation handles them geometrically, R-EV-22). | Export a frozen `DESIGN_COINCIDENCES` list. |
| I-13 | R-MOD-7 near/far at yaw 0; "≤ X" limits | Within EPS of yaw 0 both sides are near, so no far-side rule applies; the cut-offs are inclusive with EPS (15 + 1e-10 still drawn). | — |
| I-14 | R-IN-6 "a translation key" | `messageKey = construction.reject.<REASON>` (the keys capture §6.1 defines). | — |
| I-15 | AC-18 "every point lies within the image extended by r" | Checked on `segments` (image points): x ∈ [−r, W + r], y ∈ [−r, H + r], with the fitted r. | — |
| I-16 | AC-18 "canonical and clamped-extreme proportions" | `arbProportions()` (clamp ends included) plus true proportions beyond the clamps (t_n 0.95, t_c 0.4, w_c 0.9) so the fitted values sit at their clamps; inputs that the fit rejects are skipped with `fc.pre`. | Canonical and in-range only. |

## Test plan

All in the Jest `node` project, synthetic landmarks only (no faces, C-09). "PB" = fast-check property with a fixed seed and `numRuns`; "U" = unit test. Helpers: `syntheticInput`, `defaultFace`, `arbValidPose`, `arbFrame`, `arbProportions` (LM-013) and the new `test/support/construction/output.ts`. Each AC test names its ID in the `describe`.

### Acceptance criteria

| AC | Test | Kind |
|---|---|---|
| **AC-2** | yaw = pitch = roll = 0, both modes, PB over `arbFrame()` × `arbProportions()` plus the default face: `centre.face` (first → last point) and every polyline of `centre.ball` are vertical within 1°; `side.oval.l` and `side.oval.r` both present, each with horizontal extent ≤ 0.02 r and vertical extent (4/3)·r ± 1 % (I-10), `.r` left of c and `.l` right of c. | U + PB (200) |
| **AC-3** | roll = θ, yaw = pitch = 0: the angle of `centre.face` (B → K) from straight down, `atan2(−dx, dy)`, equals θ within 1°, positive (clockwise) for θ > 0. θ ∈ {−20, −10, −1, 0, 1, 10, 20} and PB over [−20, 20]. | U + PB (200) |
| **AC-6** | yaw ∈ [6, 45], pitch ∈ [−20, 20], roll = 0 (PB; plus yaw = 6 and 45 at pitch ±20): B (first point of `centre.face`) has x > c.x; exactly one side oval is present, `side.oval.r`, and every point has x < c.x. Mirror for yaw ∈ [−45, −6]: B left of c, only `side.oval.l`, every point right of c. | U + PB (300) |
| **AC-6b** | pitch = roll = 0: yaw 4.99 → both ovals (and both `side.earLine`, both `browLine.side`); 5.01 → one of each, the near one. Both signs. Boundary: 5 and 5 + 1e-10 → two; 5 + 1e-6 → one (R-DET-3). | U |
| **AC-7** | pitch ∈ (2, 20], yaw = roll = 0 (PB and 2.01, 10, 20): B is above c (y < c.y); `browLine.ball` is one polyline and its middle sample (θ = 0, I-2) lies above the straight chord between its two ends at the same x. Reverse for pitch ∈ [−20, −2). | U + PB (200) |
| **AC-8** | \|pitch\| ≤ 5, any yaw and roll (PB over yaw ∈ [−45, 45], pitch ∈ [−5, 5], roll ∈ [−20, 20], both modes, `arbProportions()`): for each present ear, using `segmentsHead` (roll removed; up = −q.y), the max and min up values lie within 0.05 of the up values of (s·d, 0, 0) and (s·d, −t_n, 0) projected with roll 0 (I-9). Explicit cases at pitch ±5, yaw 0 and ±15. | U + PB (300) |
| **AC-9** | yaw = pitch = roll = 0, both modes: `ear.l` and `ear.r` present; for each, max \|x − c.x\| / r is in [0.85, 1.0] (expected d + (1/3)·sin 30° ≈ 0.912). | U |
| **AC-10** | yaw = 15 → far ear present; 15.01 and 45 → absent (near ear always present). yaw = 25 → far jaw present; 25.01 and 45 → absent. Both signs (far ear is `ear.l` for yaw > 0). Boundary: 15 + 1e-10 and 25 + 1e-10 present, + 1e-6 absent. | U |
| **AC-17** | `stages.test.ts`: every `titleKey`, `instructionKey` and `nameKey` in `STAGES` and every `messageKey` `construct` can return (one per `REJECTION_REASONS` entry) is a key of `enFiles.construction`; the sets are equal in both directions for the `construction.stage.`, `construction.line.` and `construction.reject.` prefixes (no orphan text, no missing text). For each stage title and instruction: ≤ 140 characters and no match for `/\b(ai\|smart\|intelligen\w*)\b/i`. LM-003's `test/i18n/texts.test.ts` (unchanged) keeps the full text rules. | U |
| **AC-18** (construct part) | PB (300 runs) over `arbValidPose()` × `arbFrame()` × proportions (I-16) × mode, accepted inputs only: (a) no NaN or ±Infinity anywhere in the result (deep walk); (b) every `segments` point within [−r, W + r] × [−r, H + r] (I-15); (c) the set of absent lines equals the R-MOD-7 set computed independently in the test from yaw (far side oval / ear line / brow chord if \|yaw\| > 5, far ear if > 15, far jaw if > 25, far = `.l` for yaw > 0 and `.r` for yaw < 0, none within EPS of 0); no other line is absent (the four ball lines always keep a visible part within bounds); (d) the R-OUT-5 anchors `ball.outline`, `centre.ball`, `centre.face` are present; (e) every stage has at least one line. | PB |
| **R-DET-2 fixtures** | `reference.test.ts`: for each stored case, `construct(storedInput, storedOptions)` matches the stored output: same `ok`, reason and `messageKey`; same stage IDs, line IDs, roles, keys, `closed`, polyline count and point count; every `segments` coordinate within 0.02 px; `segmentsHead` within 2e-4; `frame.c`, `frame.r` within 0.02 px; yaw, pitch, roll and `proportionMode` exact; t values, w_c, J and residual within 1e-6 (I-11). Cases (away from every threshold): front 0/0/0 fitted; yaw 30, pitch 10; yaw −45, pitch −20, roll 20; yaw 45, pitch 20, roll −20; pitch 15; yaw −10, roll 12; yaw 20 with clamp-end proportions (t_n 0.85, t_c 0.5, w_c 0.8); ideal mode yaw 3, pitch −3 (two side ovals); one rejection (yaw 50 → `TURNED_TOO_FAR`). A test of the comparison itself: a copy with one point moved 0.03 px fails and names the case, line and index; 0.019 px passes. | U |

### Rules

| Rule | Test | Kind |
|---|---|---|
| R-IN-6, R-OUT-1 | Each of the nine reasons (LM-013's AC-11 mutators) → `{ ok: false, reason, messageKey: 'construction.reject.<reason>' }` with exactly these three keys (no model, no stages, no residual). PB: `construct(x).ok === fitConstruction(x).ok`, same reason, and on success `model` is deep-equal to `fitConstruction(x).model`. Default mode `'fitted'`; `'ideal'` passed through; unknown mode throws. | U + PB |
| R-MOD-7 | `visibility.test.ts`: `ruleVisible` table for every line ID at yaw 0, ±5, ±5.01, ±15, ±15.01, ±25, ±25.01, ±45; `isFarSide` at yaw ±1e-10 is false for both sides. `isFrontFacing` at z = EPS is false, z = EPS + 1e-12 true. Ball-line clipping: at yaw 45 the brow latitude's far end stops at θ = 45° (closed form `cos(θ + yaw) = 0`) within 1e-6°; at pitch 20 (yaw = roll = 0), `centre.ball` starts at θ = 70° (normal z = cos(θ + pitch) = 0) within 1e-6°. Latitude ends satisfy \|x\| ≤ d + 1e-12 (lines stop at the side planes). | U |
| R-ST-1 | S1–S8 lines are projections of model points (each sampled point equals `projectPoint` of its curve point before rounding, spot-checked); S9–S10 use only landmarks: `nose.base` = rounded [L8, L2, L9], `mouth.line` = rounded [L10, L12, L11]. | U |
| R-ST-2 | Eye arcs: 33 points; first = last = outer corner, point 16 = inner corner; every upper-arc point at distance R from its centre (circular), max distance from the chord = 0.2·L (upper) and 0.12·L (lower) within 1e-9 before rounding; upper bulge on the head-up side and lower on the other, at roll 0, ±20. | U |
| R-ST-3 | `STAGES`: 10 stages in order with the 22 line IDs, roles and `closed` of the table above; deep-frozen. For 20 PB poses, the stage ID list is identical and every present line's `{ id, stageId, role, nameKey, closed }` equals its catalogue entry. | U + PB |
| R-ST-4, R-ST-6 | Keys are built as `construction.stage.<id>.title / .instruction` and `construction.line.<lineId>`; `.l` lines are drawn on the subject's left (image right of B at yaw 0), `.r` on the image left. | U |
| R-ST-5 | At yaw = pitch = roll = 0 and at yaw 20, pitch 10, roll 5 (canonical proportions): the ear's front point (θ = 180°) lies on `side.earLine` within 0.02 px; `hairline.ball` and `noseLine.ball` near-side ends lie on the top and bottom of `side.oval` within 0.02 px; `browLine.ball`'s near end equals `browLine.side`'s front end; `centre.ball`'s last point equals `centre.face`'s first (B); `noseLine.face`'s midpoint lies on `centre.face` (N); each `jaw` ends on its `chin.line` end (C±). | U |
| R-OUT-3 | Every line has the seven fields in order; `segments` and `segmentsHead` have the same shape; q matches the formula from the unrounded p (I-6) on a hand case at roll 20; PB: `segmentsHead` at roll θ equals `segmentsHead` at roll 0 for the same yaw, pitch, c and r within 2e-4 (roll removed). | U + PB |
| R-OUT-4 | A forced back-facing curve gives no polyline and the line is absent from its stage; a hidden far line never appears with empty `segments`. | U |
| R-OUT-5 | Covered by AC-18 (d). | PB |
| R-OUT-7 | `ROLE_WEIGHT` is `{ guide: 1, construction: 2 }`, frozen. | U |
| R-OUT-8 | `sampling.test.ts`: angle lists for 0→360 (181), 90→0 (46), −48.19→48.19 (the two ends plus −48, −46, …, 48: 51 values, symmetric), and a range whose end is within EPS of a multiple of 2° (no duplicate); straight lines have 2 points; bisection uses exactly 30 iterations (counter in a test-only probe) and the crossing point is front-facing; closed curves have first = last. | U |
| R-OUT-9 | `roundTo`: 1.005, 2.675, −0.004 → 0 (not −0), −1.235, 1e6 + 0.125; PB: every output coordinate `v` satisfies `Math.round(v·100)/100 === v` (head: 1e4) and `!Object.is(v, -0)`; no two consecutive equal points in `segments` (I-5); every polyline ≥ 2 points. | U + PB |
| R-OUT-10 | For PB results: `JSON.parse(JSON.stringify(r))` `toStrictEqual` r; only plain objects, arrays, strings, numbers, booleans; no image pixels (the result has no field beyond the documented ones). | PB |
| R-DET-1, R-DET-2 | `determinism.test.ts` adds `construct`: two calls on PB inputs (accepted and rejected, both modes) are `toStrictEqual` and have identical `JSON.stringify`. A deep-frozen input is not changed and does not throw. Purity lint passes on the new files (`npm run lint`). | PB + lint |
| R-DET-3 | Every cut-off (5, 15, 25) at limit, limit + 1e-10 and limit + 1e-6 (AC-6b, AC-10, R-MOD-7 table); `isFrontFacing` at EPS. | U |

### Not tested here

Component, Maestro and device tests: no UI in this item. `planSteps` and AC-13…AC-16: LM-015. AC-19 on generated faces: LM-035.
