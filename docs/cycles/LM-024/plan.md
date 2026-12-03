# Plan: LM-024 Evaluation: ink extraction

- Issue: #37 · Branch: `feat/37-evaluation-ink-extraction` · Size: L
- Written 2026-12-02 by the architect, against the worktree at `main` bf2d933 (LM-022: `src/domain/evaluation/{constants,types,score,placement,index}.ts`, `src/domain/math/{eps,round,vec2}.ts`; LM-023: `test/support/render/` with `render`, `pageSize`, `checkGoldens`, `pageHash`; Jest project `node` runs `src/domain/**/*.test.ts` and `test/**/*.test.ts`; `fast-check` ^4.11 already a dev dependency).
- **Plan gate:** L item. The user approves this plan, including every reading in [Interpretive readings](#interpretive-readings-for-approval), before implementation.

## Scope

Restated from [LM-024](../../backlog/LM-024-evaluation-ink-extraction.md) and [domain-evaluation.md](../../specs/domain-evaluation.md) §5, R-EV-48, R-EV-50, R-EV-52:

- The whole-page **integer reference pipeline** (R-EV-5) that turns a rectified page (RGBA, R-EV-53) into:
  luma (R-EV-6) → border (R-EV-7) → background, paper noise, hysteresis ink and specks (R-EV-8) → Zhang–Suen skeleton and spur pruning (R-EV-9) → paper level and clipped share (R-EV-10) → inner distance field, widths, `w_med`, wide-mark removal and `wideArea` (R-EV-11) → the outer distance field with its nearest-point index over the whole page (R-EV-4, R-EV-12).
- The stage outputs of R-EV-12, as one plain-data result.
- Pure and deterministic (R-EV-48); integer throughout, so a CPU port can match it bit for bit (R-EV-52).
- Bit-exact goldens of the ink map and skeleton on a fixture set built with the LM-023 renderer (AC-EV-41).
- The stage-level parts of AC-EV-20, AC-EV-25 (b, c) and AC-EV-49.

**Not done here (explicitly):**
- Rejection checks and their order (R-EV-37: `LOW_CONTRAST`, `NO_DRAWING`, `UNCLEAR_LINES`): this item delivers the numbers those checks read, and tests the AC-EV-20 inputs against the thresholds; the checks themselves land with `evaluateStep` (LM-028).
- Ball search and everything after (LM-025 onward); coverage, so AC-EV-25 (b)'s "coverage ≥ 0.95" is tested here only through a stage-level proxy (below).
- `evaluateStep`, its input type and the R-EV-55 page-size validation (LM-028). No change to `src/domain/evaluation/index.ts`.
- Any native port (LM-039); on-phone timing (LM-030); real scans (LM-058). No constant changes and no `EVALUATION_VERSION` bump.
- AC-EV-25 (a) (3 mm strokes scored ≥ 90) is end-to-end; here only its stage part is checked (a thick-stroke page has `wideArea` 0).

## Approach

### Module layout

All production code in a new folder **`src/domain/evaluation/ink/`**, tests next to it. Every non-test file follows the domain-purity lint: relative imports inside `src/domain/` only, no `Date`, `performance`, `Math.random`, `console`, `process`, Node built-ins.

| File | Contents |
|---|---|
| `ink/index.ts` | `export { extractInk }` and the result types. Internal to evaluation: LM-028 imports it from here; not re-exported from `evaluation/index.ts`. |
| `ink/types.ts` | `InkPage`, `InkExtraction`, `InkSizes`, `NoiseEstimate`, `DistanceField`. Types only. |
| `ink/int.ts` | Integer helpers: `idiv(a, b)` floor division, `micro(frac)`, `lowerMedianOfHistogram(hist, count)`, `exceedsShare(count, total, fracMicro)`. |
| `ink/sizes.ts` | `inkSizes(width, height)`: every pixel size and threshold derived from §17.2 for this page (border, W, PREBLUR, speck, spur, wide floor, INK_MIN). Throws `RangeError` on an invalid page. |
| `ink/luma.ts` | R-EV-6. |
| `ink/background.ts` | `boxMean(src, w, h, n)` and `runningMax(src, w, h, n)` with replicate padding; `background(Y, sizes)` (R-EV-8 B). |
| `ink/darkness.ts` | `darkness(Y, B)` → `D_pm`; `noiseEstimate(D, sizes)` → `{ medianPm, madPm, sigmaPm, tLow, tHigh }`. |
| `ink/hysteresis.ts` | `inkMap(D, tLow, tHigh, sizes)`: weak/strong, 8-connected components, specks. |
| `ink/thin.ts` | `zhangSuen(mask, w, h)`. |
| `ink/prune.ts` | `pruneSpurs(skeleton, w, h, sizes)`. |
| `ink/distance.ts` | `distanceField(feature, w, h, withNearest)`: exact squared Euclidean distance, optional nearest-feature index. |
| `ink/wide.ts` | `wideMarks(ink, skeleton, inner2, sizes)` → `{ ink, skeleton, wideArea, medianInner2 }`. |
| `ink/paper.ts` | `paperLevel(B, sizes)`, `clippedPixels(Y, sizes)` (R-EV-10). |
| `ink/extract.ts` | `extractInk(page)`: the pipeline in order. |

*Rejected:* one file for the whole stage (≈ 700 lines, hard to test stage by stage; a native port is easier to check per stage); putting integer helpers in `src/domain/math/` (LM-014 and LM-018 may add files there in parallel).

### API

```ts
type InkPage = { readonly width: number; readonly height: number; readonly data: Uint8Array }; // RGBA, R-EV-53

type DistanceField = {
  readonly dist2: Int32Array;   // squared Euclidean distance in px², per pixel, row-major
  readonly nearest: Int32Array; // index y·width + x of the nearest skeleton pixel; −1 if none
};

type InkExtraction = {
  readonly width: number;
  readonly height: number;
  readonly border: number;            // px ignored on every edge (R-EV-7)
  readonly ink: Uint8Array;           // 1 = ink, after speck and wide-mark removal (R-EV-8, R-EV-11)
  readonly skeleton: Uint8Array;      // 1 = skeleton, after pruning and wide-mark removal (R-EV-9, R-EV-11)
  readonly skeletonLength: number;    // number of skeleton pixels
  readonly outer: DistanceField;      // whole page, to the final skeleton (R-EV-4, R-EV-12)
  readonly medianInner2: number | null; // lower median of inner² over skeleton pixels; null if none
  readonly wMed: number | null;       // 2·√medianInner2 − 1 px; informational, no decision reads it
  readonly wideArea: number;          // ink pixels removed as wide marks (R-EV-11)
  readonly paperLevel: number;        // 0..255 (R-EV-10)
  readonly clippedPixels: number;     // interior pixels with Y ≥ CLIP_LEVEL (R-EV-10)
  readonly interiorPixels: number;
  readonly noise: { readonly medianPm: number; readonly madPm: number; readonly sigmaPm: number;
                    readonly tLow: number; readonly tHigh: number };  // R-EV-8, diagnostics and goldens
};

function extractInk(page: InkPage): InkExtraction;
```

- Plain data; typed arrays allocated per call; no module state. The input buffer is never written.
- `extractInk` throws `RangeError` when width or height is not a positive integer, `data.length ≠ width·height·4`, the long side is above 1600 px (R-EV-55), or the short side is below 100 px (so every derived size is ≥ 1 and the interior is not empty). It accepts a long side below 1600 px, so unit tests can use small pages; the exact 1600 px of R-EV-55 is `evaluateStep`'s input check (LM-028).
- Later checks compare counts with fractions through `exceedsShare(count, total, fracMicro)` and the `InkSizes` thresholds, so no caller divides.

### Integer rules (R-EV-5), made exact

Every quantity is an integer held in a JS number (all values < 2^31; intermediate products < 2^53). No float enters a decision.

- **Fractions of the short side.** Each `*_FRAC` constant is converted once to integer millionths: `micro(f) = Math.round(f · 10^6)` (exact for every §17.2 value; a test checks `micro(f) / 10^6 === f` for each one used). With `s` = short side and `m = micro(FRAC)`:
  - **Sizes that must be whole pixels** round half up: `border = idiv(m·s + 500 000, 10^6)`.
  - **W** (odd integer nearest to `0.05 · s`; an exact tie goes to the lower odd number, R-EV-48): `W = 2 · ceil(m·s / 2·10^6) − 1`, in integers `2 · idiv(m·s + 2·10^6 − 1, 2·10^6) − 1`.
  - **Thresholds compared with a count or length** are never rounded: `len < FRAC · s` is `len · 10^6 < m · s`.
- **Division** is `idiv(a, b) = (a − a % b) / b` for `a ≥ 0`, `b > 0`: `%`, `−` and an exact quotient are all exact in IEEE doubles for integers below 2^53, so the result does not rely on rounding. Means: `floor((sum + floor(n/2)) / n)`; for the odd window areas used here (25, W²) this equals the spec's `floor((sum + n/2) / n)` (no integer lies in `(sum + (n−1)/2, sum + n/2]`).
- **Medians** are lower medians (element `⌊(count − 1)/2⌋` of the sorted values), taken from a histogram (Y, B: 256 bins; D_pm, |D_pm − median|: 1001 bins; inner²: sorted copy or counting over the observed range).
- **Hot loops** use operators and typed arrays, not `Math.*` (Jest's VM makes global lookups slow, LM-023 `math.ts`). Where a `Math` function is needed in a loop, the file captures it once (`const imul = Math.imul;`), which the purity lint allows (the identifier stays under a `MemberExpression`).
- `EPS` is not used in this stage: every comparison is between integers.

Derived sizes on the R-CP-20 / ADR-0007 pages (portrait, long side 1600; checked in `sizes.test.ts`):

| Paper | Short (px) | border | W | Speck: dropped when both extents ≤ | Spur: removed when length ≤ | Wide floor: wide when inner² ≥ | NO_DRAWING when skeleton ≤ | Interior px |
|---|---|---|---|---|---|---|---|---|
| A4 | 1131 | 23 | 57 | 6 | 5 | 140 | 113 | 1085 × 1554 = 1 686 090 |
| A5 | 1128 | 23 | 57 | 6 | 5 | 139 | 112 | 1082 × 1554 |
| Letter | 1236 | 25 | 61 | 7 | 6 | 166 | 123 | 1186 × 1550 |
| 9 × 12 in | 1200 | 24 | 59 (60 is a tie → lower) | 7 | 5 | 157 | 119 | 1152 × 1552 |
| 5.5 × 8.5 in | 1035 | 21 | 51 | 6 | 5 | 118 | 103 | 993 × 1558 |

### Stages

**R-EV-6 Luma.** `Y[i] = (77·R + 150·G + 29·B + 128) >> 8` into a `Uint8Array`; alpha ignored. Max value 255 (77 + 150 + 29 = 256 → (256·255 + 128) >> 8 = 255).

**R-EV-7 Border.** Interior = `border ≤ x < width − border`, `border ≤ y < height − border`. Y, the background and D are computed over the **whole page** (windows use replicate padding at the image edge, R-EV-5); everything that selects pixels (noise median and MAD, weak and strong pixels, paper level, clipped share) uses the **interior only**. So border pixels are never ink, never skeleton, and count as paper for the inner distance field.

**R-EV-8 Background and ink.**
1. `P = boxMean(Y, 5)`, `M = runningMax(P, W)`, `B = boxMean(M, W)` (all `Uint8Array`, replicate padding). Box means are separable integer **sums** (rows, then columns) with one rounding division at the end, never two. The running max is van Herk / Gil–Werman (O(1) per pixel, rows then columns); with replicate padding it equals the max over the window clipped to the image, which the naive test uses.
2. `D[i] = max(0, 1000 − idiv(1000·Y[i], max(B[i], 1)))` (`Uint16Array`).
3. Over the interior: `med` = lower median of D, `MAD` = lower median of `|D − med|`, `σ_pm = idiv(1483·MAD + 500, 1000)`, `T_LOW = max(INK_T_LOW_PM, NOISE_K·σ_pm)`, `T_HIGH = max(INK_T_HIGH_PM, T_LOW + 20)`. `NOISE_K` and the `_PM` constants must be integers (asserted).
4. Weak: `D ≥ T_LOW`; strong: `D ≥ T_HIGH`; interior only.
5. One labelling pass (row-major scan, iterative flood fill with an explicit `Int32Array` stack, 8-connectivity) over weak pixels records per component: has-strong and bounding box. A component is ink when it has a strong pixel and is **not** a speck. Speck: `(maxX − minX + 1)·10^6 < m_speck·s` **and** `(maxY − minY + 1)·10^6 < m_speck·s`. The output does not depend on scan order (components are sets).

**R-EV-9 Skeleton.**
- **Zhang–Suen (1984), as published.** Neighbours P2…P9 = N, NE, E, SE, S, SW, W, NW; B(P) = number of set neighbours; A(P) = number of 0→1 transitions in P2, P3, …, P9, P2. Sub-iteration 1 deletes P when 2 ≤ B ≤ 6, A = 1, P2·P4·P6 = 0, P4·P6·P8 = 0; sub-iteration 2 uses P2·P4·P8 = 0, P2·P6·P8 = 0. Each sub-iteration decides every pixel on the state at its start, then deletes (parallel), so scan order does not matter. Repeat until a full iteration deletes nothing. Pixels outside the image are 0. No extra staircase clean-up.
- **Speed:** only the current ink pixels are visited (a candidate list rebuilt each iteration), not the whole page; a thick patch needs about half its width in iterations.
- **Spur pruning, one pass** (definitions this plan fixes, see readings):
  - on the thinned skeleton: N(p) = number of 8-neighbours; A(p) as above;
  - **end point:** N(p) ≥ 1 and A(p) = 1; **junction:** A(p) ≥ 3 or N(p) ≥ 4 (a staircase pixel has N = 3, A = 2 and is not a junction);
  - from each end point, walk along the skeleton: the next pixel is the first not-yet-walked 8-neighbour in the order N, E, S, W, NE, SE, SW, NW (4-neighbours first, so staircases are walked pixel by pixel). Stop when the next pixel is a junction (a **branch**: the walked pixels, junction excluded), an end point or nothing (an isolated piece: kept), or when the walked length reaches the spur limit (long: kept);
  - every branch with length·10^6 < `m_spur`·s is removed. All branches are found on the unpruned skeleton and removed together.
- Closed loops (the ball) have no end point and are untouched.

**R-EV-10 Paper level and clipped share.** `paperLevel` = lower median of B over the interior. `clippedPixels` = interior pixels with `Y ≥ CLIP_LEVEL`; `interiorPixels` returned with it. "Clipped share > CLIP_MAX" is `clippedPixels·10^6 > micro(CLIP_MAX)·interiorPixels`.

**R-EV-11 Wide marks.**
- `inner2` = `distanceField(not ink)`: squared distance from each pixel to the nearest non-ink pixel (the R-EV-8 ink map, specks already gone). `inner(s) = √inner2(s)`.
- `medianInner2` = lower median of `inner2` over the pruned skeleton. Width `2·√d − 1` increases with `d`, so the median width is `2·√medianInner2 − 1` (the `wMed` output, for display only).
- A skeleton pixel with `d = inner2(s)` is **wide** when `2√d − 1 > max(WIDE_REL · (2√m − 1), F)`, `m = medianInner2`, `F = WIDE_FLOOR_FRAC · s`, decided in integers:
  - floor arm: `4d·10^12 > (m_floor·s + 10^6)²`, precomputed once per page as `d ≥ dFloor` (the table above);
  - relative arm, for integer `k = WIDE_REL ≥ 1` and `a = k − 1`: let `r = 4k²m + a² − 4d`; wide when `r < 0`, else when `16a²k²m > r²` (for k = 3: `36m > (9m + 1 − d)²`). A test asserts `WIDE_REL` is an integer; a non-integer value later needs this formula restated.
- Removal: every wide skeleton pixel `s`, and every ink pixel `p` with `|p − s|² < inner2(s)` (the open disc: by definition it holds only ink). `wideArea` = number of ink pixels removed. Final ink = ink minus removed; **final skeleton = pruned skeleton ∩ final ink** (a thin skeleton pixel inside a removal disc goes too).
- Discs are rasterised row by row with an integer half-width per row (largest `dx` with `dx² < r² − dy²`).

**Distance fields (R-EV-4).** `distanceField(feature, w, h, withNearest)`: the Felzenszwalb–Huttenlocher lower envelope of parabolas, in the integer form of Meijster, Roerdink and Hesselink (2000): separators by floor division, no floats. Phase 1 along rows, phase 2 along columns, with "infinite" = `w + h` (in px, squared inside the envelope). Values are exact squared Euclidean distances, so they do not depend on the algorithm. The **nearest index** on ties goes to the smallest `y·width + x`: phase 1 keeps the smaller x on a tie, phase 2 the smaller y (the envelope keeps the earlier parabola at equality). A brute-force property test fixes this rule. No feature at all: `dist2` = `0x7fffffff` everywhere and `nearest` = −1.
- **Outer** = `distanceField(final skeleton, withNearest = true)` over the whole page (R-EV-12).
- **Inner** = `distanceField(not ink, withNearest = false)`, used inside the stage only.

### Golden values (AC-EV-41)

- **Fixture set:** 15 renders at real page sizes, built with LM-023's `render` from hand-made polylines (a ball circle, centre line, brow arc, side oval, jaw and ear polylines in sketch units, placed with `drawing: { C: page centre, R: 0.15 × short, lean: 0 }`; "clean" strokes 0.012 R wide at darkness 0.5, as §17.1). Scenes live in `test/support/evaluation/ink-scenes.ts`, shared by the golden and stage test files. Not construct-based (backlog note).

| Name | Page | Content |
|---|---|---|
| `clean-a4` | A4 portrait | Clean head lines |
| `faint-012-a4`, `faint-025-a4` | A4 | Darkness 0.12; 0.25 |
| `grain3-faint-a4`, `grain6-faint-a4` | A4 | Darkness 0.12 on grain σ 3; σ 6 |
| `lighting-a4` | A4 | Gradient 100 % → 50 %, soft shadow (edge 0.05 short) over 30 % |
| `hard-shadow-a4` | A4 | Hard-edged shadow across the drawing |
| `blank-grain3-a4` | A4 | No lines, grain σ 3 |
| `grey20-a4` | A4 | Paper RGB (20, 20, 20), no lines |
| `clipped30-a4` | A4 | Clean lines; glare rect clipping 30 % of the interior at 255 |
| `patch-a4` | A4 | Clean lines + AC-EV-25 (b) patch |
| `patch-join-a4` | A4 | As `patch-a4` + AC-EV-25 (c) joining stroke |
| `marker-3mm-a4` | A4 | Every line 16 px wide (3 mm on A4) |
| `multipass-hatch-letter` | Letter landscape (1600 × 1236) | 3 passes 0.02 R apart, a hatch area, strays |
| `blur-noise-sketch55x85` | 5.5 × 8.5 in portrait (1035 × 1600) | Blur σ 1, noise σ 2, tinted paper |

- **Stored:** `src/domain/evaluation/ink/goldens/ink.json`, written by LM-023's `formatGoldens` (sorted keys, Prettier-stable, a few KB; never images). Per fixture: `pageSha256` (the input render, so a failure tells "input changed" from "pipeline changed"), `width`, `height`, `border`, `noise` (`medianPm`, `madPm`, `sigmaPm`, `tLow`, `tHigh`), `paperLevel`, `clippedPixels`, `interiorPixels`, `inkPixels`, `inkBBox`, **`inkSha256`**, `skeletonLength`, **`skeletonSha256`**, `wideArea`, `medianInner2`, `outerSha256`.
- **Hashes:** SHA-256 (`node:crypto`, test code only) of `"<w>x<h>:"` followed by the bytes: ink and skeleton as one byte per pixel (0 or 1), row-major; the outer field as `dist2` then `nearest`, each int32 **little-endian** written through a `DataView` (explicit, not platform order). A CPU port (LM-039) reproduces these hashes.
- **Protection:** `checkGoldens(file, version, computed, { versionKey: 'inkGoldenVersion', versionName: 'EVALUATION_VERSION (or RENDERER_VERSION)' })` with `version = EVALUATION_VERSION · 1000 + RENDERER_VERSION` (a test asserts `RENDERER_VERSION < 1000`). In a normal run (`npm run verify`, `--ci`) any difference fails and names the fixture and fields. `UPDATE_GOLDENS=1 npx jest src/domain/evaluation/ink/fixtures.golden` rewrites the file **only** when the composite version went up or fixtures were only added; changing the pipeline therefore needs an `EVALUATION_VERSION` bump (R-EV-47), and changing the renderer a `RENDERER_VERSION` bump, each in its own reviewed PR with the JSON diff. *Rejected:* extending `checkGoldens` to take a record of versions (touches LM-023 code for one caller; the composite number does the same job); Jest snapshots (`-u` rewrites silently).
- `constants.test.ts` is **not** changed: the golden file, tied to `EVALUATION_VERSION`, is this stage's fixed-input output record.

### Performance (Node, R-EV-50)

Expected on WSL2, Node 26, inside Jest, A4 portrait (1131 × 1600 = 1.81 Mpx):

| Part | Passes over the page | Expected |
|---|---|---|
| Luma, D, histograms, medians, clipped share | 4 | ≈ 40 ms |
| Pre-blur 5 × 5, running max W, box mean W | 6 (separable) | ≈ 60 ms |
| Labelling (weak pixels only, a few % of the page) | 1 scan + fills | ≈ 30 ms |
| Zhang–Suen (candidate lists) + pruning | ink pixels × iterations | ≈ 50 ms (more with large patches) |
| Inner field + wide marks | 2 + discs | ≈ 80 ms |
| Outer field with nearest index | 2 | ≈ 100 ms |
| **Total `extractInk`** | | **target median ≤ 800 ms; ceiling 2 s** |

- Memory: about 50 MB of typed arrays at peak (Y, P, M, B as bytes; D as 16-bit; labels, inner², outer dist² and nearest as 32-bit), freed after the call.
- **Per-test budgets** (Jest timeouts, hard ceilings set about 10× the expected time so a slow CI machine does not flake): one A4 render + extraction 20 s; each property test on small pages 15 s; the timing test 30 s. Whole-suite expectations: ink unit and property files ≤ 15 s; `fixtures.golden.test.ts` (15 renders + extractions) ≤ 30 s; `fixtures.stage.test.ts` ≤ 20 s. Jest runs the two fixture files in parallel workers.
- `extract.test.ts` › timing prints (no assertion, as LM-023) the median of 5 runs of `extractInk` on `clean-a4` and `patch-a4`, and a per-stage breakdown by calling the exported stage functions in sequence; the tester records them in `verify.md`. If the median exceeds 2 s, the implementer optimises before handing over.
- **Phone:** Hermes interprets typed-array loops much more slowly than V8's JIT (often 10–30×). A Node median of 0.5–0.8 s may become several seconds on the reference phone, which would miss the 1.5 s budget. Deciding TS versus a native port is LM-030's job; this item's per-stage timings are its input.

## Files

Add:
- `src/domain/evaluation/ink/{index,types,int,sizes,luma,background,darkness,hysteresis,thin,prune,distance,wide,paper,extract}.ts`
- `src/domain/evaluation/ink/{int,sizes,luma,background,darkness,hysteresis,thin,prune,distance,wide,paper,extract,fixtures.golden,fixtures.stage}.test.ts`
- `src/domain/evaluation/ink/goldens/ink.json` (generated once with `UPDATE_GOLDENS=1`, reviewed in the PR)
- `test/support/evaluation/ink-scenes.ts` (the 15 scenes and the polyline helpers they share; test code)
- `docs/cycles/LM-024/verify.md` (tester)

Change: none. In particular no change to `src/domain/evaluation/{index,constants,types}.ts`, `constants.test.ts`, `test/support/render/**`, `eslint.config.js`, Jest config, tsconfig files or `package.json`.

**Shared files with the parallel cycles (LM-014, LM-031, LM-004, LM-018):** none. Everything is new and under `src/domain/evaluation/ink/` or `test/support/evaluation/`. Not touched on purpose: `src/domain/math/` (LM-014 may add helpers), `src/domain/evaluation/index.ts`, `package.json` (LM-031). The lead's main checkout shows an uncommitted change to `tsconfig.json`; this item does not need it.

## Data and API changes

A new internal domain API (`extractInk`, above). No storage, schema, UI, translation or result-type change. `InkPage` is structurally the R-EV-53 `page`; LM-028 may alias it to its input type.

## Dependencies

None added. Tests use `fast-check` (already ^4.11 in `devDependencies`), `node:crypto` (test code only) and the LM-023 renderer.

## Native changes

None. Pure TypeScript domain code; no permission, config plugin, build profile or development-build change.

## Risks

- **Zhang–Suen on 2–3 px strokes.** The clean render is 0.012 R ≈ 2 px wide. Published Zhang–Suen is known to erode some two-pixel-thick diagonal patterns and to delete isolated 2 × 2 blocks. If skeleton gaps appear at some stroke angles, coverage suffers in every later item. Mitigation: a render test across angles 0–180° (step 5°) and widths 1.5–4 px that requires the skeleton to follow each line (below). If it fails, the fix is a spec question (a thinning variant), so the implementer stops and reports; the plan does not quietly change the algorithm.
- **AC-EV-49 with the provisional constants.** With σ = 6 grain, `T_LOW` rises to about 78 per mille, close to the 0.12 stroke's darkness (about 120); strokes may break and the ink count may move either way. The 1.5× bound is expected to hold (noise pixels need a strong neighbour and a non-speck component), but constants are frozen under version 1: if it fails, it is reported to the lead as a finding for LM-058, not tuned here.
- **AC-EV-25 (c) exactness.** A stroke attached to the patch changes the patch's inner distances and skeleton near the joint, so literal set equality with (b) may not hold there. The plan reads it as equality away from the joint (reading R12); the implementer also reports whether exact equality happens to hold.
- **Phone speed** (above): the whole-page stage may be several times over budget on Hermes. LM-030 decides; this item supplies the reference and the timings.
- **Golden fragility through the renderer.** The renderer uses `Math.sin`/`cos` in setup (LM-023 risk); a Node/V8 change could alter a page and so every ink golden. The stored `pageSha256` shows that the input changed; the remedy is a `RENDERER_VERSION` bump and a reviewed regeneration. The ink pipeline itself is integer-only and engine-independent.
- **Memory on the phone:** about 50 MB peak here, inside the 100 MB budget but not by a wide margin once later stages hold the outer field. LM-030 measures.

## CI concurrency and ordering

Not applicable: no workflow changes. `pr-check` already runs `npm run verify`, which runs the new tests, the purity lint and the golden comparison (never a rewrite: `UPDATE_GOLDENS` is unset in CI).

## Test plan

All tests run in the Jest `node` project and are type-checked by `tsconfig.test.json`; local verification is `npm run verify` on WSL2 (Linux), and CI runs the same. Nothing runs on a device: no component, Maestro, emulator or iOS check applies (pure domain code, C-12). Property tests use `fast-check` with a fixed seed and `numRuns` stated in the test, so failures reproduce.

### Acceptance criteria

| Criterion | Test (file) | Cases and assertions |
|---|---|---|
| **AC-EV-41** ink map and skeleton equal the stored goldens bit for bit on the fixture set | `fixtures.golden.test.ts` | `it.each` over the 15 scenes: render, `extractInk`, build the golden entry (hashes and stats above); then one test calls `checkGoldens` on all entries. Plus: rendering and extracting `clean-a4` a second time inside `jest.isolateModules` gives the same entry. A failing comparison names the fixture and fields. |
| **AC-EV-20 (stage)** blank page with grain: skeleton length under `INK_MIN_FRAC` | `fixtures.stage.test.ts` | `blank-grain3-a4`: `skeletonLength·10^6 < micro(INK_MIN_FRAC)·1131` (≤ 113 px; expected 0). Also `paperLevel ≥ PAPER_MIN` and clipped share ≤ `CLIP_MAX`, so the page would give `NO_DRAWING`, not `LOW_CONTRAST`. |
| **AC-EV-20 (stage)** uniform grey 20: paper level under `PAPER_MIN` | same | `grey20-a4`: `paperLevel` = 20 (< 60); `skeletonLength` = 0. |
| **AC-EV-20 (stage)** 30 % clipped: clipped share over `CLIP_MAX` | same | `clipped30-a4` (glare rect sized from the interior so that 30 % of interior pixels are 255): `clippedPixels·10^6 > micro(CLIP_MAX)·interiorPixels`; and `clippedPixels` within 1 % of 0.3 × interior (non-vacuity). |
| **AC-EV-25 (b)** `wideArea` ≥ 90 % of the patch area | same | `patch-a4`: patch 0.5 R × 0.5 R, axis-aligned, its lower-left corner on the ball circle at −45° so it touches the line at one point (the square lies outside the tangent). `area` = `truth.markAreas.patch.area`. Assert `wideArea ≥ 0.9·area`, removed pixels inside the patch mask ≥ 0.9·area, and every removed pixel within 2 px of the mask. Stage proxy for "line coverage ≥ 0.95" (full check in LM-027/LM-028): at ≥ 95 % of 1 px samples along the touched ball line, a final skeleton pixel lies within 2 px. |
| **AC-EV-25 (c)** the same ink pixels removed as in (b) | same | `patch-join-a4`: the (b) page plus a thin clean stroke from the midpoint of the patch's right side to a vertical line placed 0.2 R to its right. Removed sets of (b) and (c) are equal outside the joint zone (only the disc of radius `WIDE_FLOOR` px centred on the attachment point; narrowed after review R1, user decision 2026-12-02) and the patch with its anti-aliased edge; the joining stroke's pixels farther than `WIDE_FLOOR` px from the patch are not removed; the other line's pixels are not removed. The test also prints whether the two sets are exactly equal (for `verify.md`). |
| **AC-EV-49 (stage)** grain σ 3 and 6 keep ink pixels ≤ 1.5 × the grain-free case | same | `faint-012-a4` (σ 0), `grain3-faint-a4`, `grain6-faint-a4`, same seed and lines: final ink pixel counts of σ 3 and σ 6 each ≤ 1.5 × σ 0 (exact integer comparison `2·n ≤ 3·n0`). Sanity (not an AC, failure is reported not tuned): for each line, ≥ 90 % of 1 px samples have a skeleton pixel within 3 px on all three pages. |
| **R-EV-48** pure and deterministic | `extract.test.ts` | Same page twice → every output array byte-equal and every number equal; inside `jest.isolateModules` → equal; input `data` hash unchanged after the call; property (fast-check, 30 runs): seeded random small scenes (400 × 566, random lines, grain, lighting) extracted twice → equal. A text scan of the non-test files in `ink/` finds no `Math.random`, `Date`, `performance`, `require(` or `import ... from 'node:`. The purity lint covers the rest. |

### Rules and stages

| Rule | Test (file) | Cases |
|---|---|---|
| R-EV-5 integer helpers | `int.test.ts` | `idiv` equals `BigInt` floor division for random `a ∈ [0, 2^40]`, `b ∈ [1, 2^20]` (fast-check, 1000 runs) and edge cases (a = 0, a = b − 1, a = b); `micro(f)/10^6 === f` for every `*_FRAC` and `CLIP_MAX`, `WIDE_MAX_FRAC` constant; `lowerMedianOfHistogram` equals sort-and-pick on random arrays (odd and even counts, one value, all equal); `exceedsShare` against `BigInt` cross-multiplication. |
| Derived sizes (R-EV-7, R-EV-8, R-EV-9, R-EV-11) | `sizes.test.ts` | The table above for all five papers, portrait and landscape (same values). `W` rule: 56.55 → 57, 56.4 → 57, 60.0 → 59 (tie → lower), 61.8 → 61, 51.75 → 51. Throws `RangeError` for non-integer or zero sizes, long side > 1600, short side < 100, buffer length mismatch. Constants that must be integers (`INK_T_*_PM`, `NOISE_K`, `PREBLUR` odd, `CLIP_LEVEL`, `PAPER_MIN`, `WIDE_REL`) are asserted. |
| R-EV-6 luma | `luma.test.ts` | Pure black → 0, white → 255, (255, 0, 0) → 77, (0, 255, 0) → 149, (0, 0, 255) → 29 (hand-computed); fast-check: equals the formula on random pixels; alpha 0 vs 255 gives the same Y. |
| R-EV-8 background | `background.test.ts` | `boxMean` and `runningMax` equal naive implementations with clamped-index (replicate) windows on random small images (fast-check, sizes 1–40, odd n 1–15, n larger than the image included). Separable sum then one division, never two (a case where two roundings would differ). On a page with a smooth gradient and thin dark lines, B stays within ±2 of the paper value under the lines (strokes ignored). |
| R-EV-8 darkness, noise, thresholds | `darkness.test.ts` | `D` on hand values (Y = B → 0; Y = B/2 → 500; Y > B → 0; B = 0 → uses 1). Noise on synthetic D arrays: median and MAD hand-checked; σ_pm = `floor((1483·MAD + 500)/1000)`; `T_LOW` = 50 while 3σ < 50, then 3σ; `T_HIGH` = max(100, T_LOW + 20) at both switch points (σ_pm 16 → 50/100; 17 → 51/100; 27 → 81/101). Interior only: values in the border do not move the median. |
| R-EV-8 hysteresis and specks | `hysteresis.test.ts` | Hand patterns: a weak line touching one strong pixel is kept whole; a weak line with no strong pixel is dropped; diagonal-only contact counts (8-connectivity); weak pixels in the border never ink. Specks: at A4 a 6 × 6 component is dropped, 7 × 1 kept, 1 × 7 kept, 6 × 6 with a strong pixel still dropped. Property: equals a reference flood fill from strong seeds followed by a bounding-box filter (random small D maps); output ⊂ weak; every output component has a strong pixel; raising `T_HIGH` never adds ink. |
| R-EV-9 Zhang–Suen | `thin.test.ts` | Equals a naive whole-image reference implementation in the test (full scans, same parallel rule) on random blobs (fast-check, 100 runs), which also proves the candidate-list version is order-independent. Output ⊂ input; idempotent (thinning the result deletes nothing). Hand cases: a 5 px horizontal bar → its middle row minus at most 1 px at each end; a 2 × 2 block → empty (documented published behaviour). **Render test:** straight lines at 0–180° in 5° steps and circles, widths 1.5, 2, 3, 4 px, darkness 0.5: ≥ 98 % of 1 px samples along each truth polyline have a skeleton pixel within 1.5 px, and every skeleton pixel lies within `w/2 + 1` px of the truth (thin, centred). |
| R-EV-9 spur pruning | `prune.test.ts` | Hand patterns at A4 (limit 5 px): a T whose stem is 5 px → stem removed, junction and bar kept; stem 6 px → kept; a Y with two short spurs → both removed; an isolated 4 px segment → kept; a ring → untouched; a staircase diagonal line with a 3 px spur → spur removed, the line's ends untouched; a long line's end that runs through a staircase → untouched. Property (random skeletons from thinned random blobs): output ⊂ input; the number of 8-connected components is unchanged; every removed pixel was on a walk from an end point that met a junction within the limit. |
| R-EV-4 distance fields | `distance.test.ts` | Against brute force on random small masks (fast-check, sizes 1–30 × 1–30, densities 0–100 %): `dist2` equal everywhere; `nearest` equals argmin over (d², y, x) lexicographic. Empty mask → `0x7fffffff` and −1; full mask → 0 and own index. A 1600 × 1131 mask with one pixel: `dist2` at the far corner exact. |
| R-EV-11 wide marks | `wide.test.ts` | The integer wide test equals an exact `BigInt` rational check of `2√d − 1 > max(3(2√m − 1), F)` over d, m ∈ [1, 5000] grids and every paper's F (no float). Disc removal equals brute force (`|p − s|² < inner2(s)`, ink only). A thin line entering a solid square keeps its thin part outside the square's disc reach; two squares joined by a 2 px stroke remove exactly the same pixels as the two squares alone, plus nothing of the stroke beyond `WIDE_FLOOR` px from them. Final skeleton ⊂ final ink. Thick drawing: `marker-3mm-a4` → `wideArea` = 0 (R-EV-11, "a drawing done entirely in thick strokes is kept"). |
| R-EV-10 paper level, clipped | `paper.test.ts` | Paper level = lower median of B over the interior (border values excluded); clipped count at Y = 249 / 250 / 251 (boundary inclusive); `exceedsShare` exactly at 20 % → not over, one pixel more → over. |
| R-EV-12 outputs | `extract.test.ts` | On `clean-a4`: every field present with the right length and type; `skeleton ⊂ ink`; `outer.dist2` is 0 exactly on skeleton pixels and `nearest[i]` is a skeleton pixel at distance² `dist2[i]` (sampled 10 000 pixels); `skeletonLength` = popcount(skeleton); result is plain data (`structuredClone` round trip equal). |
| R-EV-50 performance (Node) | `extract.test.ts` › timing | Print only, as above; recorded in `verify.md`. |
| C-07, C-08, C-09 | review | No I/O or network; synthetic pages only; names say ink, skeleton, rule-based; never "AI", "smart", "intelligent". |

## Interpretive readings (for approval)

Each is a choice the spec leaves open. The plan follows them; the user approves or changes them at the plan gate.

| # | Spec text | Reading in this plan | Why |
|---|---|---|---|
| R1 | R-EV-5 / §17.2: sizes as "FRAC × short side" | Fractions become integer millionths. Whole-pixel sizes (border) round half up; comparisons with counts use the unrounded product, exactly. | Integer and portable; no float rounding at a .5 boundary. |
| R2 | R-EV-8: "the odd integer nearest to `BG_WINDOW_FRAC` × short side" | An exact tie (an even integer, for example 60 on a 9 × 12 in page) goes to the **lower** odd number (59). | R-EV-48 "otherwise toward the lower value". |
| R3 | R-EV-7 border "ignored"; R-EV-5 replicate padding "at the image edge" | Y, B and D are computed over the whole page with padding at the image edge; the border only removes pixels from selection (noise, ink, paper level, clipped share). Border pixels count as paper for the inner field. | Keeps the background correct near the interior edge; matches "interior" wording of R-EV-8 and R-EV-10. |
| R4 | R-EV-8, R-EV-10, R-EV-11: "median" | **Lower** median (no averaging of two middle values). | Stays integer; ties toward the lower value. |
| R5 | R-EV-8 speck: "bounding box smaller than `SPECK_FRAC` × short side in both directions" | Extent = `max − min + 1` pixels; dropped when both extents are strictly below the threshold. | Pixel extent of a one-pixel speck is 1, not 0. |
| R6 | R-EV-9: "Zhang–Suen thinning" | The published two-sub-iteration algorithm, parallel per sub-iteration, outside-image pixels = 0, no extra staircase clean-up. | The spec names it; a port can follow it exactly. Risk noted. |
| R7 | R-EV-9: "end point", "junction", "branch shorter than `SPUR_FRAC`" | End point: N ≥ 1 and A = 1. Junction: A ≥ 3 or N ≥ 4. Branch length = number of pixels walked from the end point, junction excluded; fixed walk order. All spurs found first, then removed together (one pass). A short piece with no junction is kept. | Neighbour counts alone call every staircase pixel a junction. Removing an isolated piece is the speck rule's job, not pruning's. |
| R8 | R-EV-11: "width = 2·inner(s) − 1", "width > max(...)" | inner(s) = √ of the exact integer squared distance; the comparison is done exactly in integers; `w_med` = width at the lower median of inner². `WIDE_REL` must be an integer. | Exact without floats; widths grow with inner², so the median carries over. |
| R9 | R-EV-11: "every ink pixel inside the disc of radius inner(s)" | Open disc: `|p − s|² < inner²(s)`. | The open disc holds only ink by definition; a closed one can reach past the nearest paper into another stroke. |
| R10 | R-EV-12: "ink map, skeleton" as outputs | Outputs are **after** wide-mark removal; the final skeleton is the pruned skeleton ∩ the final ink. The inner field uses the ink map before removal. The outer field is built on the final skeleton. | Later stages must not see removed shading; R-EV-11 removes the pixels from the ink. |
| R11 | R-EV-37 check 2: "skeleton length" (data supplied here) | Skeleton length = number of skeleton pixels (diagonal steps count 1). LM-028 and the new-ink lengths of later items should use the same definition. | Integer and simple; under-counts diagonal runs by up to 29 %, which the provisional `INK_MIN_FRAC` absorbs. |
| R12 | AC-EV-25 (c): "the same ink pixels removed as in (b)" | Equal outside the patch (with its anti-aliased edge) and the joint zone (only a `WIDE_FLOOR` px disc centred where the joining stroke meets the patch; narrowed after review R1, user decision 2026-12-02); the joining stroke and the other line are not removed outside that disc. | Attaching a stroke changes the patch's inner distances and skeleton at the joint; the rule's point ("joining two marks with a stroke changes nothing") is that the other line is not removed. |
| R13 | AC-EV-25 (b): "the line's coverage ≥ 0.95" | Here: a stage proxy (skeleton within 2 px at ≥ 95 % of the touched line's samples). Coverage itself is tested in LM-027/LM-028. | Coverage needs the ball fit and scoring. |
| R14 | AC-EV-49: "ink pixels" | The final ink map's pixel count (after specks and wide-mark removal; no patches on these pages, so the same as before removal). | Ink as later stages see it. |
| R15 | AC-EV-41: "the fixture set" | The 15 renders defined here. Calibration photos join the set when LM-063 adds them. | No real scans exist yet. |
| R16 | R-EV-12: nearest-point index; R-EV-52 port contract | Ties go to the smallest `y·width + x`; empty skeleton gives `0x7fffffff` and −1. The goldens also hash the outer field (beyond AC-EV-41's ink and skeleton), so a port must match it too. | A port needs a defined tie rule to be bit-exact; R-EV-52 covers every stage it replaces. |
| R17 | R-EV-47 version | No `EVALUATION_VERSION` bump: version 1 covers the reference implementation as first built. Ink goldens are tied to `EVALUATION_VERSION · 1000 + RENDERER_VERSION`; `constants.test.ts` is unchanged. | Nothing has shipped under version 1; the golden file is the fixed-input record for this stage. |
| R18 | R-EV-53/R-EV-55 page size | `extractInk` accepts only a page of integer size with long side ≤ 1600 px and short side ≥ 100 px, and throws otherwise (spec §5.2 "Input size"); the exact 1600 px is checked by `evaluateStep` (LM-028). | Small pages make the property tests fast; the stage's rules are all relative to the short side. |
