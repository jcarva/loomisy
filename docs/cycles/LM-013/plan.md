# Plan: LM-013 Construction: input checks and model fit

- Issue: #19 · Branch: `feat/19-construction-model-fit` · Size: L
- Written 2026-12-02 by the architect, against the worktree at `main` 3d28b43 (LM-001 scaffold: `src/domain/math/clamp.ts`, the domain-purity rule in `eslint.config.js`, Jest projects `node` and `app`, `tsconfig.json` + `tsconfig.test.json`). No construction code exists yet.
- **Starts after LM-022 is merged** (it adds `src/domain/math/eps.ts`, which this item imports; see Dependencies).

## Scope

Restated from [LM-013](../../backlog/LM-013-construction-model-fit.md) and [domain-construction.md](../../specs/domain-construction.md):

- Input types (R-IN-1, R-IN-2) and the exported limit constants (R-IN-5, `EPS` from R-DET-3), which LM-016 imports.
- Validity checks 1–9 in table order with reason codes; bounds inclusive; `EPS` comparisons (R-IN-4, R-IN-5, R-DET-3).
- The model: parts and canonical values (R-MOD-1), rotation and weak-perspective projection (R-MOD-2, Appendix A), pose taken as given (R-MOD-3), ball fit pass 1 (R-MOD-4), proportions pass 2 in `'fitted'` and `'ideal'` modes (R-MOD-5), fit quality (R-MOD-6).
- Purity and determinism (R-DET-1…R-DET-3).
- A test-only round-trip helper: project the model with known parameters into synthetic landmarks, reusable by LM-014, LM-016 and LM-072.
- Acceptance: AC-1, AC-4, AC-5, AC-11, AC-12; two runs deep-equal; domain-purity lint passes.

**Not done here** (one line each):
- `construct`, `messageKey` (R-IN-6), visibility (R-MOD-7), stages, lines, sampling, rounding and the output shape (R-OUT-*): LM-014. LM-013 exposes `fitConstruction`, which LM-014's `construct` wraps.
- `planSteps`: LM-015. The landmark adapter, `PITCH_OFFSET`, sign conversion from a library (R-IN-3 adapter side): LM-035.
- Tuning any constant (OQ-9): LM-041. Values here are the spec's proposals, unchanged.
- Stored reference fixtures with the 0.02 px tolerance (R-DET-2) and generated-face fixtures (AC-19): LM-014 / LM-035. LM-013 tests use synthetic landmarks only.
- A lint rule that stops app code importing from `test/`: not added (see Risks); review covers it.

## Approach

### Module layout: `src/domain/construction/`

