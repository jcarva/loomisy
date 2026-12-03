# Plan: LM-023 Synthetic page renderer for evaluation tests

- Issue: #26 · Branch: `test/26-synthetic-page-renderer` · Size: L
- Written 2026-12-02 by the architect, against the worktree at `main` 48fc61c (LM-001 scaffold; LM-022's `src/domain/math/{eps,round,vec2}.ts` and `src/domain/evaluation/` with `Placement`, `LineRole` and `placeOnPage`; jest projects `node` (`src/domain/**`, `test/**`) and `app`; `tsconfig.json` excludes `test/`, `tsconfig.test.json` includes it; domain-purity block in `eslint.config.js`; `scripts/export-check.mjs` exports the Android Hermes bundle).

## Scope

Restated from [LM-023](../../backlog/LM-023-synthetic-page-renderer.md), [domain-evaluation.md](../../specs/domain-evaluation.md) §5 (page format, darkness), §16 (synthetic drawings, golden values), §17.1 ("clean render"), and [capture.md](../../specs/capture.md) R-CP-20 (page size), R-CP-61 (public-safe fixtures):

- A **test-only** renderer: plain polylines (each with an id and a role) → an RGBA page buffer in exactly the R-EV-53 / R-EV-55 format (`{ width, height, data: Uint8Array }`, RGBA 8-bit sRGB, row-major, no padding, alpha 255).
- Pencil-like strokes (width, darkness, anti-aliasing); paper colour and grain; light gradient; soft and hard shadows; glare; blur; noise.
- Placement: drawing scale, position and lean; per-photo page similarity (rotation, scale, translation), anisotropy, and exact 90°/180° turns.
- Line perturbations: shift along the normal, scale an oval, drop a line, partial arcs, ellipses, stray strokes, hatching, shaded patches, erasures, multi-pass strokes.
- A documented seeded random generator, in test code only.
- Golden-value tooling: hashes and small stats computed in Node, stored as reviewable JSON, regenerated on a version bump.
- A debug-only PNG writer so humans can look at renders (no dependency).

**Not done here:** construct-based inputs, pose sets, step-by-step cumulative targets, per-step line targeting from `planSteps` (LM-072); any part of the checker (LM-024 onward); evaluation golden values (each evaluation item stores its own, with this item's tooling); capture's real `pageSizeFor` (LM-021); fixture images for the e2e profile (LM-059 may reuse the PNG writer).

## Approach

### Where it lives, and how it stays out of the app

All code goes in **`test/support/render/`** (tests next to it as `*.test.ts`; goldens in `test/support/render/goldens/`). Why it is never in the production bundle, in three layers:

1. **Structure.** Metro bundles only what is reachable from `expo-router/entry` (routes in `app/`, then their imports). Nothing under `test/` is reachable unless `src/` or `app/` imports it. `tsconfig.json` already excludes `test/`; `tsconfig.test.json` type-checks it.
2. **Lint guard (new).** An `import/no-restricted-paths` zone: targets `./src` and `./app`, from `./test`, message "test code never ships". ESLint *replaces* a rule's options per matching block (the LM-002 hand-off comment in `eslint.config.js`), and the domain block already sets `import/no-restricted-paths` for `src/domain`. So the new zone is a shared constant (`TEST_CODE_ZONE`) included **both** in a new `src/**, app/**` block placed *before* the domain block and in the domain block's `zones` array. Otherwise domain files would silently lose one of the two zones.
3. **Bundle check (new).** The renderer exports `RENDERER_SENTINEL = 'loomisy-test-renderer'`, which `render()` writes into its result (`truth.renderer`) so the literal cannot be tree-shaken out of a bundle that includes the module. `scripts/export-check.mjs` reads each exported `.hbc` file and fails if it contains those bytes. Hermes keeps string literals as plain bytes in the bytecode's string table. The implementer shows the check failing once (temporary import from `app/index.tsx`, run `npm run test:export`, revert) and records it in `verify.md`.

*Rejected:* a separate workspace package (more config for no gain); `src/test-utils/` (inside the app's source, against the AC).

### Module layout

| File | Contents |
|---|---|
| `test/support/render/index.ts` | Public API: `render`, the scene and truth types, geometry helpers, `createRng`, `pageSize`, `RENDERER_VERSION`, `RENDERER_SENTINEL`. No Node imports. |
| `types.ts` | `RenderScene`, `RenderLine`, `StrokeSpec`, `Mark`, `LineEdit`, `Erasure`, `Lighting`, `PhotoTransform`, `RenderResult`, `RenderTruth`, `Affine`. |
| `rng.ts` | Seeded PRNG (below). |
| `geometry.ts` | Polyline helpers (`circle`, `ellipse`, `arc`, `partial`, `shiftAlongNormal`, `scaleAbout`, `cutIntervals`), `distanceToPolyline`, `Affine` compose and apply. |
| `raster.ts` | Anti-aliased stroke coverage and polygon fill on a `Float64Array` work buffer. |
| `edits.ts` | Line edits by line id (shift, scale, drop, partial, passes). |
| `marks.ts` | Extra ink: stray strokes, hatching, shaded patches. |
| `lighting.ts` | Gradient, shadows, glare. |
| `camera.ts` | Blur and sensor noise. |
| `render.ts` | The pipeline, quantisation, quarter turns, `truth`. |
| `page-size.ts` | `pageSize(shortMm, longMm, orientation)` = R-CP-20's rule (long side 1600, short `roundHalfUp(1600 × short / long)`). A test mirror until LM-021's `pageSizeFor` exists; then it re-exports it. |
| `golden.ts` | `pageHash`, `pageStats`, `checkGoldens` (below). Uses `node:crypto`, `node:fs`. |
| `png.ts` | Debug PNG encoder and `writeDebugPng`. Uses `node:zlib`, `node:fs`, `node:os`. |

Renderer modules (all but `golden.ts` and `png.ts`) are pure TypeScript with no Node imports, so the render itself cannot depend on the environment. They may import from `src/domain/` (`Vec2`, `Placement`, `LineRole`, `placeOnPage`, `roundHalfUp`) through relative paths or the `@/` alias (both resolve in the `node` Jest project); the domain never imports them (the existing domain zone).

### API

```ts
type Page = { width: number; height: number; data: Uint8Array };     // R-EV-53 page, RGBA
type StrokeSpec = { width: number; darkness: number };               // page px; 0..1 (R-EV-8 sense)
type RenderLine = { id: string; role: LineRole; points: readonly Vec2[]; closed: boolean };
type RenderScene = {
  size: { width: number; height: number };        // paper page in px before any turn
  seed: number;                                   // uint32
  drawing?: { C: Vec2; R: number; lean: number }; // default { C: (0,0), R: 1, lean: 0 }: points are px
  stroke: StrokeSpec;                             // default for every line
  strokeByRole?: Partial<Record<LineRole, StrokeSpec>>;
  lines: readonly RenderLine[];
  edits?: readonly LineEdit[];   marks?: readonly Mark[];   erase?: readonly Erasure[];
  paper?: { rgb?: readonly [number, number, number]; grainSigma?: number };  // default 235 grey, 0
  lighting?: readonly Lighting[];
  photo?: PhotoTransform;        // { rotation°, scale, tx, ty, anisotropy: { sx, sy }, turns: 0|1|2|3 }
  camera?: { blurSigma?: number; noiseSigma?: number };
};
function render(scene: RenderScene): { page: Page; truth: RenderTruth };
```

- **Frames.** Line points, edits and marks are in the **sketch frame** (R units, origin at the ball centre, y down), placed on the paper by `placeOnPage({ C, R, phi: 0, delta: lean }, q)` from the domain, so the renderer's truth and the scorer share one definition of `H·rot(δ)`. With the default `drawing`, sketch units are paper pixels, which is what LM-024 uses for hand-made polylines. The photo transform then maps paper px → page px: similarity about the page centre, then anisotropy (`sx`, `sy` about the centre), then `turns` quarter turns applied last as an exact buffer permutation (90°/270° swap width and height).
- **Truth** (`RenderTruth`): `renderer` (the sentinel), `version`, `paperToPage` (2×3 affine, turns included), `placement` (the composed `Placement` = { C', R', phi, delta } when the photo transform is a similarity; `null` with anisotropy), `lines` (each line's final page-px polylines after edits, one entry per pass, keyed by id), `markAreas` (per mark id, pixels with fill coverage ≥ 0.5, for AC-EV-25 b), `strokeWidths` (per line id, the page-px width actually drawn).
- **Plain data, no classes:** scenes are JSON-serialisable so a golden entry can store its scene.
- **Validation:** non-finite numbers, width < 0.5 px, darkness outside [0, 1], size not positive integers, unknown edit target ids throw `RangeError` (test bugs, not silent renders).

### Pencil model and arithmetic

- **Work buffer.** One `Float64Array` of transmittance-like factors per pixel (single channel), plus the paper value field. Output per channel = `paperRgb[c] / paperGrey × value`, so ink is neutral graphite on any paper tint. 1131 × 1600 × 8 bytes ≈ 14.5 MB, freed after the call.
- **Darkness** means what R-EV-8 measures: at full coverage a stroke of darkness `d` makes the pixel `(1 − d) ×` the local paper value, in 8-bit sRGB code values. This is deliberately not gamma-correct: it makes "darkness 0.5" give `D_pm ≈ 500` in the checker, which is what §17.1's "clean render" and AC-EV-19/AC-EV-49 mean.
- **Anti-aliasing.** Coverage of a pixel by a stroke = `clamp(w/2 + 0.5 − d, 0, 1)`, d = exact distance from the pixel centre to the polyline (segment distance with `+ − × ÷` and `Math.sqrt`, all correctly rounded in IEEE-754, so identical on every engine). Inside one line, coverage is the **maximum** over its segments (joints and closed seams are not darker). Lines and passes compose **multiplicatively**: `value *= 1 − darkness × coverage`, so crossings and multi-pass strokes get darker like pencil. Only pixels in each segment's bounding box grown by `w/2 + 1` are visited. Consequence for the AC: ink reaches at most `w/2 + 0.5` px from the centre line, which is ≤ w for every w ≥ 1; the minimum allowed width is 0.5 px, and the AC test covers w ≥ 1 (a 0.012 R stroke is ≥ 1.09 px for every allowed ball, R ≥ 0.08 × 1131).
- **Fills** (shaded patches, erasure and shadow regions): 4 × 4 sub-pixel samples per edge pixel with an even-odd test; coverage = count / 16 (exact).
- **Curves.** `circle`, `ellipse`, `arc` emit vertices so the chord error is ≤ 0.05 px at the given R (vertex count computed once from R). `Math.sin`/`Math.cos` are used only in setup (vertices, rotation matrices), never per pixel.
- **Quantisation:** `Math.floor(v + 0.5)` clamped to 0–255, per channel, alpha 255.
- **Pipeline order:** paper field (base + grain) → strokes, marks, fills → erasures → lighting (gradient, shadows multiply; glare adds) → blur → sensor noise → quantise → quarter turns.

*Rejected:* Canvas or node-canvas (a native dependency, platform-dependent anti-aliasing); supersampled strokes (slower, and analytic coverage is exact enough); integer-only rasterisation (more code; IEEE-754 basic operations are already deterministic).

### Perturbations

| Kind | Parameters | Covers |
|---|---|---|
| `paper.grainSigma` | grey levels, additive on the paper value, per pixel, seeded | AC-EV-20, AC-EV-49 |
| `paper.rgb` | paper colour (default 235, 235, 235); `[20, 20, 20]` gives the uniform grey-20 page | AC-EV-20 |
| `lighting: gradient` | factor `from` → `to` along a direction (page px) | AC-EV-17 |
| `lighting: shadow` | half-plane or polygon, `strength` 0..1, `edge` px (0 = hard, 1 px AA) | AC-EV-17, AC-EV-18 |
| `lighting: glare` | rect or ellipse, additive `amount`, `falloff` px; large amounts clip at 255 | AC-EV-20 |
| `camera.blurSigma` | three separable box passes (fixed order of summation) | blur |
| `camera.noiseSigma` | additive per channel after blur, seeded | noise |
| `drawing` | C, R, lean | AC-EV-9, AC-EV-10, AC-EV-11 |
| `photo` | rotation, scale, translation, anisotropy, turns | AC-EV-12…AC-EV-15 |
| `edits: shift` | line id, distance in R along the normal (+ = left of travel direction, y down) | AC-EV-6, AC-EV-7, AC-EV-31 |
| `edits: scale` | line id, factor, about a point (default the line's centroid) | "scale an oval" |
| `edits: drop` | line id | AC-EV-8, AC-EV-39 |
| `edits: partial` | line id, kept fraction, start (arc length) | AC-EV-23 |
| `edits: passes` | line id or `*`, count, spacing in R, seeded jitter | AC-EV-26 |
| `marks: stray` | count, total length, region, min distance from given lines, seeded | AC-EV-35 |
| `marks: hatch` | rect, angle, spacing, stroke | AC-EV-27 |
| `marks: patch` | polygon, darkness (solid fill) | AC-EV-25 b, c |
| `erase` | polygon, residual factor (0 = clean erase, > 0 = ghost) | AC-EV-28 |

Ellipses (AC-EV-22) and partial arcs are geometry helpers, not edits. Line ids are free strings here; LM-072 maps construction ids onto them.

### Seeded random generator

- **Algorithm:** xoshiro128\*\* (Blackman and Vigna, 2018; public domain reference code), 32-bit state words, `Math.imul` and `>>> 0` only, so it is exact in JavaScript.
- **Seeding:** `state[i] = fmix32(seed + i × 0x9E3779B9)` for i = 0..3 (MurmurHash3's finaliser), with an all-zero guard.
- **Independent streams:** `rng.fork(label)` seeds a new generator from `fmix32(seed ^ fnv1a32(label))`. Each perturbation draws from its own fork (`'grain'`, `'noise'`, `'stray:<id>'`, ...), so adding one perturbation does not change the random draws of the others, which keeps unrelated goldens stable.
- **Draws:** `uint32()`, `float()` = `uint32 / 2^32`, `range(a, b)`, `int(n)` (rejection sampling, no modulo bias), `normal()` = the sum of 12 uniform bytes from 3 draws minus 1530, divided by 256 (Irwin–Hall: mean 0, σ = 0.99999; integer until the last division, no `log`/`cos`).
- `Math.random`, `Date`, `crypto` and `performance` are banned in `test/support/render/**` by a new ESLint block (`no-restricted-syntax` / `no-restricted-globals`, same messages style as the domain block).

### Golden tooling

- **What is stored:** never images. `test/support/render/goldens/render.json` holds `{ "rendererVersion": 1, "fixtures": { "<name>": { "width", "height", "sha256", "darkPixels", "meanLuma", "inkBBox" } } }`, keys sorted, one fixture per few lines (a few KB). The stats make a diff readable: it shows *what* changed (more dark pixels, a moved bounding box), not only that a hash changed.
- **Fixture set (about 10 small scenes):** clean A4 circle and lines; each perturbation family once at a reduced page size (for example 400 × 566) so the suite stays fast; one full-size A4 render with everything on.
- **`checkGoldens(file, version, computed)`** in `golden.ts`: in normal runs, compares and fails with the fixture name and the differing fields. If the version in code equals the file's version and anything differs, the message says "renderer output changed: bump `RENDERER_VERSION` and regenerate". If `UPDATE_GOLDENS=1` is set, it rewrites the file (only when the version in code is higher than the file's, or the fixture is new) and the test passes. Command (Linux/WSL2): `UPDATE_GOLDENS=1 npx jest test/support/render/golden`. Under `--ci` (`npm run verify`) the variable is unset, so CI only compares.
- **Review:** the PR diff of the JSON, plus PNGs the reviewer regenerates locally with `RENDER_DEBUG=1` (below); never committed.
- **Reuse by LM-024:** the same `checkGoldens` with its own file and `EVALUATION_VERSION`; its entries should store the input render's `sha256` too, so a failure tells "the input changed" (renderer bump) from "the pipeline changed" (evaluation bump).
- *Rejected:* Jest snapshots (`jest -u` rewrites them silently, the drift AC-EV-42 guards against); committed PNG goldens (binaries in git, unreadable diffs).

### Debug images for humans

`png.ts`: a minimal PNG encoder (signature, IHDR, one IDAT with filter type 0 per row and `zlib.deflateSync`, IEND; CRC-32 table in the file), about 60 lines, no dependency. `writeDebugPng(page, name)` writes only when `RENDER_DEBUG=1`, to `RENDER_DEBUG_DIR` or `os.tmpdir()/loomisy-render/`, never inside the repo, so nothing needs a `.gitignore` entry. Renders are synthetic strokes on paper: no faces, no people (C-09, R-CP-61). Not on the scored path, so it may use Node freely.

### Performance in Jest

- Targets on WSL2, recorded in `verify.md`: clean A4 page (1131 × 1600) ≤ 300 ms; A4 with every perturbation ≤ 1.5 s; the whole renderer suite ≤ 15 s.
- How: per-segment bounding boxes; grain at 3 PRNG draws per pixel (≈ 5.4 M draws per A4 page); blur as O(n) box passes; most tests use small pages; full-size renders only where an AC needs them (goldens, timing).
- A test-local timing print in one test (`console.log` is fine in test code) feeds `verify.md`; no timing assertion in CI (machines differ).

### What LM-024 needs from this item (checked against its acceptance)

- The page in the exact `evaluateStep` input format, at R-CP-20 sizes (`pageSize`).
- Hand-made polylines in page px (default `drawing`).
- A blank page with grain σ 3 (and 6); a uniform grey-20 page; a page with 30 % of the interior clipped at 255 (a glare rect sized by the test); strokes at darkness 0.12, 0.25 and 0.5; a 3 mm stroke on A4 (≈ 16 px).
- A shaded patch of 0.5 R × 0.5 R touching a line at one corner, its area in px (`truth.markAreas`), and a thin joining stroke (AC-EV-25 b, c).
- Byte-identical pages per seed and `checkGoldens` for AC-EV-41's ink-map and skeleton hashes.
- Render times small enough to run its fixture set on every `verify`.

## Files

Add:
- `test/support/render/{index,types,rng,geometry,raster,edits,marks,lighting,camera,render,page-size,golden,png}.ts`
- `test/support/render/{rng,geometry,raster,render,perturbations,golden,png,isolation}.test.ts`
- `test/support/render/goldens/render.json`
- `test/lint/test-code-isolation.test.ts`
- `docs/cycles/LM-023/verify.md` (tester)

Change:
- `eslint.config.js`: shared `TEST_CODE_ZONE` in a new `src/**, app/**` block and in the domain block's zones; a `test/support/render/**` block banning `Math.random`, `Date`, `crypto`, `performance`. Not a protected path.
- `scripts/export-check.mjs`: fail when a `.hbc` bundle contains the renderer sentinel. Not a protected path.

No `package.json`, Jest or tsconfig change (`test/**/*.test.ts` already runs in the `node` project; `tsconfig.test.json` already type-checks `test/**/*.ts`). No app or domain code changes.

## Data and API changes

None in the app. A new test-support API (above). No storage, schema or UI.

## Dependencies

None added. The PNG writer uses `node:zlib`; hashes use `node:crypto`. A pure-JS PNG package (`pngjs`, `fast-png`) was not needed: an encoder is short, and nothing here decodes PNG.

## Native changes

None. Test code only; no permission, config plugin or build profile change; no development build.

## Risks

- **Transcendental functions across Node versions.** `Math.sin`/`cos` are not specified bit for bit by ECMAScript; V8 uses a fixed fdlibm port, so they match across machines on one Node version, but a Node or V8 upgrade could change a last bit and flip a rounding, changing a hash. Mitigation: used only in setup, never per pixel; the golden failure names the fixture and stats; the fix is a reviewed regeneration. Same-seed determinism within one run (the AC) is unaffected.
- **Bundle sentinel relies on Hermes keeping string literals readable.** If the negative check in `verify.md` does not fail as expected, fall back to the lint guard plus a check of the exported source map's `sources` list, and tell the lead.
- **ESLint option replacement.** Adding a zone for `src/**` without adding it to the domain block would drop one zone for domain files. The isolation lint test covers a domain file and a UI file importing `test/`, and a domain file importing UI, so a mistake fails a test.
- **Renderer fidelity is not real paper.** The model is good enough to exercise the rules, not to set constants; LM-058/LM-071 use real scans for that. Renderer-only results must never be quoted as real-paper performance.
- **Golden churn.** Every visual change bumps `RENDERER_VERSION` and, later, every evaluation golden built on renders. Keeping each perturbation on its own PRNG fork limits the churn to what really changed.
- **Domain rule asks for fast-check for invariants.** Here property tests run over seeded random scenes from this item's own PRNG (50 seeds); that keeps the dependency count at zero and is reproducible. Noted, not a precedent.

## CI concurrency and ordering

Not applicable (no workflow changes; `pr-check` already runs `npm run verify`, which includes the new tests, the lint rules and the export check).

## Test plan

All tests run in the `node` Jest project and are type-checked by `tsconfig.test.json`. Local verification: `npm run verify` on WSL2 (includes `test:export`). No device, emulator, Maestro or iOS check: nothing here runs on a phone (C-12).

| Criterion / rule | Test (file) | Cases |
|---|---|---|
| **AC 1: same seed, same buffer byte for byte** | `render.test.ts` › determinism | A scene with every perturbation on (grain, gradient, soft and hard shadow, glare, blur, noise, lean, photo similarity with anisotropy and a 90° turn, every edit and mark kind, an erasure) rendered twice → `Buffer.compare` = 0. Rendered again inside `jest.isolateModules` (fresh module state) → identical. Seed + 1 → differs. Adding a `stray` mark leaves the grain field's pixels outside the strays unchanged (fork independence). 50 seeded random scenes, each rendered twice → identical. Cross-machine: `golden.test.ts` passing on WSL2 and in CI. |
| **AC 2: clean render's dark pixels within one stroke width** | `render.test.ts` › clean render | No grain, lighting, camera or edits; paper 235. Dark pixel = any channel < 235. For each dark pixel centre, `distanceToPolyline` to `truth.lines` ≤ stroke width (+ 1e-9). Cases: widths 1, 1.5, 3, 16 px and 0.012 R for R ∈ {0.08, 0.15, 0.25} × 1131; open and closed lines, circle, ellipse, partial arc, crossing lines; default `drawing` and a placed drawing (C, R, lean 7°) with a photo similarity (rotation 5°, scale 1.05) and a 180° turn. Property: 50 seeded random polylines, widths in [1, 20], darkness in [0.05, 1]. Non-vacuity: at every 1 px sample along each line, the nearest pixel is dark; on the centre line of a w ≥ 3 stroke the value equals `floor(235 × (1 − d) + 0.5)` (so `D_pm` is within ±5 of 1000·d). |
| **AC 3: outside the app's source, not in the bundle** | `test/lint/test-code-isolation.test.ts`; `npm run test:export` | Lint (with the repo config, as `domain-purity.test.ts`): importing `test/support/render` from `src/ui/foo.ts`, `app/foo.tsx` and `src/domain/foo.ts` → `import/no-restricted-paths`; a domain file importing `src/ui` still fails (zone composition kept); the same import from `test/foo.test.ts` is accepted. `Math.random` and `Date.now()` in `test/support/render/foo.ts` → rejected. Export check passes with the sentinel absent; the one-off negative run is recorded in `verify.md`. A test asserts no file under `src/` or `app/` names the path `test/support` (plain text scan, belt and braces). |
| Page format (R-EV-53, R-EV-55, R-CP-20) | `render.test.ts` › format | `data.length = width × height × 4`, every alpha 255, `Uint8Array`. `pageSize(210, 297, 'portrait')` = 1131 × 1600; Letter landscape = 1600 × 1236. A 90° turn swaps width and height and maps a known marked pixel exactly; 180° then 180° = identity. |
| Perturbation semantics | `perturbations.test.ts` | Grain σ 3: measured σ of a blank page's luma in [2.7, 3.3]; grain 0 → uniform. Grey-20 paper → every luma 20. Glare rect over 30 % of the interior with a large amount → that share at 255 (± 0.5 %). Gradient 1 → 0.5: paper luma at the two edges in ratio 0.5 ± 0.01. Hard shadow: an edge step within 1 px; soft shadow: ramp ≥ the requested width. Shift 0.04 R: `truth.lines` moved by 0.04 R along the normal (1e-9). Scale 1.1 of a circle: radius × 1.1. Drop: no dark pixel near the dropped line. Partial 0.6: kept arc length 0.6 ± one vertex. Passes 3 at 0.02 R: three truth polylines, darker where they overlap. Stray: count, total length within 1 %, every stray ≥ the min distance from the given lines. Hatch spacing 0.016 R, width 1.5 px: gaps ≥ 3 px. Patch 0.5 R × 0.5 R: `markAreas` within 1 % of (0.5 R)². Erase residual 0: no dark pixel inside the region. Blur: total darkness kept within 0.5 %. Lean 4°: `truth.placement.delta` = 4; photo similarity: `truth.placement` equals the composed values (1e-9), and `placeOnPage(truth.placement, q)` lands on the rendered line; anisotropy → `placement` null, `paperToPage` correct. |
| Seeded PRNG | `rng.test.ts` | Reference vector: state {1, 2, 3, 4} → first output 11520 (= rotl(2·5, 7)·9, checked by hand) and the next outputs from the reference C code, traced by hand and recorded in the test. Same seed → same 1000 draws; different seeds and forks differ; `float()` in [0, 1); `int(n)` in range, chi-square over 10 bins on 100 000 draws passes at p = 0.001; `normal()` mean within 0.01 and σ within 0.01 of 1 over 100 000 draws. |
| Geometry helpers | `geometry.test.ts` | Circle chord error ≤ 0.05 px at R = 10, 100, 400; `distanceToPolyline` on a segment's interior, ends and a closed seam; `shiftAlongNormal` on a circle = a circle of radius r ± shift; `partial` and `cutIntervals` lengths. |
| Rasterisation | `raster.test.ts` | Coverage profile across a horizontal 3 px stroke matches the formula; a polyline joint is not darker than the segments; two crossing lines are darker at the crossing (multiplicative); 4 × 4 fill of a half-pixel-aligned square gives exact area. |
| Golden tooling | `golden.test.ts` | The fixture set matches `goldens/render.json`. `checkGoldens` unit cases on a temp file: equal → pass; differing hash with the same version → fails naming the fixture and the bump; `UPDATE_GOLDENS=1` with a higher version → rewrites, sorted keys; with the same version → refuses. |
| Debug PNG | `png.test.ts` | Encode a 3 × 2 page: signature, IHDR fields, every chunk CRC valid, `zlib.inflateSync` of IDAT = filter bytes + pixels. `writeDebugPng` writes nothing without `RENDER_DEBUG=1`, and with it writes into a temp dir. |
| Performance | `render.test.ts` › timing (print only) | Times printed for a clean A4 and a full-perturbation A4; recorded in `verify.md` against the targets above. |
| Privacy, wording (C-07, C-08, C-09) | review | No network, no faces, no photos; no "AI", "smart" or "intelligent" in names or comments. |
