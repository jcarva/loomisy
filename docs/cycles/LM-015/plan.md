# Plan: LM-015 Construction: step plan

- Issue: #44 · Branch: `feat/44-construction-step-plan` · Size: S
- Written 2026-12-03 by the architect, against the worktree at `main` 4f41297: LM-013's fit and LM-014's `construct`, `STAGES` catalogue and output types are merged in `src/domain/construction/`.
- Spec: [domain-construction.md](../../specs/domain-construction.md) §7 (R-STEP-1…R-STEP-4), R-OUT-4, R-OUT-6, R-OUT-10, R-DET-1; AC-13…AC-16, AC-18 (step part).

## Scope

Restated from [LM-015](../../backlog/LM-015-construction-step-plan.md):

- `planSteps(stages, N)`: split the ten stages into N contiguous steps by the fixed nested table of R-STEP-1.
- Each step is `{ index, stageIds, titleKeys, instructionKeys, newLineIds, targetLineIds }` (R-OUT-6, R-STEP-3).
- New lines are the present lines of the step's own stages; the target is cumulative over steps 1..k (R-STEP-2).
- An N outside 3–10 throws (R-STEP-4).
- Acceptance: AC-13, AC-14, AC-15, AC-16, AC-18's step part.

**Not done here:**
- The UI's step text and its layout (LM-051). `planSteps` only returns translation keys.
- Choosing N, its default and the selector (later UI and capture items). No `DEFAULT_STEP_COUNT` is exported: the spec table marks 6 as default, but no domain code needs it yet.
- Storing the plan in the drawing record (capture items, R-CP-9, R-CP-10).
- No change to `construct`, the fit, the catalogue or the stored reference fixtures.

## Approach

### Function

```ts
// src/domain/construction/steps.ts
export const STEP_COUNT_MIN = 3;
export const STEP_COUNT_MAX = 10;
export function planSteps(stages: readonly ConstructionStage[], n: number): ConstructionStep[];
```

1. **Guard N** (R-STEP-4): unless `Number.isInteger(n)` and 3 ≤ n ≤ 10, throw `RangeError('planSteps: N must be an integer from 3 to 10')`, the same style as `validate.ts`.
2. **Guard stages** (reading I-3): unless `stages.length === STAGES.length` and `stages[i].id === STAGES[i].id` for every i, throw `RangeError('planSteps: stages must be the ten construction stages in order')`.
3. **Table** (R-STEP-1): one frozen constant `STEP_TABLE`, keyed by N, each row a list of groups of 1-based stage numbers, copied exactly from the spec table. Stage numbers rather than group sizes, so the code reads like the spec.
4. **Build** (R-STEP-2, R-STEP-3): walk the row in order with a running `target: LineId[]`. For group g (index k = g + 1):
   - `stageIds`, `titleKeys`, `instructionKeys`: from the input stages of that group, in stage order;
   - `newLineIds`: `stage.lines.map((l) => l.id)` over the group's stages, in stage then line order (lines in `stages` are already only the present ones, R-OUT-4);
   - `targetLineIds`: `[...target, ...newLineIds]`, a fresh array per step; then `target` becomes it.

No visibility check, no geometry, no iteration beyond the table: the function is a pure, deterministic regrouping (R-DET-1). It never mutates its input, and its output is plain JSON data (R-OUT-10) with a fixed property order (one object literal), so `toStrictEqual` and `JSON.stringify` are stable.

### Type (added to `types.ts`)

```ts
export interface ConstructionStep {
  /** k, 1-based (domain-evaluation R-EV-53 `stepIndex`). */
  readonly index: number;
  readonly stageIds: readonly StageId[];
  /** One per stage, in stage order (R-STEP-3). */
  readonly titleKeys: readonly string[];
  readonly instructionKeys: readonly string[];
  /** Present lines of this step's stages, catalogue order (R-STEP-2). */
  readonly newLineIds: readonly LineId[];
  /** Present lines of steps 1..k, catalogue order (R-STEP-2). */
  readonly targetLineIds: readonly LineId[];
}
```

