# Verification: LM-001

Tester run on 2026-12-02, worktree `.worktrees/feat-15-app-scaffold` (branch `feat/15-app-scaffold`), Node 26, independent of the implementer.

## Attempt 1

### Commands and results

| Command | Result |
|---|---|
| `npm run typecheck` (`tsc --noEmit`) | pass |
| `npm run lint` (`eslint . --max-warnings=0`) | pass, 0 problems |
| `npm run format:check` | pass |
| `npm run test -- --ci` | pass: 5 suites, 40 tests (2 Jest projects, `node` and `app`) |
| `npm run doctor` (`expo-doctor` 1.21.9) | pass: 20/20 checks, no issues (network available) |
| `npm run test:export` | pass: Hermes bundle `entry-<hash>.hbc` 2386 KiB, `metadata.json` present, temp dir removed |
| `npm run verify` (all of the above in one run) | exit 0 |
| `npm run harness:check` | pass: 112 harness tests, validate-config OK (7 agents, 33 rule IDs, 123 docs) |
| `npx expo install --check` | "Dependencies are up to date" |

Tests added by the tester: `test/lint/domain-purity-cases.test.ts` (17 cases, see below). Before it the suite was 4 suites / 23 tests; after, 5 suites / 40 tests. No production code changed.

### Negative checks (acceptance: fails on a type error, a lint error, a failing test)

Each file was injected alone, `npm run verify` run, the file removed. After all three, `git status --porcelain`, `git diff` (hash) and an md5 listing of `src app test scripts` were identical to before.

| Injected | Exit | Failed at | Exact error |
|---|---|---|---|
| `src/domain/math/__neg_type.ts`: `export const bad: number = 'x';` | non-zero | `typecheck` | `error TS2322: Type 'string' is not assignable to type 'number'.` |
| `src/domain/math/__neg_lint.ts`: `export const d = Date.now();` | non-zero | `lint` | `Unexpected use of 'Date'. src/domain is pure (R-DET-1): no clock; inject time as an argument  no-restricted-globals` (1 error) |
| `src/domain/math/__neg.test.ts`: `expect(1).toBe(2)` | non-zero | `test` (Jest) | `FAIL node src/domain/math/__neg.test.ts`, `Expected: 2 / Received: 1`, `Tests: 1 failed, 40 passed` |

Note: a first attempt at the failing test was not Prettier-formatted, so it stopped at `format:check` instead (which also shows that step works); it was redone formatted and reached Jest. Later steps (`doctor`, `test:export`) did not run after each failure, as designed.

### Clean clone

Copied exactly 191 files (`git ls-files -c -o --exclude-standard`, so tracked plus the untracked files the PR will add; no `node_modules`, no generated dirs; no `.git`) into a scratch directory outside the repo. `npm ci`: exit 0 (warnings only: deprecated transitive `glob`/`inflight`, one install script not yet allowed for `@parcel/watcher`). `npm run verify`: exit 0, 5 suites / 40 tests, doctor 20/20, export check passed, same bundle hash as in the worktree.

### Criteria map

| Criterion | Test or check | Status |
|---|---|---|
| `verify` passes on a clean clone after `npm ci` | clean-clone run above | pass |
| `verify` fails on a type error / lint error / failing test | negative checks above | pass (shown) |
| Purity rule rejects a fixture importing React or using `Date`, accepts a pure one | `test/lint/domain-purity.test.ts`: "accepts a pure domain file", "rejects impure-react.ts", "rejects impure-date.ts", plus intl, random, escape, io, "does not apply outside src/domain" | pass (8 tests) |
| R-DET-1 one case per forbidden thing | new `test/lint/domain-purity-cases.test.ts`: react, react-native, Node built-in, `@/` alias, relative import leaving domain, `new Date()`, `Date.now()`, `Intl`, `Math.random()`, `fetch`, `console`, `process`, `setTimeout`, `performance.now()`, `require()`, dynamic `import()`; accepts relative in-domain import and `Math.max` | pass (17 tests); the old `impure-io` test only checked three rule IDs together, the new file checks each alone |
| `npm run harness:check` still passes | run above | pass |
| Static app-config test: application ID, minSdkVersion 29, portrait, allowBackup false, no hasFragileUserData | `test/app-config.test.ts`: "sets the application ID" (`io.github.jcarva.loomisy`), "locks the orientation to portrait", "turns Android backup off", "sets minSdkVersion 29 through expo-build-properties", "never sets hasFragileUserData", and on the introspected native config: allowBackup `false` and no `hasFragileUserData`, main activity `screenOrientation=portrait`, `android.minSdkVersion=29`; plus `eas.json` three profiles and development client only in `development` | pass (10 tests) |
| Manual: development build on the user's phone opens the placeholder route, JS served from this machine | `docs/dev-setup.md` exists (one-time, each session, tunnel fallback, optional) | **pending - user** |
| Plan: Node pinned (Q-2) | `.nvmrc`, `engines` in `package.json` | present |
| Plan: sample unit and component tests | `src/domain/math/clamp.test.ts`, `src/ui/screens/PlaceholderScreen.test.tsx` | pass |
| Plan: Hermes asserted | `scripts/export-check.mjs` checks a `.hbc` bundle | pass |
| Plan: `typecheck` works on a clean clone without `expo start` | clean-clone run | pass |

