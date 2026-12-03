# Verification: LM-023

## Attempt 1 (2026-12-02)

### Sync

Worktree brought up to date with `origin/main` (LM-003 and LM-009 merged since): stash (`lm023-sync`, `-u`), `git fetch origin`, `git merge --ff-only origin/main`, stash apply, stash dropped, `npm ci`. No conflict. LM-023 does not touch `package.json`.

### Commands

| Command | Result |
|---|---|
| `node harness/scripts/deps-check.mjs` | pass: no denied dependencies |
| `npm run verify` (typecheck, lint, format:check, jest --ci, doctor, test:export) | pass, exit 0: 27 suites, 588 tests; Hermes bundle 2386 KiB, export check passed |
| `npm run harness:check` | pass: 118 tests, 0 failures; validate-config OK (7 agents, 35 rule IDs, 140 docs) |
| `npx jest test/support/render test/lint --ci` (twice) | pass both times: 10 suites, 133 tests |

### Criteria map

| Criterion | Test |
|---|---|
| AC 1: same seed, same buffer byte for byte | `test/support/render/render.test.ts` > determinism (every-perturbation scene twice, fresh module state, fork independence, 50 seeded random scenes); `golden.test.ts` (hashes match the stored goldens); `rng.test.ts` |
| AC 2: clean render's dark pixels within one stroke width | `render.test.ts` > clean render (widths, closed and open lines, placed drawing with photo similarity and 180 degree turn, 50 random polylines); `raster.test.ts`, `geometry.test.ts` |
| AC 3: renderer outside app source, not in the bundle | `test/lint/test-code-isolation.test.ts` (lint zones, plain-text scan of `src/` and `app/`); `test/support/render/isolation.test.ts`; `npm run test:export` (sentinel check, demonstrated below) |
| Plan: page format, R-CP-20 sizes, turns | `render.test.ts` > format |
| Plan: perturbation semantics | `perturbations.test.ts` |
| Plan: seeded PRNG, geometry, rasterisation | `rng.test.ts`, `geometry.test.ts`, `raster.test.ts` |
| Plan: golden tooling | `golden.test.ts` |
| Plan: debug PNG | `png.test.ts` |
| Plan: performance (print only) | `render.test.ts` > timing |

No criterion lacked a test; no tests were added by the tester.

### Independent checks

1. Determinism. The renderer suite ran twice; both runs passed against the stored `goldens/render.json` (unchanged, so the hashes are identical across runs). The same-process double render is covered by the determinism test (byte comparison, 0 differences).
2. Bundle check. With a temporary `import { RENDERER_SENTINEL } from '../test/support/render'` used in `app/index.tsx`, `npm run test:export` exited 1 with: `entry-0e91308d45b2769fe7b9d7ae30844e40.hbc contains the test renderer sentinel "loomisy-test-renderer": test code is in the production bundle`. After reverting, `app/` has no diff against `origin/main` and the check passes (Hermes bundle 2386 KiB).
3. Isolation lint. A non-test file under `src/ui/` importing `../../test/support/render` is rejected (`import/no-restricted-paths`, "test code never ships"); the alias form `@/../test/support/render` from `src/` is rejected too; `test/*.test.ts` importing it is accepted (no output).
4. Renderer lint block. In a non-test `test/support/render/*.ts` file, `Math.random` (`no-restricted-syntax`), `Date` and `performance` (`no-restricted-globals`) are each rejected. Temporary files were removed.
5. Timings (WSL2, three runs, informational, no assertion): clean A4 102, 77, 106 ms (target 300 ms); fully perturbed A4 956, 838, 1040 ms (target 1.5 s). Both within target. Whole renderer plus lint suites about 9 s (target 15 s for the renderer suite).
6. Clean clone. The files tracked in the worktree (`git ls-files`, plus `plan.md`) were copied to a scratch directory outside the repo; `npm ci` exit 0, `npm run verify` exit 0, 27 suites, 588 tests, export check passed with the same bundle hash as the worktree run.

### Can only be checked elsewhere

- The golden hashes depend on the Node/V8 maths library (risk noted in the plan); CI runs on its own Node version and is the cross-machine check.
- No emulator, Maestro or iOS check applies (test code only).

### Failures

None.

Result: PASS


## Attempt 2 (after fix round 1)

Fixes checked: R1/S-1 (test-code import policy), R2, S-2, R4, R5, R6, S-3. R3 and R7 are deferred (known limits, see review.md).

### Commands

| Command | Result |
|---|---|
| `npm run verify` | exit 0: lint, typecheck, format, 27 suites, expo-doctor 20/20, export check passed (Hermes bundle 2386 KiB) |
| `npx jest` | 27 suites passed, 604 tests passed (attempt 1: 588) |
| `node harness/scripts/deps-check.mjs` | exit 0: no denied dependencies |
| `npx jest test/lint` | 52 passed |
| `npx jest test/support/render/render.test.ts -t RangeError` | 18 passed |

### Fix to test map

| Fix | Test and result |
|---|---|
| R1/S-1 lint policy | `test/lint/test-code-isolation.test.ts`: `src/x.test.ts` importing `test/support/render` accepted; `src/domain/geometry/foo.test.ts` and `src/ui/screens/foo.test.ts` accepted; `test/foo.test.ts` accepted; `app/foo.test.tsx` rejected (`import/no-restricted-paths`); non-test `src/ui`, `src/domain` files and `app/foo.tsx` rejected; the domain-to-UI zone still fails |
| R1 text scan | `isolation.test.ts`: scans `src/` and `app/`, skips only files under `src/` matching `*.test.*` (`app/` test files are scanned); no offenders |
| R2 sentinel match | `isolation.test.ts`: `scripts/export-check.mjs` contains the exact quoted `RENDERER_SENTINEL`; the real bundle check passes |
| S-2 documented | Comment only; the lint zone and text scan cover other modules (no behaviour to test) |
| R4 / R5 RangeError | `render.test.ts` "throws a RangeError for %s": 18 cases (zero gradient direction, zero half-plane normal, zero or negative glare radii, passes.count 0 and 1.5, erase.residual out of range, shadow strength above 1, partial.fraction above 1, blur sigma 0.3, polygon shadow edge 0.5, plus the earlier NaN, width, darkness, size, unknown target, infinite value); boundary values (blur sigma 0 and 0.6) still render |
| R6 kept with comment | No behaviour change; edits suite passes |
| S-3 temp dirs | `golden.test.ts` and `png.test.ts` pass; cleanup is in the test code |

### Golden unchanged

`test/support/render/goldens/render.json` is new in this branch (not in HEAD, so a diff against HEAD shows only an addition). Instead, `git diff --quiet -- <path>` (working tree against the staged version) exits 0: the file is byte-identical to the staged version, so no golden was rewritten by the fixes. The golden suite passes against it.

### Can only be checked elsewhere

Unchanged from attempt 1: golden hashes depend on the Node/V8 maths library; CI is the cross-machine check. No emulator, Maestro or iOS check applies.

### Failures

None. No tests were added by the tester.

Result: PASS