### Readings of the spec

- **I-1. `index` is 1-based.** The spec speaks of "step k", "steps 1..k" and "step 1"; domain-evaluation R-EV-53 passes `stepIndex` "k, 1-based" with this plan. So `index` runs 1..N.
- **I-2. "Outside 3–10" includes non-integers.** N = 6.5, NaN or ±Infinity throw like 2 or 11. The UI offers only integers (R-STEP-4), so this costs nothing.
- **I-3. `stages` is `construct`'s accepted `stages`.** R-ST-3 fixes ten stages in order; R-STEP-1 refers to stages by number. A list of another length or order is a programming error and throws, rather than silently mis-grouping. Lookup is by position, checked against the catalogue IDs. (Rejected: grouping by stage ID with a map; it would hide a malformed list instead of failing.)
- **I-4. Order of line IDs.** The spec says "holds" and "∪", not an order. Arrays are in stage order, then catalogue line order, so `targetLineIds(k)` is exactly `targetLineIds(k−1)` followed by `newLineIds(k)`. AC-15's union is checked as that concatenation (stronger than set equality) and as sets.
- **I-5. `targetLineIds(0)` is empty.** So for k = 1, target = new lines.
- **I-6. Empty steps are construct's concern.** `planSteps` does not throw on a stage with no lines; it would return a step with empty `newLineIds`. AC-18 proves that no valid pose gives one (LM-014 already asserts every stage keeps a line; this item asserts it per step for every N).
- **I-7. Keys come from the input stages,** not re-derived from `STAGES`; they are equal by I-3, and this keeps `planSteps` a function of its arguments.

## Files

| File | Change |
|---|---|
| `src/domain/construction/steps.ts` | New: `STEP_COUNT_MIN`, `STEP_COUNT_MAX`, `STEP_TABLE`, `planSteps`. |
| `src/domain/construction/types.ts` | Add `ConstructionStep`. |
| `src/domain/construction/index.ts` | Export `planSteps`, `STEP_COUNT_MIN`, `STEP_COUNT_MAX`, type `ConstructionStep`. |
| `src/domain/construction/steps.test.ts` | New: unit tests (guards, table shape, keys, purity). |
| `src/domain/construction/stepsAcceptance.test.ts` | New: AC-13…AC-16 and AC-18's step part. |
| `test/support/construction/arbitraries.ts` | Add `CLAMPED_PROPORTIONS` (moved from `constructAcceptance.test.ts`, values unchanged) so both AC-18 properties use one definition. |
| `src/domain/construction/constructAcceptance.test.ts` | Import `CLAMPED_PROPORTIONS` instead of the local `CLAMPED`; no other change. |

