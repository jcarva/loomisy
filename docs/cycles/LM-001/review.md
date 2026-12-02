# Review: LM-001

Two rounds. Round 1: `reviewer` (R1–R12) and `security-reviewer` (SR-1–SR-5) on the first implementation. Round 2: both re-checked fix round 1 (R13–R16, SR-6 new). Neither reviewer marked anything blocking; the lead raised R1–R3 to blocking because they defeat the domain-purity guardrail that this item must deliver (R-DET-1, AC-CX-15, AC-GM-26, AC-CP-41, AC-EV-40).

## Findings

| ID | Severity | Category | Location | Scenario | Lead verification | Outcome |
|---|---|---|---|---|---|---|
| R1 | blocking (raised by lead) | correctness | `eslint.config.js` domain block | `Math['random']()`, `const { random } = Math`, `global.Date.now()`, `eval`, `new Function`, `Temporal` lint clean in `src/domain` | Probed with `npx eslint --stdin` at `src/domain/geometry/probe.ts`: `Math['random']()` and `global.Date.now()` exited 0 | fixed (fix round 1): more restricted globals; Math computed and non-member selectors; re-probed: all exit 1, `Math.max` still allowed |
| R2 | blocking (raised by lead) | correctness | `eslint.config.js` domain block | JSX in `src/domain` pulls in React through the automatic runtime | Probed `<></>` at `probe.tsx`: exit 0 | fixed: `JSXElement, JSXFragment` selectors; re-probed: exit 1 |
| R3 | blocking (raised by lead) | correctness | `eslint.config.js` domain block | A `.js` file in `src/domain` with `Date.now()` lints clean and can be imported | Probed at `probe.js`: exit 0 | fixed: block covers ts, tsx, js, jsx, mjs, cjs; re-probed: exit 1 |
| R4 | non-blocking | convention | `tsconfig.json` | jest and node types applied to app code | — | fixed: `tsconfig.test.json`; typecheck runs both |
| R5 | non-blocking | correctness | `docs/dev-setup.md` | `eas init` rewrites `app.json` and breaks `format:check` | — | fixed: `format` script and a step after `eas init` |
| R6 | non-blocking | correctness | `docs/dev-setup.md` | Wording said EAS uploads only tracked files | — | fixed: accurate wording, clean-tree advice |
| R7 | non-blocking | simplification | purity tests | Two test files and a fixture folder duplicated cases | — | fixed: one test file, inline sources |
| R8 | non-blocking | dod | purity tests | Test-file exclusion untested | — | fixed: allowed `foo.test.ts` and blocked `foo.ts` twin |
| R9 | non-blocking | convention | `eslint.config.js` | Later restricted-* options could silently override the purity ones | — | fixed: composition comment; LM-002 hand-off |
| R10 | non-blocking | correctness | `scripts/export-check.mjs` | Hermes checked by extension only | — | fixed: magic-number check (SIGINT temp-dir leak accepted) |
| R11 | non-blocking | convention | `package.json` overrides | Literal `react-dom` pin would drift from `react` | — | fixed: `"$react"` |
| R12 | non-blocking | performance | `test/app-config.test.ts` | `npx` under a 60 s timeout could flake | — | fixed: local CLI, 120 s |
| R13 | non-blocking | correctness | `eslint.config.js:97` | Math selector false-positives on `{ Math: 1 }` and `typeof Math` | — | open → hand-off to LM-002 |
| R14 | non-blocking | correctness | `eslint.config.js:7-35` | `__DEV__`, `requestIdleCallback`, `cancelAnimationFrame`, `WeakRef`, `FinalizationRegistry` not restricted | — | open → hand-off to LM-002 |
| R15 | non-blocking | dod | `app.json` vs `plan.md` | Blocked permissions are a native change the plan didn't list | Lead: change is sound (C-07, privacy R-PV-7; design-system DQ-7 no haptics, so VIBRATE blocked); test pins requested = INTERNET, removed = 4 | recorded here: the four `blockedPermissions` (SYSTEM_ALERT_WINDOW, VIBRATE, READ/WRITE_EXTERNAL_STORAGE) are accepted by the lead on the security reviewer's finding SR-1; a later haptics item must remove VIBRATE and update the exact-set test; the merged-manifest check stays with LM-040 |
| R16 | non-blocking | convention | `tsconfig.json` | Editors open test files without the test tsconfig | — | open → hand-off to LM-002 |
| SR-1 | non-blocking | native | `app.json` | Base template kept storage, overlay and vibrate permissions | — | fixed: `blockedPermissions` plus exact-set test |
| SR-2 | non-blocking | security | `docs/dev-setup.md` | Firewall rule open to any remote address, no removal step | — | fixed: subnet-limited rule, removal command, trusted-network sentence |
| SR-3 | non-blocking | dependency | `npm audit` | 20 moderate advisories in transitive minimatch/glob (dev and build tooling only; no fix within SDK 58) | — | accepted: recorded in the PR's known differences; re-check on the next Expo or Jest upgrade |
| SR-4 | non-blocking | dependency | `package.json` overrides | `react-dom` override unexplained | — | fixed via R11; reason recorded in the PR |
| SR-5 | non-blocking | dependency | `@parcel/watcher` | Install script not allow-listed | — | accepted: warning is expected; prebuilt binaries are used |
| SR-6 | non-blocking | security | `docs/dev-setup.md:11` | `.easignore` would replace `.gitignore` for EAS uploads | — | open → hand-off to LM-002 (docs line) |
| R17 | non-blocking | simplification | `app.json` `extra.router.asyncRoutes.web` | Written back by `eas init` from expo-router's plugin default; web-only, no effect on Android/iOS | Reviewer traced it to `withRouter.js` `normalizeAsyncRoutesProp`; build output is the same with or without it | kept, noted here (a later `app.json` writer would add it back) |
| R18 | non-blocking | dod | `test/app-config.test.ts` | Nothing pins `extra.eas.projectId`; a re-run `eas init` could silently link another EAS project | — | open → hand-off to LM-002 |
| R19 | non-blocking | convention | `tsconfig.json` | `npm start` (Expo CLI) rewrites `tsconfig.json`: drops the `.expo/types` and `expo-env.d.ts` include entries (typed routes off, file absent) and reformats it | Lead saw the diff after the user's device check and restored the committed file | open → hand-off to LM-002 (make `tsconfig.json` match what Expo writes) |

Fix round 2 (2026-12-02): the manual device step found that `eas.json` required eas-cli `>= 28.0.0`, a version that does not exist (latest is 27.11.0), so `eas build` refused to run. Fixed to `>= 27.11.0`; plan corrected; re-verified (PASS) and re-reviewed (no blocking). `owner: "decarvalhojaelson"` and the project ID in `app.json` are kept by the user's decision at the plan gate (2026-12-02); neither is a secret.

Hand-off to LM-002: R13, R14, R16, R18, R19 and SR-6 are added to its scope note when that cycle starts.

## Summary
Blocking found: 3
Blocking fixed: 3
Blocking waived: 0
Blocking open: 0
Non-blocking: 22