### Deviations noted (implementer's), and their effect on acceptance

- `react-dom` override (`19.3.0`) in `package.json`: peer-resolution workaround, no web target. No criterion affected. Security reviewer may look at it.
- `tsconfig.json` `types: ["jest", "node"]` and `@types/node`: needed so tests typecheck. `@types/node` is a dev dependency, not used by the domain (the purity rule still blocks Node imports). No criterion affected.
- Dev packages added with `npm install -D` instead of `npx expo install`; `npx expo install --check` and `expo-doctor` report everything aligned. No criterion affected.
- Inline flex style in `PlaceholderScreen`: matches the plan's "no colours or font sizes" (layout only). A later no-literal or style rule (LM-002, LM-004) may flag it. No criterion affected.
- Extra devDependencies `@react-native/jest-preset` and `test-renderer` are required peers of `jest-expo` / RNTL per the plan. No criterion affected.

### What only CI can check

CI workflows do not exist yet (LM-005, LM-006): the clean-clone run here is a local stand-in (no `.git` directory, same Node 26 and npm as this machine). A real CI run on a fresh runner, and the harness job on this PR, are still open.

### What only the user can check

The manual criterion: create the free Expo account, `eas init`, `eas build --profile development --platform android`, install the APK on the phone, run `npm start` here, and open the placeholder route ("Loomisy" header) with JS served from this machine, following `docs/dev-setup.md`. Agents do not run EAS commands. **Pending - user. Not marked passed.** The item can be reviewed, but this acceptance criterion stays open until the user records it.

### Offline `expo-doctor`

Not tested: the network was available, so the offline behaviour the plan asked to record was not observed here.

### Verdict

All automated criteria pass. The manual device criterion is open (pending - user), so the item can be reviewed but is not fully accepted until the user records that check. Result below covers the automated checks only.

Attempt 1 result: PASS

## Fix round 1

Re-run 2026-12-02 after the implementer's changes (stricter purity rule, split tsconfig, merged purity test, permission assertions, doc fixes).

### Commands and results

| Command | Result |
|---|---|
| `npm run typecheck` (`tsc --noEmit && tsc --noEmit -p tsconfig.test.json`) | pass |
| `npm run lint` | pass |
| `npm run format:check` | pass |
| `npm run test -- --ci` | pass: 4 suites, 55 tests |
| `npm run doctor` | pass: 20/20 |
| `npm run test:export` | pass: Hermes `.hbc` 2386 KiB (now checked by magic number) |
| `npm run verify` | exit 0 |
| `npm run harness:check` | pass: 112 tests, validate-config OK |
| `npx expo install --check` | up to date |

### Negative checks

Each injected alone, then removed; `git status`, `git diff` hash and the checksum of `src app test scripts` identical to before.

| Injected | Exit | Failed at | Error |
|---|---|---|---|
| `src/domain/math/__neg_type.ts`: `const bad: number = 'x'` | 2 | typecheck (main project) | `TS2322` |
| `test/__neg_t.ts`: same type error | 2 | typecheck (test project, new `tsconfig.test.json`) | `TS2322` |
| `src/domain/math/__neg_lint.ts`: `Math['random']()` (a bypass closed this round) | 1 | lint | `no computed access on Math (Math['random']) ... no-restricted-syntax` |
| `src/domain/math/__neg.test.ts`: `expect(1).toBe(2)` | 1 | Jest | `Expected: 2 / Received: 1`, `1 failed, 55 passed` |

### Clean clone

184 files (`git ls-files -c -o --exclude-standard`) copied outside the repo, no `node_modules`, no `.git`. `npm ci` exit 0; `npm run verify` exit 0 (4 suites, 55 tests, doctor 20/20, export passed).

### Coverage of the merged purity test