No other file changes. No i18n change (keys exist since LM-003; AC-17 is LM-014's).

## Dependencies

None added. `fast-check` (already a dev dependency) for the property tests.

## Native changes

None.

## Risks

- **Table typo.** The table is data copied by hand. Mitigation: AC-13 compares every row to an independent literal in the test and also checks the structural rules (cover, contiguity, refinement), so a typo must slip past both.
- **Aliasing.** Sharing one array between steps or with the input would let a consumer's mutation leak. Mitigation: fresh arrays per step; a test deep-freezes the input and checks that steps' arrays are distinct objects.
- **Low:** the AC-18 property re-runs `construct` (300 runs × 8 N); `planSteps` is cheap, so the cost is the same as LM-014's property.

## CI concurrency and ordering

Not applicable: no workflow changes.

## Test plan

Fixtures: `construct` on `syntheticInput(defaultFace(pose))` from `test/support/construction/`. Fixed seed for every property (as LM-014).

### Unit (`steps.test.ts`)

| Case | Proves |
|---|---|
| N = 2, 11, 0, −1, 6.5, NaN, Infinity → throws `RangeError`; N = 3 and 10 do not | R-STEP-4, I-2 (blocked and allowed edges) |
| `stages` with 9 entries, 11 entries, two stages swapped, or an empty list → throws `RangeError` | I-3 |
| `STEP_TABLE` has exactly the keys 3…10 and is frozen | R-STEP-1 |
| N = 10, front view: step k has `stageIds = [STAGES[k−1].id]`, `titleKeys = ['construction.stage.<id>.title']`, `instructionKeys = ['construction.stage.<id>.instruction']` | R-STEP-3, R-OUT-6 |
| N = 3: step 1 has four title and four instruction keys, in S1–S4 order | R-STEP-3 (several stages per step) |
| Every step's keys are in the same order as its `stageIds`, for every N | R-STEP-3 |
| Each step has exactly the keys `index, stageIds, titleKeys, instructionKeys, newLineIds, targetLineIds`, in that order; `JSON.parse(JSON.stringify(steps))` equals `steps` | R-OUT-6, R-OUT-10 |
| `index` runs 1..N | I-1 |
| At yaw = 30°, the far `side.oval`, `side.earLine`, `browLine.side`, `ear` are in no step's lines; at yaw = pitch = roll = 0 the brow chords, degenerate under R-MOD-8, are in none (assert their absence from `construct` first, so the test fails loudly if that premise changes) | R-OUT-4 (absent lines stay out) |
| A deep-frozen `stages` input: no throw; output equals the unfrozen run; no step array is `===` another step's array or an input array | R-DET-1, aliasing |
| A hand-built stage list with one empty stage (S9 with `lines: []`) at N = 6 gives step 5 with `newLineIds = []` and no throw | I-6 |

### Acceptance (`stepsAcceptance.test.ts`)

| AC | Test |
|---|---|
| AC-13 | For every N in 3–10 (front view): `steps.flatMap(s => s.stageIds)` equals the ten catalogue IDs in order; `steps.length === N`; each step's stage numbers are contiguous; the groups equal an independent literal copy of the R-STEP-1 table. Refinement: for N in 3–9, every group of N+1 lies inside one group of N, and exactly one group of N is split (into exactly two). |
| AC-14 | N = 6: `stageIds` per step equal `[[ball, sidePlane], [centreLine, browLine], [thirds, chin], [jaw, ears], [eyes], [noseMouth]]`. |
| AC-15 | For every N and k, at front view and at yaw 30° pitch −15° roll 10°: `targetLineIds(k)` equals `[...targetLineIds(k−1), ...newLineIds(k)]` (with k = 1 against `[]`), and equals it as a set; the new lines of all steps of one N are pairwise disjoint. Also inside the AC-18 property below. |
| AC-16 | Same `syntheticInput` through `construct` then `planSteps(N)` twice, for every N: `toStrictEqual` and identical `JSON.stringify`. For every N, the concatenation of all `newLineIds` equals `presentLineIds(construct result)` (so the union is the same for every N). Run at the front view, at the pose above, and as a property (`arbValidPose`, 100 runs). |
| AC-18 (step part) | Property, 300 runs, the same generators as LM-014's AC-18: `arbValidPose()`, `arbFrame()`, `fc.oneof(arbProportions(), fc.constant(CLAMPED_PROPORTIONS))`, both proportion modes; `fc.pre(res.ok)`. For every N in 3–10: every step has `newLineIds.length ≥ 1` and each of those IDs is a present line of `res`; AC-15's two checks hold. The construct part (no NaN, bounds, absent set) stays in `constructAcceptance.test.ts` and is not duplicated. |

### Component and Maestro

None: no UI in this item (LM-051).

### Verification

`npm run verify` locally (typecheck, lint, format, Jest, doctor, export check); `app-verify` in CI. Pure TypeScript, so there is nothing platform-specific to check on Android or iOS.