| File | Holds | Spec |
|---|---|---|
| `types.ts` | `Point = { x, y }`, `LandmarkId` (`'L1'`…`'L18'`), `LANDMARK_IDS` (frozen, in ID order), `HeadPose` (degrees), `ConstructionInput`, `ProportionMode`, `Frame`, `JawAngle`, `LoomisModel`, `RejectionReason`, `REJECTION_REASONS` (frozen, table order), `FitResult` | R-IN-1, R-IN-2, R-IN-4, R-OUT-2 |
| `limits.ts` | `EPS` (re-exported from `../math/eps`, not defined here; see Dependencies), `YAW_MAX`, `PITCH_MAX`, `ROLL_MAX`, `MIN_FACE_FRACTION`, `MIN_FACE_PX`, `WIDTH_FAR_MAX`, `FIT_MAX_RESIDUAL`, `FIT_MAX_AXIS_DEG`; the comparison helpers `isAbove(v, limit)` (`v > limit + EPS`) and `isBelow(v, limit)` (`v < limit − EPS`) | R-IN-5, R-MOD-4, R-MOD-6, R-DET-3 |
| `model.ts` | Canonical model constants (`SIDE_PLANE_D` = √5/3, `SIDE_OVAL_RADIUS` = 2/3, `T_H`, `T_N`, `T_C`, `W_C`, `JAW_Z`, `PHI_EAR_DEG`, `NOSE_HALF`), clamp ranges, anchor weights, and model-point builders (`browPoint`, `nosePoint(tN)`, `chinPoint(tN, tC)`, `chinCorner(side, …)`, `jawAngle(side, jaw)`, `sideFrontAtBrow(side)` = T, `hairlineOnCentre()`), `Side = 'right' \| 'left'` with `sideSign` (right = −1, left = +1, model X points to the subject's left) | R-MOD-1 |
| `rotation.ts` | `Mat3` (frozen 9-tuple, row-major), `rotationMatrix(pose)` = `Rz(−roll) · Rx(−pitch) · Ry(yaw)` exactly as Appendix A, `rotate(m, v)`, `degToRad` | R-MOD-2, Appendix A |
| `projection.ts` | `projectPoint(frame, rot, v)` → `(c.x + r·w.x, c.y − r·w.y)`; `imageStep(frame, rot, dir)` (image vector of a unit model direction); `backProjectToFacePlane(frame, rot, p)` (z = 1) and `backProjectToSidePlane(frame, rot, p, side)` (x = ±d), each a 2×2 Cramer solve | R-MOD-2, Appendix B "Back-projection" |
| `validate.ts` | `assertInputShape(input)` (throws on programming errors, below); `checkInput(input)` → first failing reason of checks 1–8, or `null` | R-IN-4 checks 1–8, R-IN-5 |
| `fitBall.ts` | `nearSide(yaw)`, `ballAnchors(input)` (landmark, model point, weight, in a fixed order), `solveBall(anchors, rot)` → `{ c, r }` or `null` | R-MOD-4 |
| `fitProportions.ts` | `fitProportions(input, frame, rot, mode)` → `{ tH, tN, tC, wC, jaw }`, steps 1–4 in spec order with clamps | R-MOD-5 |
| `fitQuality.ts` | `fitResidual(model, input)`, `axisDeviationDeg(model, input)`, `fitFails(quality)` (check 9) | R-MOD-6 |
| `fit.ts` | `fitModel(input, mode)` (unchecked: returns `{ model, quality }` or `null` for a degenerate solve; exported for tests and LM-041 tuning), `fitConstruction(input, options?)` (checks 1–9, the public entry) | R-IN-4, R-MOD-3…6 |
| `index.ts` | The public surface (below). Nothing else imports deep paths except tests. | — |

Each source file has a colocated `*.test.ts`. All files obey the purity rule (relative imports inside `src/domain/` only; `clamp` from `../math/clamp`).

### Public API (`src/domain/construction/index.ts`)

```ts
export { EPS, YAW_MAX, PITCH_MAX, ROLL_MAX, MIN_FACE_FRACTION, MIN_FACE_PX,
         WIDTH_FAR_MAX, FIT_MAX_RESIDUAL, FIT_MAX_AXIS_DEG } from './limits';
export type { Point, LandmarkId, HeadPose, ConstructionInput, ProportionMode,
              Frame, JawAngle, LoomisModel, RejectionReason, FitResult } from './types';
export { LANDMARK_IDS, REJECTION_REASONS } from './types';
export { fitConstruction } from './fit';

fitConstruction(input: ConstructionInput, options?: { proportionMode?: ProportionMode }): FitResult
type FitResult = { ok: false; reason: RejectionReason } | { ok: true; model: LoomisModel };
```

LM-016 imports `YAW_MAX`, `PITCH_MAX`, `ROLL_MAX`, `EPS` from `../construction` (complexity R-CX-2). Model geometry helpers (`rotationMatrix`, `projectPoint`, model-point builders) are imported by LM-014 from their files, not the barrel, to keep the public surface small.

### Types

```ts
interface ConstructionInput {
  image: { width: number; height: number };            // pixels, upright, non-mirrored
  faceCount: number;                                   // integer ≥ 0
  faceSizes: readonly number[];                        // glabella-to-chin px, largest first, length = faceCount
  confidence?: { value: number; threshold: number };   // optional; threshold is the adapter's setting
  pose?: HeadPose;                                     // { yaw, pitch, roll } degrees, R-IN-3 signs; absent when faceCount = 0
  landmarks: Readonly<Partial<Record<LandmarkId, Point>>>;
}

interface LoomisModel {          // R-OUT-2; spec name in brackets
  frame: { c: Point; r: number; roll: number };
  yaw: number; pitch: number;
  tH: number; tN: number; tC: number; wC: number;      // [t_h, t_n, t_c, w_c]
  jaw: { y: number; z: number };                       // [J], near side; far side is the mirror (x → −x)
  residual: number;
  proportionMode: ProportionMode;
}
```

- **Field names:** camelCase (`tN` for t_n, `jaw` for J). `yaw`, `pitch` and `frame.roll` match the names complexity reads (R-CX-2). Property order is fixed by one object literal in `fit.ts`, so deep-equal and `JSON.stringify` are stable.
- **Confidence shape (interpretation):** R-IN-1 says `confidence` is optional and the threshold is the adapter's setting, not this module's. The adapter therefore passes both; check 3 fails when `isBelow(value, threshold)`. Rejected: a module constant (contradicts R-IN-5) and an adapter-side boolean (hides the value from tests).
- **Missing data → `FACE_UNCLEAR` (check 3):** a required landmark absent or with a non-finite coordinate; `pose` absent or with a non-finite angle when `faceCount` ≥ 1; confidence below threshold. Deriving landmarks is the adapter's job (R-IN-2), so "cannot be derived" means "absent" here. Without the non-finite rule a NaN yaw would slip past check 6 (NaN comparisons are false).
- **Programming errors throw** (as R-STEP-4 does for N): image width or height not finite and > 0; `faceCount` not a non-negative integer; `faceSizes.length !== faceCount`; a face size not finite and > 0; `faceSizes` not sorted largest first; `confidence` fields not finite; unknown `proportionMode`. These are adapter contract breaches, not photo problems, so they are not reason codes.

### Validity checks (R-IN-4, R-IN-5, R-DET-3)

Run in table order; the first failure returns. Comparisons only through `isAbove` / `isBelow`:

| # | Fails when | Notes |
|---|---|---|
| 1 | `faceCount === 0` | `NO_FACE` |
| 2 | `faceCount > 1` and `!isBelow(faceSizes[1], 0.5 · faceSizes[0])` | Exactly half rejects (OQ-6: others must be *less than* half). Only `faceSizes[1]` matters, since the list is sorted. `MULTIPLE_FACES` |
| 3 | missing / non-finite landmark or pose, or low confidence | `FACE_UNCLEAR` |
| 4 | any of L1–L18 with `isBelow(x, 0)`, `isAbove(x, width)`, `isBelow(y, 0)` or `isAbove(y, height)` | Edges inclusive. `FACE_CUT_OFF` |
| 5 | `d = |L3 − L1|`; `isBelow(d, MIN_FACE_FRACTION · min(w, h))` or `isBelow(d, MIN_FACE_PX)` | `FACE_TOO_SMALL` |
| 6–8 | `isAbove(|yaw|, YAW_MAX)`, then pitch, then roll | `TURNED_TOO_FAR`, `TILTED_TOO_FAR`, `ROLLED_TOO_FAR` |
| 9 | after the fit: degenerate solve, `isAbove(residual, FIT_MAX_RESIDUAL)` or `isAbove(axisDeg, FIT_MAX_AXIS_DEG)` | `FIT_FAILED` |

The fit runs only when checks 1–8 pass, so it can rely on finite, in-bounds data.

### Rotation and projection (R-MOD-2, Appendix A)

`rotationMatrix` multiplies the three Appendix A matrices in the stated order (written out, not composed by a generic routine, so the code reads like the appendix). Angles are degrees in, radians inside. Image point of model point v: `p = c + r · S · (Rot·v).xy` with `S = diag(1, −1)`.

Back-projection: for the face plane, solve the 2×2 block of `Rot` (rows x, y; columns x, y) for (x, y) with z = 1; its determinant equals `Rot[2][2]` ≥ cos 45° · cos 20° ≈ 0.66 within bounds. For a side plane (x = ±d), the block uses columns y, z; its determinant has magnitude `|Rot[2][0]|`, which is ≥ 0.2 · cos 20° whenever |sin yaw| > 0.2 (the only time it is used). Both are closed form (Cramer).

### Ball fit, pass 1 (R-MOD-4): closed form

Anchors, in this fixed order: L1→B (w 1), L2→N(t_n = 2/3) (w 1), L3→K(2/3, 2/3) (w 0.5), near outline landmark → T_near (w 1), far outline landmark → T_far (w 1 if `!isAbove(|yaw|, WIDTH_FAR_MAX)`, else 0).

- **Near side:** `nearSide(yaw)` = `'left'` if `yaw < 0` and not within EPS of 0 (`isBelow(yaw, 0)`), else `'right'`. Right is L17 ↔ T = (−d, 0, 2/3); left is L18 ↔ (+d, 0, 2/3). At yaw = 0 both sides weigh 1 anyway; the pick only labels which one is "near" for pass 2.
- **Solve:** each anchor gives `Lx = cx + r·qx`, `Ly = cy + r·qy` with `q = S·(Rot·v).xy`. Eliminating c with weighted means (`q̄`, `L̄`) gives `r = Σw (L − L̄)·(q − q̄) / Σw |q − q̄|²`, `c = L̄ − r·q̄`. This is the exact weighted least-squares solution of the 3-unknown system, with no matrix inverse. A zero-weight anchor is skipped (not multiplied by 0) so it cannot inject NaN.
- **Degenerate:** denominator ≤ EPS, or r not finite or `r ≤ EPS` (for example an upside-down face) → `fitModel` returns `null` → `FIT_FAILED`.

Rejected: a generic 3×3 normal-equation solve (more code, same answer; kept only as the test oracle) and any iterative solver (no need; all of LM-013 is closed form).

### Proportions, pass 2 (R-MOD-5)

c and r stay fixed from pass 1. `g = imageStep(frame, rot, (0, 1, 0))` is the image vector of one model unit "up"; |g|² ≥ r²·cos² 20° > 0 in bounds.

1. **t_n** (fitted mode): `t = (p(B) − L2)·g / |g|²`, clamp [0.5, 0.85].
2. **t_c** (fitted mode): with t_n fixed (after its clamp), `t = (p(N) − L3)·g / |g|²`, clamp [0.5, 0.85].
   *Ideal mode:* skip 1–2, t_n = t_c = 2/3.
3. **w_c:** back-project L15 (right) and L16 (left) onto the face plane, keep x. If `!isAbove(|yaw|, 15)`: `|x_right| + |x_left|`; else `2·|x_near|`. Clamp [0.3, 0.8].
4. **J (near side):** `s = |sin yaw|`. If `!isAbove(s, 0.2)`: z_J = −1/6. Else back-project the near jaw landmark (L13 right / L14 left) onto its side plane to get z_bp and set `z_J = −1/6 + min(1, (s − 0.2)/0.3)·(z_bp + 1/6)`. Clamp [−1/3, 0]. Then `y_J = (L_jaw − p((±d, 0, z_J)))·g / |g|²`, clamp [y_K, −t_n] with y_K = −(t_n + t_c). The far side is the mirror; the model stores one `{ y, z }`.
5. **t_h** = 2/3 always.

All four are closed-form 1-D projections; no search.

### Fit quality (R-MOD-6)

- `residual = sqrt(Σ wᵢ·|eᵢ|² / Σ wᵢ) / r` over the pass-1 anchors with the **final** model (N and K use the fitted t_n, t_c; zero-weight anchors excluded from both sums).
- Axis: angle between `L3 − L1` and `p(K) − p(B)`, as `|atan2(cross, dot)|` in degrees (robust near 0°, no `acos` clamping).
- `fitFails` uses `isAbove` on both. The residual is stored in every successful model. The `FIT_FAILED` result carries only the reason (R-OUT-1's rejection shape); LM-041 reads the numbers through `fitModel`.

### Determinism (R-DET-1…R-DET-3)

- No randomness, clock, I/O or module-level mutable state; constant tables are `Object.freeze`d. The purity lint enforces the forbidden globals and imports.
- **No iterative method in LM-013**: every solve is closed form, so there is no iteration count to fix. (LM-014's clipping bisection has its 30 iterations.)
- Sums run over anchors in one fixed array order; no `Array.sort` on floats; no `Object.keys` order dependence.
- The input is never mutated (tested with a deep-frozen input).
- Tie rules used: yaw within EPS of 0 → near side right; equality at every bound → accepted (inclusive), except MULTIPLE_FACES where "at least half" includes equality by the spec.

### Round-trip helper: `test/support/construction/`

**Decision: `test/support/construction/synthetic.ts`** (plus `arbitraries.ts` for fast-check generators), outside `src/`.

- Why: it is test data, like `test/fixtures/` (app-domain rules) and LM-023's renderer ("outside the app's source"). `tsconfig.json` excludes `test/`; `tsconfig.test.json` type-checks it; the Jest `node` project only runs `test/**/*.test.ts`, so support files are not mistaken for tests. Nothing in `app/` or `src/` imports it, so Metro never reaches it.
- Rejected `src/domain/construction/testing.ts`: it would sit in the public domain tree, where any app import would pull it into the bundle, and it would need the bundle check to prove its absence.
- It **imports the module's own geometry** (`rotationMatrix`, `projectPoint`, model-point builders), so synthetic landmarks and the fit can never use two different conventions. The independent check on those conventions is the Appendix A table test in `rotation.test.ts`.
- Domain tests import it relatively (`../../../test/support/construction/synthetic`); the purity lint ignores `*.test.ts`.

API:

```ts
interface SyntheticFace {
  pose: HeadPose;
  c: Point; r: number;
  image?: { width: number; height: number };          // default 1080 × 1440
  proportions?: Partial<{ tN: number; tC: number; wC: number; jaw: { y: number; z: number } }>; // default canonical
}
syntheticLandmarks(face): Record<LandmarkId, Point>   // all 18
syntheticInput(face, overrides?): ConstructionInput   // faceCount 1, faceSizes [|L3 − L1|], no confidence
defaultFace(pose): SyntheticFace                      // c = image centre, r = 300: passes checks 1–8 for every pose in bounds
```

- Model anchors are exact projections: L1 = p(B), L2 = p(N), L3 = p(K), L13/L14 = p(J∓), L15/L16 = p(C∓), L17/L18 = p(T∓).
- Feature points that are not model points (eye corners L4–L7, nose wings L8/L9, mouth L10–L12) use fixed **test-only** face-plane positions documented in the file (for example eyes at y = −0.1, nose wings at y = −t_n, mouth centre one third of t_c below N). LM-013 only checks their presence and bounds; LM-014 draws them.
- `arbitraries.ts`: `arbValidPose()` (yaw ∈ [−45, 45], pitch ∈ [−20, 20], roll ∈ [−20, 20], plus the exact bounds as explicit constants), `arbProportions()` (each value across its clamp range), `arbFrame(image)` (c and r that keep every landmark inside the image and the face above both size minimums).

### Dependencies

**Item dependency: LM-022 must be merged first.** LM-022 creates `src/domain/math/eps.ts` with `EPS = 1e-9` and `roundHalfUp(x) = Math.floor(x + 0.5 + EPS)` (complexity R-CX-9). Implementation of LM-013 starts only after LM-022 is on `main`; the worktree is rebased onto that `main` first. LM-013:
- imports `EPS` from `../math/eps` and re-exports it from `limits.ts` (`export { EPS } from '../math/eps';`), so complexity can still import `EPS` from the construction module as R-CX-2 expects, and there is one `EPS` in the domain;
- defines no `EPS` and no `roundHalfUp` of its own (LM-013 does no rounding; R-OUT-9 rounding is LM-014's);
- creates and changes no file under `src/domain/math/`.

A test in `limits.test.ts` asserts `EPS` from construction is `Object.is` the one from `../math/eps` and equals 1e-9.

| Package | Version | Licence | Use | New Architecture / dev build |
|---|---|---|---|---|
| `fast-check` | `^4.11.0` (`latest`, published 2026-11-21; `next` is 5.0.0-beta, not used) | MIT | dev dependency, tests only | Not applicable: pure JS, never bundled, no native code, no development build needed |
| `pure-rand` (its only dependency) | `^8.0.0` (8.4.2) | MIT | transitive | Same |

Checked 2026-12-02 with `npm view fast-check` and `npm view pure-rand@8`; types are bundled (`lib/fast-check.d.ts`). Install: `npm install --save-dev fast-check@^4.11.0` (not an Expo package, so `npx expo install` adds nothing). The implementer confirms `npm ls fast-check` and `npx expo install --check` stay clean.

**Is it needed?** Plain seeded loops would cover LM-013's small input box (three angles, c, r). It is still worth adding now: `app-domain.md` already names fast-check for invariants, LM-014 (AC-18) and LM-016 (AC-CX-6, AC-CX-7) need property tests, and shrinking gives the smallest failing pose instead of "seed 4711 failed". **Runs are reproducible:** every `fc.assert` passes an explicit `seed` and `numRuns` (constants at the top of each test file), so CI never varies; a failure reports the seed and path.

### Native changes

None. No permission, config plugin or build-profile change.

### Verification on this machine

Pure TypeScript: everything runs in the Jest `node` project on WSL2. `npm run verify` (typecheck both configs, lint incl. purity, format, tests, expo-doctor, bundle export) is the gate. No device, no iOS cloud build needed; the bundle export shows the app still builds and does not import the new code yet.

## Files

Add:
- `src/domain/construction/{types,limits,model,rotation,projection,validate,fitBall,fitProportions,fitQuality,fit,index}.ts`
- `src/domain/construction/{limits,model,rotation,projection,validate,fitBall,fitProportions,fitQuality,fit,determinism}.test.ts` (an `acceptance.test.ts` holds AC-1, AC-4, AC-5, AC-11, AC-12 by ID)
- `test/support/construction/{synthetic,arbitraries}.ts` and `test/support/construction/synthetic.test.ts`

Use, do not change: `src/domain/math/eps.ts` (from LM-022, must be on `main` before implementation starts) and `src/domain/math/clamp.ts`. No file under `src/domain/math/` is added or edited.

Change:
- `package.json`, `package-lock.json`: `fast-check` dev dependency.
- `docs/cycles/LM-013/verify.md` (tester), `docs/backlog/LM-013-construction-model-fit.md` status (already set).

No change to `eslint.config.js`, `jest.config.js` or the tsconfigs is expected: the purity rule already covers `src/domain/**`, the `node` project already matches both test locations, and `tsconfig.test.json` already includes `test/**/*.ts`. If one turns out to be needed, it comes back to the architect.

## Data and API changes

New domain types and `fitConstruction` (above). No storage, no UI, no translation keys (the `messageKey` mapping is LM-014). No data leaves the phone; the module has no I/O (C-07).

## Risks

1. **Landmark IDs L1–L18 may change** (R-IN-2). They are fixed by the spec, but the landmark ADR (LM-012) has not yet confirmed the library can give or derive them. The ball fit depends on L17/L18 (outline at brow height) and the jaw on L13/L14; those are the most likely gaps. **Mitigation:** landmark knowledge lives in two places only, `LANDMARK_IDS` (types.ts) and the anchor table (fitBall.ts), with L13–L16 used once each in `fitProportions.ts`; the synthetic helper is the single source for tests. A gap found in LM-012 needs a spec change first, then a small follow-up item, not a rewrite.
2. **Spec interpretations** made here (none changes a rule's meaning; the reviewer should confirm): the confidence shape `{ value, threshold }`; non-finite pose or landmark → `FACE_UNCLEAR`; contract breaches throw; "at least half" includes exactly half; image bounds are [0, width] × [0, height] inclusive; `FIT_FAILED` carries no residual.
3. **Round trip proves self-consistency, not truth.** Fit and helper share the projection code, so a sign error in `rotationMatrix` would pass AC-1. The Appendix A table test (exact mapped vectors for yaw, pitch, roll > 0) and the R-IN-3 image-direction tests are the independent guard.
4. **Fitted z_J is not an exact round trip** below |sin yaw| = 0.5: the spec blends toward −1/6. Tests assert the blend formula, not recovery; AC-1 uses canonical proportions, where it is exact.
5. **Engine last-bit differences** (R-DET-2): tests compare runs on one engine exactly; cross-run numeric assertions use tolerances (1e-9 for round trips, the AC tolerances otherwise).
6. **LM-022 ordering:** if LM-022 is not merged, or its `eps.ts` API differs (name, path, value), implementation stops and comes back to the architect; LM-013 must not add a stand-in `EPS`.
7. **Helper import from app code** would put it in the bundle. Low risk (no `@/` path reaches `test/`); review checks it. A lint rule for it belongs with LM-002 if wanted.

## CI concurrency and ordering

Not applicable: no workflow changes.

## Test plan

All in the Jest `node` project; synthetic landmarks only (no faces, C-09). "PB" = fast-check property test with a fixed seed; "U" = unit test.

### Acceptance criteria

| AC | Test | Kind |
|---|---|---|
| **AC-1** | `acceptance.test.ts`: for `arbValidPose()` × `arbFrame()` with canonical proportions, both modes, `fitConstruction(syntheticInput(face))` is `ok`, `|c − c₀| ≤ 0.01·r₀`, `|r − r₀| ≤ 0.01·r₀`, `residual < 0.01`. Plus explicit cases: the 27 corners yaw ∈ {−45, 0, 45} × pitch ∈ {−20, 0, 20} × roll ∈ {−20, 0, 20}, and yaw = ±15, ±15.000001 (the far-anchor switch). | PB (500 runs) + U |
| **AC-4** | For any accepted input (PB over poses, frames and `arbProportions()`, both modes, plus a small seeded landmark jitter; inputs that are rejected are skipped with `fc.pre`): with roll removed, the up values of H = (0, t_h, √(1−t_h²)), B, N and K (`(Rx(−pitch)·Ry(yaw)·v).y`) satisfy H − B > EPS, B − N > EPS, N − K > EPS. Explicit corner cases at pitch ±20, yaw ±45 with t_n, t_c at both clamp ends. | PB + U |
| **AC-5** | Ideal mode, yaw = roll = 0, pitch ∈ {−2, −1, 0, 1, 2} and PB over [−2, 2], with landmarks whose own thirds are far from equal (t_n = 0.5, t_c = 0.85): gaps H−B, B−N, N−K along up give `max/min − 1 ≤ 0.03`. Also checks the Appendix C value at ±2° (about 1.35 %). | U + PB |
| **AC-11** | One mutator per check, each making exactly that check fail on a valid synthetic input: (1) `faceCount 0`, no pose; (2) `faceCount 2`, sizes `[s, s/2]`; (3a) delete L12, (3b) L5 = NaN, (3c) confidence below threshold, (3d) pose absent, (3e) yaw = NaN; (4) L4.x = −1; (5) image enlarged so 0.2 × shorter side > |L3 − L1|; (6) yaw 46; (7) pitch −21; (8) roll 21; (9) L1 moved 0.6 r sideways. Each alone gives its reason. **Every subset** of the mutators 1–9 (one variant each; 1 and 2 are exclusive, so subsets holding both are skipped) gives the reason of its lowest-numbered member. The table order equals `REJECTION_REASONS`. | U (exhaustive, ~380 subsets) |
| **AC-12** | All 8 sign combinations of yaw = ±45, pitch = ±20, roll = ±20 at exactly the limit, and each angle alone at ± its limit: result is `ok` (synthetic landmarks, so the fit passes too). Also limit + 1e-10 accepted (EPS; LM-016's AC-CX-4 relies on it) and limit + 1e-6 rejected with the matching reason. | U |

### Rules (R-IN, R-MOD, R-DET)

| Rule | Test | Kind |
|---|---|---|
| R-IN-1 | `assertInputShape` throws for each contract breach listed under Types (one case each) and accepts a valid input; `faceCount 0` with empty sizes and no pose is valid shape. | U |
| R-IN-2 | `LANDMARK_IDS` is exactly L1…L18 in order; deleting each one in turn gives `FACE_UNCLEAR` (18 cases); `syntheticLandmarks` returns all 18. | U |
| R-IN-3 | Sign conventions as image directions: yaw > 0 moves p(B) right of c; pitch > 0 moves p(B) above c; roll > 0 turns the image vector p(K) − p(B) clockwise from straight down. | U |
| R-IN-4 | Covered by AC-11; plus: one clear main face (`[s, 0.49 s]`) is accepted; L1–L3 distance uses the used face's landmarks, not `faceSizes[0]`. | U |
| R-IN-5 | Boundary table, for each bound: exactly at it → accepted; within EPS beyond (±1e-10) → accepted; 1e-6 beyond → rejected. Covers MIN_FACE_PX (distance 150), MIN_FACE_FRACTION (0.2 × shorter side), image edges (x = 0, x = width, y = 0, y = height), confidence (value = threshold), MULTIPLE_FACES (exactly half rejects, half − 1e-6 accepts), and the constants' values against the spec table. | U |
| R-MOD-1 | Constants equal the spec (d = √5/3, oval radius 2/3, t values 2/3, w_c 0.5, z_J −1/6, φ_ear 30°, NOSE_HALF 1/3); T, (±d, ±2/3, 0) lie on the unit sphere within 1e-12 (latitudes touch the oval with canonical t); `jawAngle` y = −(t_n + t_c/2). | U |
| R-MOD-2 | `rotationMatrix`: each row of Appendix A's table (nose direction and subject's-left axis for yaw, pitch, roll = θ > 0) within 1e-12; product order checked against the three separate matrices multiplied in the test; orthonormal (`RᵀR = I`, det 1) for PB poses. `projectPoint` matches the formula on hand values. Back-projection inverts projection on both planes (PB). | U + PB |
| R-MOD-3 | `model.yaw`, `model.pitch`, `model.frame.roll` are `Object.is` the input angles, including with jittered landmarks. | U + PB |
| R-MOD-4 | (a) `solveBall` equals a generic 3×3 weighted normal-equation solve (test oracle) within 1e-9 on PB anchor sets; (b) weights: moving L3 by δ moves the fit half as strongly as L2 by δ (compared to the oracle with weights 1 and 0.5); (c) near side: yaw = 20, moving L18 (far, weight 0) leaves c, r `Object.is` unchanged, moving L17 changes them; mirror for yaw = −20; (d) far weight switches at `WIDTH_FAR_MAX`: yaw 15 and 15 + 1e-10 use it, 15 + 1e-6 does not; (e) yaw = 0 and yaw = ±1e-10 pick right; (f) degenerate cases (all anchors on one point; an upside-down face giving r ≤ 0) → `FIT_FAILED`. | U + PB |
| R-MOD-5 | Fitted mode: (1) t_n round trip for t_n ∈ [0.5, 0.85]; (2) t_c with t_n fixed, including the order case t_n_true = 0.95 → t_n 0.85 and t_c absorbing the rest before its own clamp; (3) clamps at both ends for t_n, t_c, w_c, z_J and y_J (y_J clamped to [y_K, −t_n]); (4) the 1-D solutions are minima (cost at t ± 1e-4 is not lower) on jittered input; (5) w_c: asymmetric chin landmarks give the sum at |yaw| ≤ 15 and 2·|x_near| at 15 + 1e-6, near side by yaw sign; (6) J: s ≤ 0.2 (yaw = asin(0.2) in degrees, and below) keeps z_J = −1/6; 0.2 < s < 0.5 gives the blend formula; s ≥ 0.5 recovers z_bp; far jaw is the mirror. Ideal mode: t_n = t_c = 2/3 for any landmarks; w_c and J still fitted (same values as fitted mode when the true thirds are canonical); `t_h` = 2/3 in both modes; default mode is `'fitted'`; an unknown mode throws. | U + PB |
| R-MOD-6 | Residual formula against a hand-computed 5-anchor case; zero-weight anchors excluded; residual uses the final t_n, t_c (a case where pass 1 and final differ). `fitFails` at exactly 0.15 / 10° → passes, + 1e-10 → passes, + 1e-6 → fails. Integration: a chin moved sideways so the axis is > 10° while residual ≤ 0.15 → `FIT_FAILED` (checked through `fitModel`'s quality). Every `ok` model has a finite residual ≥ 0. | U |
| R-DET-1 | Purity lint passes on `src/domain/construction/**` (`npm run lint`, part of verify). A deep-frozen input does not throw and is unchanged after the call. | lint + U |
| R-DET-2 | `determinism.test.ts`: for PB inputs (accepted and rejected) and both modes, two calls give `toStrictEqual` results and identical `JSON.stringify` strings. | PB |
| R-DET-3 | Every threshold boundary above (R-IN-5, AC-12, R-MOD-4 d/e, R-MOD-5 w_c/J switches, R-MOD-6) is tested at limit, limit ± 1e-10 and limit ± 1e-6. No iteration exists in LM-013 (stated in a code comment in `fit.ts`). | U |

### Appendix A and C

- Appendix A: the three matrices and the six table entries (above, R-MOD-2).
- Appendix C: up values of B, N, K, H at yaw = roll = 0 match the table's closed forms for pitch in [−20, 20] (PB, 1e-12); gaps B−N = t_n cos p, N−K = t_c cos p, H−B = (2/3) cos p − (1 − √5/3) sin p; H − B ≥ 0.54 at |p| ≤ 20°.

### Helper

`test/support/construction/synthetic.test.ts`: `defaultFace(pose)` passes checks 1–8 for every PB pose; landmark anchors equal `projectPoint` of their model points; feature points lie inside the image; the output is plain JSON data.

### Not tested here

Component, Maestro and device tests: no UI in this item. Fixture comparisons (R-DET-2's 0.02 px) and AC-19: LM-014 / LM-035.

## Lead summary

- Plan: a pure `src/domain/construction/` module (types, limits, model, rotation, projection, validate, fitBall, fitProportions, fitQuality, fit, index) with one public entry `fitConstruction(input, { proportionMode })` that LM-014's `construct` will wrap; limits and `EPS` exported for LM-016.
- Every solve is closed form (weighted LSQ by centring for c, r; 1-D projections for t_n, t_c, y_J; 2×2 Cramer back-projections), so there is no iteration and no randomness to control.
- Checks 1–9 in table order through two EPS helpers (`isAbove`, `isBelow`); contract breaches throw; missing or non-finite data is `FACE_UNCLEAR`.
- The round-trip helper lives in `test/support/construction/` (out of the bundle, reusable by LM-014, LM-016 and LM-072) and reuses the module's projection; the Appendix A table test checks those conventions independently.
- New dev dependency fast-check 4.11.0 (MIT, dep pure-rand 8, MIT), with fixed seeds; every AC and rule has a named test, AC-11 exhaustively over subsets.