My earlier `domain-purity-cases.test.ts` and the fixtures directory are gone. Every case is still covered in `test/lint/domain-purity.test.ts`: accepted (relative in-domain import and `Math` functions; outside `src/domain`; test file allowed), and rejected: react, react-native, Node built-in, `@/` alias, relative import leaving the domain, `new Date()`, `Date.now()`, `Intl`, `fetch`, `console`, `process`, `setTimeout`, `performance.now()`, `Math.random()`, `require()`, dynamic `import()`. New in this round: `Math['random']`, destructuring and aliasing `Math`, `global`/`globalThis`, `self`, `eval`, `new Function`, `Temporal`, `setImmediate`, `queueMicrotask`, `Buffer`, `__dirname`, `__filename`, JSX element and fragment, and `.js`, `.mjs`, `.cjs`, `.jsx` files. The "pure" and "React or Date" fixture criterion is met by the accepted case and the react/Date cases. No gap found.

### Criteria status

All as in attempt 1: verify on a clean clone passes and fails on each injected error; purity rule accepts pure and rejects React and `Date`; `harness:check` passes; app-config test passes (the implementer extended it with the permission set, not re-audited line by line here beyond it passing). Manual device criterion: **pending - user**, not marked passed. CI-only and user-only items are unchanged from attempt 1.
Round 1 result: PASS

## Fix round 2

Re-run 2026-12-02 on the uncommitted changes after the first three commits (PR #16).

### Defect (found during the manual device step)

`eas.json` had `cli.version ">= 28.0.0"`. `eas-cli` 28.0.0 does not exist (latest is 27.11.0), so the user's `eas build` refused to run. The plan had the same wrong number; no automated check could see it, because `verify` never runs the EAS CLI and the `eas.json` test only checks the profiles.

### Fix (uncommitted)

- `eas.json`: `cli.version` changed to `">= 27.11.0"`.
- `docs/cycles/LM-001/plan.md`: the version number corrected, with a note.
- `app.json`: written by the user's `eas init --id` (`owner`, `extra.eas.projectId`, `extra.router.asyncRoutes.web: true`), then `npm run format`.

### Results

| Command | Result |
|---|---|
| `npm run verify` | exit 0: 4 suites, 55 tests, `format:check` passes (including `app.json`), doctor 20/20, Hermes export passed |
| `npm run harness:check` | pass: 112 tests, validate-config OK |
| `test/app-config.test.ts` | 11/11 pass with the `eas init` changes: application ID, minSdkVersion 29, portrait, allowBackup false, no `hasFragileUserData`, permission sets, `eas.json` profiles |

Gap: no test checks that `cli.version` is a real `eas-cli` release (it needs the network or the EAS CLI), so this defect class is caught only by running `eas build`. Not added.

### Manual device check

Still **pending - user**: the user must now run `eas build --profile development --platform android` with the fixed `eas.json`, install the APK, and open the placeholder route with JS served from this machine. Not marked passed.
Round 2 result: PASS

## Manual device check (recorded 2026-12-02, reported by the user)

Status: **PASS**. This is the user's report, relayed by the lead; the tester did not run it (no phone, no EAS commands).

- Built the development build with `eas build --profile development --platform android` (EAS project `@decarvalhojaelson/loomisy`) and installed it on their Android phone.
- Ran `npm start` on this machine (WSL2 mirrored networking, Hyper-V firewall rule for port 8081 limited to `192.168.0.0/24`), opened the development build and scanned the QR code.
- The placeholder screen "Loomisy" loaded. The lead saw a screenshot: placeholder text centred, development menu button visible.
- Live-edit proof: the user changed the placeholder text in `src/ui/screens/PlaceholderScreen.tsx`, the phone updated by itself (Fast Refresh), and the user reverted the change. The lead confirmed the file is unchanged in git.
- Phone model and Android version: not recorded yet (LM-010 names the reference phone).

### Observation (not a failed criterion)

`npm start` (Expo CLI) rewrote `tsconfig.json`: it removed the `.expo/types/**/*.ts` and `expo-env.d.ts` include entries (typed routes are off and `expo-env.d.ts` does not exist) and expanded the formatting. The lead restored the committed file. Handed to LM-002 as R19: make `tsconfig.json` match what Expo writes, so `npm start` does not modify it.

## Final status

Every acceptance criterion of LM-001 is met: clean-clone verify and the three negative checks, purity rule, `harness:check`, the app-config static test, and the manual device check. CI-only item unchanged: the workflows (LM-005, LM-006) do not exist yet, so a run on a fresh CI runner is still open.

Result: PASS
