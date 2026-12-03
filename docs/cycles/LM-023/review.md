# Review: LM-023

`reviewer` and `security-reviewer` on the first implementation. Neither raised a blocking finding. One fix round applied the non-blocking fixes that do not change a stored golden; two that would (R3, R7) are deferred as known limits.

## Findings

| ID | Severity | Category | Location | Scenario | Lead verification | Outcome |
|---|---|---|---|---|---|---|
| R1 | non-blocking | correctness | `isolation.test.ts` vs `eslint.config.js` | Lint allowed `src/**/*.test.*` to import `test/support`, but the text scan rejected it: the two guards contradicted each other, and LM-013/LM-018 add such imports | Confirmed by reading both | fixed: one policy. Tests under `src/` and `test/` may import `test/support`; app code and everything under `app/` may not. The scan skips `src/**/*.test.*` |
| S-1 | non-blocking | security | `eslint.config.js` | The test-file exemption also covered `app/`, which Expo Router bundles as routes | Confirmed (`EXPO_ROUTER_CTX_IGNORE` skips only `+api`, `+html`, `+native-intent`) | fixed: `app/**` has no exemption; lint test added |
| R2 | non-blocking | correctness | `scripts/export-check.mjs`, `render.ts` | The sentinel string was copied by hand, unchecked | — | fixed: `isolation.test.ts` asserts the script holds the exported value |
| S-2 | non-blocking | security | `render.ts`, `export-check.mjs` | The sentinel only catches bundling through `render()`/`index` | — | fixed: documented; the lint zone and the text scan guard the other modules |
| R3 | non-blocking | correctness | `lighting.ts`, `geometry.ts` | `Math.hypot` per pixel and `acos` in `vertexCount` are not guaranteed bit-identical across V8 versions; `.nvmrc` pins only Node 26 | — | deferred: changing it rewrites goldens. Known limit: goldens are tied to Node 26's V8; a mismatch after a Node update means re-baselining with a version bump |
| R4 | non-blocking | correctness | `render.ts` `validate` | Zero vectors, zero glare radii and out-of-range counts and fractions rendered silently (NaN → black) | — | fixed: `RangeError` for each, one test per case |
| R5 | non-blocking | correctness | `camera.ts`, `lighting.ts` | Blur sigma below about 0.6 did nothing, silently | — | fixed: `blurSigma` in (0, 0.6) and shadow `edge` in (0, 1.2) rejected |
| R6 | non-blocking | simplification | `edits.ts` | Duplicate-id check unreachable through `render()` | — | kept with a comment: `applyEdits` can be called on its own |
| R7 | non-blocking | correctness | `edits.ts` | The jitter fork label uses the edit index, so inserting an edit churns later goldens | — | deferred: changing it rewrites goldens; revisit with the next golden version |
| S-3 | non-blocking | security | `golden.test.ts`, `png.test.ts` | Temp dirs left behind | — | fixed: removed after use |

Checked and fine:
- **Determinism:** no clock, randomness or module state; the RNG is used only through forks.
- **Maths:** xoshiro128** and the hashes; affine and turn maths; truth placement; raster coverage and fill; box blur.
- **Goldens:** the refusal to rewrite without a version bump.
- **PNG:** debug output only, outside the repo.
- **Export check:** `execFileSync` with no shell; the temp directory is cleaned up.
- **Policy and dependencies:** C-09 (all images generated; no faces; nothing copied); no new dependencies; no secrets, paths or wording issues.

## Summary
Blocking found: 0
Blocking fixed: 0
Blocking waived: 0
Blocking open: 0
Non-blocking: 10
