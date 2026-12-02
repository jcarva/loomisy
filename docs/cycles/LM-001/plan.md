# Plan: LM-001 App scaffold and local verify

- Issue: #15 · Branch: `feat/15-app-scaffold` · Size: L
- Written 2026-12-02 by the architect, against the worktree at `origin/main` 36ab57c (no app yet: `package.json` has only the `harness:*` scripts, no dependencies, no lockfile).

## Scope

Restated from [LM-001](../../backlog/LM-001-app-scaffold.md):

- An Expo app (managed, Continuous Native Generation, New Architecture, Hermes) next to the harness, application ID `io.github.jcarva.loomisy`.
- `eas.json` with `development`, `fixture` (placeholder) and `production` profiles.
- TypeScript strict; Expo Router with one placeholder route; the `src/` layout.
- Jest (`jest-expo`) with React Native Testing Library: one unit test, one component test.
- ESLint (flat config) and Prettier, with the **domain-purity rule** for `src/domain/`.
- `npm run verify` (types, lint, format, tests, `expo-doctor`, bundle export). `npm run harness:check` keeps working.
- `.nvmrc` (answers Q-2).
- App config: `minSdkVersion` 29, one portrait lock, `allowBackup: false`, no `hasFragileUserData`, with a static test.
- The device route documented in `docs/dev-setup.md`, and the user's manual check on the phone.
- The architect sign-off on product §17 item 2 (below).

**Not done here:** other spec lint rules (LM-002), translations (LM-003), tokens and theme (LM-004), CI workflows (LM-005, LM-006), backup rules plugin, recents setting and the merged-manifest check (LM-040), the fixture profile's content (LM-059), icon and splash (LM-046), system bars, edge-to-edge and dark mode setup (LM-042), any library ADR-0002 lists but this item does not need (Zustand, zod, MMKV, FlashList, Reanimated, Skia, i18next, Maestro, Storybook: each confirmed by the item that first installs it).

## Versions (checked 2026-12-02 on npm and docs.expo.dev, not recalled)

| Package | Version | Licence | Source of the check |
|---|---|---|---|
| `expo` | SDK 58, `~58.1.1` (`latest`; SDK 58.0.0 published 2026-09-29) | MIT | `npm view expo dist-tags`; Expo SDK table |
| `react-native` | `0.88.1` | MIT | `expo@58.1.1/bundledNativeModules.json`, `npm view react-native` |
| `react` | `19.3.0` | MIT | bundledNativeModules |
| `expo-router` | `~58.0.34` | MIT | bundledNativeModules, `npm view expo-router dist-tags` |
| `expo-dev-client` | `~58.0.22` | MIT | bundledNativeModules |
| `expo-build-properties` | `~58.0.12` | MIT | bundledNativeModules |
| `expo-constants`, `expo-linking`, `react-native-screens`, `react-native-safe-area-context` (Expo Router peers) | `~58.0.16`, `~58.0.17`, `~4.30.1`, `~5.11.1` | MIT | bundledNativeModules |
| `jest-expo` | `~58.0.16` (peers: `jest` ^29 or ^30, `@react-native/jest-preset` ^0.88.1; uses `test-renderer` 1.3) | MIT | `npm view jest-expo@58` |
| `jest` / `@types/jest` | `^30.5.2` / `^30.0.0` | MIT | `npm view` |
| `@testing-library/react-native` | `^14.1.1` (peers: react ≥ 19, RN ≥ 0.78, `test-renderer` ^1) | MIT | `npm view` |
| `typescript` | `~6.0.3` (what Expo's SDK 58 default template uses) | Apache-2.0 | `npm view expo-template-default@58` |
| `@types/react` | `~19.3.0` | MIT | same template |
| `eslint` | `^9.39.5` | MIT | see note |
| `eslint-config-expo` | `~58.0.4` (flat config at `eslint-config-expo/flat`) | MIT | bundledNativeModules |
| `eslint-config-prettier` | `^10.1.9` | MIT | `npm view` |
| `prettier` | `^3.10.1` | MIT | `npm view` |
| `expo-doctor` | `1.21.9`, as a pinned dev dependency | MIT | `npm view` |

Notes:
- **ESLint 9, not 10.** ESLint 10.16 is `latest`, but `eslint-config-expo` brings `eslint-plugin-react` (peer `eslint` up to `^9.7`) and `eslint-plugin-import` (up to `^9`). Stay on 9 until both accept 10.
- **TypeScript 6.0, not 7.** TypeScript 7.0.2 is `latest`, but `@typescript-eslint/parser` 8.74 accepts `typescript <6.1.0`, and Expo's template pins `~6.0.3`.
- **New Architecture:** mandatory since SDK 55; the `newArchEnabled` key was removed. Nothing to set. Every library added later must support it anyway (it is the only architecture).
- **Hermes:** the default engine; the bundle export check below asserts a Hermes bytecode (`.hbc`) bundle, so "Hermes" is tested, not assumed.
- `expo-dev-client` and `expo-build-properties` are Expo modules (New Architecture, SDK 58). `expo-dev-client` is the reason a **development build** is needed (it is the route anyway, ADR-0002). `expo-build-properties` is a config plugin only.
- SDK 58 changes that matter here: React Native's strict TypeScript API is the default (no deep `react-native/Libraries/*` imports); R8 is on in release builds (production only, LM-068 concern); the new tunnel needs `expo login`.

**The implementer confirms**, and records in `verify.md`: install with `npx expo install` (Expo picks the SDK-matched versions; where it does not know a package, use the version above); then `npx expo install --check` reports nothing to fix; `npm ls` shows no peer conflicts. If any version above has moved within its range, the installed one wins; a move outside the range comes back to the architect.

## Node version (Q-2)

`.nvmrc` = `26`.

- Expo SDK 58 tooling supports Node `^22.13 || ^24.3 || ≥ 26` (`expo@58.1.1` `engines`, SDK 58 changelog); React Native 0.88 the same. Odd releases are unsupported.
- Node 26 is the current LTS line, it is what this machine runs (v26.13.0, npm 11.20.0), and **`.github/workflows/harness.yml` already pins `node-version: 26`** in both jobs. One version for the harness and the app; **no harness PR is needed**. (Optional, lead's choice: a later harness PR may switch those jobs to `node-version-file: .nvmrc`; LM-005's app job should use `.nvmrc` from the start.)
- `package.json` gets `"engines": { "node": "^26.0.0" }` as documentation (npm only warns).

## Approach

### Layout

| Path | What | Created by |
|---|---|---|
| `app/` | Expo Router routes only: `_layout.tsx` (a `Stack` with no header) and `index.tsx` (renders the placeholder screen). No tests in `app/`: Expo Router would treat them as routes. | LM-001 |
| `src/domain/` | Pure TypeScript: no React, no I/O, no clock, no randomness, imports only from `src/domain/`. Sample: `src/domain/math/clamp.ts`. | LM-001 |
| `src/ui/` | Screens and components (`src/ui/screens/PlaceholderScreen.tsx`); later `src/ui/theme/` for the tokens module (LM-004 decides the file). | LM-001 |
| `src/platform/` | Adapters for native libraries (ADR-0003). | First adapter item |
| `src/i18n/` | Translation setup. | LM-003 |
| `test/` | Cross-cutting tests (app config, lint rules) and, later, `test/fixtures/` (app-domain rules). | LM-001 |
| `scripts/` | App tooling scripts (not `harness/scripts/`). | LM-001 |

Import alias `@/*` → `src/*` (tsconfig `paths`, which Metro reads; Jest gets a matching `moduleNameMapper`). The domain may not use it (rule below).

### App config: `app.json` (not `app.config.ts`)

Static JSON: `eas init` can write `extra.eas.projectId` into it (with a dynamic config it only prints instructions), the static test reads it the same way Expo does, and nothing needs to be computed. Rejected `app.config.ts`: no dynamic value to compute yet; revisit when one appears (for example the fixture profile in LM-059).

Content (keys that matter):

- `name` "Loomisy", `slug` "loomisy", `version` "0.1.0", `scheme` "loomisy" (Expo Router needs a scheme for links; the route allow-list is LM-047), `platforms` `["android", "ios"]` (no web: no `react-dom` / `react-native-web`).
- `orientation` `"portrait"`: the single portrait lock (R-PR-77).
- `android.package` `io.github.jcarva.loomisy`; `android.allowBackup` `false` (R-CP-53, R-PV-21); no `hasFragileUserData` anywhere (R-CP-52; Android's default is off).
- `ios.bundleIdentifier` `io.github.jcarva.loomisy`: same ID on both platforms now, so the iOS route (LM-062) does not have to rename anything. No iOS build happens in this item.
- `plugins`: `"expo-router"`, `["expo-build-properties", { "android": { "minSdkVersion": 29 } }]`, plus any plugin entry `npx expo install` adds for `expo-dev-client`.
- No permissions added; no `userInterfaceStyle`, icon, splash or system-bar settings (LM-042, LM-046). `extra.eas.projectId` and `owner` arrive when the user runs `eas init`.

### `eas.json`

```json
{
  "cli": { "version": ">= 27.11.0", "appVersionSource": "remote" },
  "build": {
    "development": { "developmentClient": true, "distribution": "internal", "android": { "buildType": "apk" } },
    "fixture": { "distribution": "internal", "android": { "buildType": "apk" } },
    "production": { "autoIncrement": true }
  }
}
```

- `development`: the development client as an installable APK (the user's phone route).
- `fixture`: a placeholder, a standalone internal APK with no fixture code yet; LM-059 adds the fixture flag and adapters. Using it before LM-059 builds the ordinary app.
- `production`: only the user runs it (B10, native.md). `eas-cli` latest is 27.11.0 (corrected 2026-12-02 in fix round 2: the plan first said 28.0.0, which does not exist, and `eas build` refused to run).
- No `preview` profile: native.md mentions it for agents and CI; the item asks for three profiles, and LM-006 adds what CI needs.

### TypeScript

`tsconfig.json` extends `expo/tsconfig.base`, `"strict": true`, `paths` for `@/*`, includes `**/*.ts`, `**/*.tsx`, `.expo/types/**/*.ts`, `expo-env.d.ts`; excludes `harness/`, `.worktrees/`, `node_modules/`, `test/lint/fixtures/`. Typed routes stay off for now: their types are generated by `expo start`, so `tsc` on a clean clone would see different files. `npm run typecheck` must pass on a clean clone without running `expo start` (checked in the test plan). Rejected `noUncheckedIndexedAccess`: heavy friction on typed-array pixel code in the domain for little gain.

### Tests: Jest with two projects

`jest.config.js`:

- project **`node`**: preset `jest-expo/node`, `testEnvironment: node`, matches `src/domain/**/*.test.ts` and `test/**/*.test.ts`. Domain tests running without React Native mocks also show the domain needs none.
- project **`app`**: preset `jest-expo`, matches `src/**/*.test.ts?(x)` except `src/domain/`.
- Both map `^@/(.*)$` to `<rootDir>/src/$1`.

Implementer confirms `jest-expo/node` exists in 58.0.16; if it does not, the `node` project uses `testEnvironment: node` with `babel-jest`. Add `babel.config.js` (`babel-preset-expo` only) **only if** Jest cannot transform TypeScript without it.

Sample tests:
- unit: `src/domain/math/clamp.ts` and `clamp.test.ts` (bounds, inside, outside, `min > max` throws). `clamp` is real: scores are clamped to 0–100 later.
- component: `src/ui/screens/PlaceholderScreen.test.tsx`: renders, and finds the text by role `header` with name "Loomisy".

The placeholder screen is a centred `View` with one `Text` (`accessibilityRole="header"`), no colours or font sizes (tokens are LM-004). Its one string "Loomisy" is a literal for now; **hand-off:** LM-003 moves it into the English file, and LM-002's no-literal rule must find it either moved or allowed.

### Lint and format

`eslint.config.js` (CommonJS, flat config, `defineConfig` from `eslint/config`):

1. `eslint-config-expo/flat`.
2. `eslint-config-prettier` last among style configs (formatting is Prettier's job; no `eslint-plugin-prettier`, so lint stays fast and the two checks report separately).
3. Global ignores: `harness/**`, `.claude/**`, `config/**`, `.github/**`, `docs/**`, `.worktrees/**`, `dist/**`, `.expo/**`, `android/**`, `ios/**`, `coverage/**`, `test/lint/fixtures/**` (linted only through their test). The harness is never linted or formatted by app tools.
4. The **domain-purity block**, `files: ["src/domain/**/*.{ts,tsx}"]`, `ignores: ["src/domain/**/*.test.ts"]` (tests may import `fast-check` and test tools):

| Rule | Blocks | Spec |
|---|---|---|
| `no-restricted-imports`, `patterns: [{ regex: "^(?!\\.{1,2}/)" }]` | every non-relative import: packages (`react`, `react-native`, `expo-*`), Node built-ins, the `@/` alias | R-DET-1, AC-CX-15, AC-GM-26 |
| `import/no-restricted-paths`, zone `{ target: "./src/domain", from: "./", except: ["./src/domain"] }` | relative imports that leave `src/domain/` (`../ui/...`), resolved by the TypeScript resolver `eslint-config-expo` ships | AC-CX-15, AC-GM-26 |
| `no-restricted-globals` | `Date`, `Intl`, `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `performance`, `setTimeout`, `setInterval`, `requestAnimationFrame`, `process`, `globalThis`, `window`, `navigator`, `crypto`, `console`, `localStorage` | R-DET-1, AC-GM-26, AC-CP-41, AC-EV-40 |
| `no-restricted-syntax` | `Math.random` (`MemberExpression[object.name='Math'][property.name='random']`), dynamic `import()` (`ImportExpression`), `require(...)` | AC-CP-41, AC-EV-40, AC-CX-15 |

Each restriction carries a message naming the rule: "src/domain is pure (R-DET-1): …; inject time and randomness as arguments".

`npm run lint` = `eslint . --max-warnings=0`. Prettier: `.prettierrc.json` (`singleQuote: true`, `printWidth: 100`), `.prettierignore` with the same paths as the ESLint ignores plus `CLAUDE.md`, `package-lock.json`, `*.md`. `npm run format:check` = `prettier --check .`.

**Purity test** (`test/lint/domain-purity.test.ts`, `node` project): lints fixture sources with the ESLint Node API and the repo's real config, each under a *virtual* path inside `src/domain/` (`lintText(source, { filePath: "<root>/src/domain/__purity_fixture__.ts" })`), so the test exercises the real rule and no impure file ever sits in `src/domain/`. ESLint loads flat configs through a dynamic `import()`, which Jest's VM may reject; so the test passes `overrideConfigFile: true` and `overrideConfig: require("../../eslint.config.js")`. If ESLint still cannot run inside Jest, the test spawns one `node scripts/lint-fixtures.mjs` that does the same and prints JSON. Rejected: a standalone script outside Jest (a second test runner); real impure files under `src/domain/` (they would fail `npm run lint`).

### `npm run verify`

```json
"typecheck": "tsc --noEmit",
"lint": "eslint . --max-warnings=0",
"format:check": "prettier --check .",
"test": "jest",
"doctor": "expo-doctor",
"test:export": "node scripts/export-check.mjs",
"verify": "npm run typecheck && npm run lint && npm run format:check && npm run test -- --ci && npm run doctor && npm run test:export"
```

- Order: cheapest first; the first failing step stops the run and npm names it.
- The names match what the harness lets read-only roles run (`NPM_CHECKS` in the B8 guard: `typecheck`, `lint`, `format:check`, `test`, `test:*`, `doctor`, `verify`), so reviewers can run each step.
- `harness:*` scripts stay as they are; `verify` does not include them (they have their own CI job, and the item lists them separately).
- `scripts/export-check.mjs`: makes a temp dir with `fs.mkdtemp(os.tmpdir())`, runs `npx expo export --platform android --output-dir <tmp>` with `EXPO_NO_TELEMETRY=1` and `EXPO_OFFLINE=1`, asserts a non-empty `.hbc` file under `_expo/static/js/android/` and a `metadata.json`, prints the bundle size, and deletes the temp dir in `finally`. Nothing is written into the repo (`dist/` stays unused). Implementer confirms the output paths for SDK 58. LM-059 extends this script with the "no fixture code in the production bundle" check.
- **`expo-doctor` needs the network.** Its dependency-version check fetches the SDK's version list from Expo's API and its React Native Directory check fetches the directory. **Decision: `verify` always runs it, and offline `verify` fails at the `doctor` step.** No skip flag, no "passed" without it: a skipped check would make "verify passed" untrue. The implementer records, once, what `expo-doctor` prints and its exit code without a network (if this can be arranged; otherwise the first offline run will show it), in `verify.md`. `expo-doctor` is pinned as a dev dependency so the result does not change with whatever `npx` downloads. If the directory check warns about dev-only packages, set `expo.doctor.reactNativeDirectoryCheck.listUnknownPackages: false` in `package.json`, not `enabled: false`, and say so in `verify.md`. Doctor exits 0 with no failed check.
- `npm run test -- --ci`: Jest does not write new snapshots in verify.

### App config static test (`test/app-config.test.ts`, `node` project)

Two layers, both offline:

1. **Resolved config:** `getConfig(root, { skipSDKVersionRequirement: true })` from `expo/config` (what `expo` itself reads), asserting `android.package`, `orientation === "portrait"`, `android.allowBackup === false`, the `expo-build-properties` plugin entry with `android.minSdkVersion === 29`, and that the serialised config has no `hasFragileUserData`.
2. **Generated native config:** `npx expo config --type introspect --json` (run once in `beforeAll` with `execFileSync`, timeout 60 s), asserting in the introspected Android manifest: `<application android:allowBackup="false">`, no `android:hasFragileUserData`, the main activity has `android:screenOrientation="portrait"`; and in the introspected `gradle.properties`, `android.minSdkVersion=29`. Implementer confirms the JSON shape for SDK 58 (`_internal.modResults.android.*`). This shows the plugins do what the config says, without generating `android/`.

Plus `eas.json`: the three profiles exist, `development.developmentClient === true`, `fixture` and `production` are not development clients.

**Limit:** neither layer sees the manifest after Gradle merges library manifests (a library could add an attribute). That check is LM-040 / LM-060 on a real build.

### Device route (user decision): `docs/dev-setup.md`

Recommended: **LAN with WSL2 mirrored networking**. The phone talks to Metro directly over Wi-Fi; nothing passes through a third party; fast reloads; one-time setup. Fallback: **`npx expo start --tunnel`**, one flag, works when the Wi-Fi blocks devices from seeing each other, but relays the JS bundle through Expo's servers (no photos: the app has none yet, and C-07 keeps them on the phone anyway), is slower, and since SDK 58 needs `expo login`. Rejected as the main route: NAT mode with `netsh portproxy` (the WSL IP changes on every restart, so the rule breaks); USB with `adb reverse` (needs platform-tools on Windows and a cable; fine as a personal alternative, not documented).

`docs/dev-setup.md` lists exactly what the user does:

One-time:
1. Free Expo account (P-15); `npm install -g eas-cli`; `eas login`.
2. In the worktree: `eas init`. It creates the EAS project and writes `extra.eas.projectId` and `owner` into `app.json`. The project ID is not a secret; `owner` is the Expo username and will be public in the repo. Leave the change for the release step to commit.
3. `eas build --profile development --platform android`. Accept the offer to generate an Android keystore (kept by EAS). The build uploads the git-tracked files (the public repo: no secrets, no faces) and waits in the free-plan queue.
4. On the phone: open the build link or QR code from the build page, download the APK, allow "Install unknown apps" for the browser, install the Loomisy development build.
5. Windows 11 22H2 or later: in `%UserProfile%\.wslconfig`, `[wsl2]` `networkingMode=mirrored`; run `wsl --shutdown`; in an admin PowerShell, allow Metro's port only: `New-NetFirewallHyperVRule -Name "Metro8081" -DisplayName "Metro 8081" -Direction Inbound -VMCreatorId '{40E0AC32-46A5-438A-A0B2-2B479E8F2E90}' -Protocol TCP -LocalPorts 8081` (Microsoft's WSL networking page). The phone and PC are on the same Wi-Fi (not a guest network that isolates devices).

Each session:
6. `npm start` in the worktree. The terminal shows a QR code and `http://<PC LAN IP>:8081`. If the IP is wrong (VPN, several adapters), start with `REACT_NATIVE_PACKAGER_HOSTNAME=<PC LAN IP> npm start`.
7. Open the Loomisy development build, then scan the QR code or type the URL. The placeholder route shows.
8. Rebuild (step 3) only when native config or a native package changes; JavaScript changes reach the phone through Metro.

Fallback section: `npx expo login`, then `npx expo start --tunnel`, then step 7.

Also documented: agents never run `eas init`, `eas build` or other outward-facing EAS commands (01-context §1.4 item 6); `EXPO_NO_TELEMETRY=1` is optional for the user's shell.

### Architect sign-off: product §17 item 2

| Point | Sign-off |
|---|---|
| `expo-build-properties` `minSdkVersion` 29 (R-PR-2) | **Signed off.** SDK 58's own floor is Android 7 (API 24); raising it to 29 drops untested versions, uses Expo's own config plugin (no native code), and stays below compile SDK 37 / target SDK 36. Checked by the static test. |
| Single portrait lock (R-PR-77) | **Signed off.** One top-level `orientation: "portrait"`, no per-screen locks. Accepted limits: Android 16+ ignores the lock on large screens (≥ 600 dp) for apps targeting API 36, which SDK 58 does, and iOS 27 may ignore it for resizable apps (SDK 58 changelog). The large-screen landscape layouts are checked by the UI items (LM-042, LM-047) and on iOS by LM-062. |
| Predictive back and edge-to-edge on Android 15+ (R-PR-78) | **Deferred to LM-042 / LM-047** (first UI items). LM-001 sets nothing that changes either. |
| Keep-screen-on needs no permission in the merged manifest (R-PR-43) | **Deferred to LM-051.** Noted: `expo-keep-awake` already ships inside `expo`; it uses a window flag. LM-051 checks the merged manifest. |
| Image component's memory-only cache (R-PR-13) | **Deferred to LM-045** (first image component). LM-001 adds no image library. |

Other native config in this item and why: `expo-dev-client` (the development-build route, ADR-0002); `scheme` (Expo Router); `ios.bundleIdentifier` (same ID on both platforms); `android.allowBackup: false` (R-CP-53). No permission, entitlement or other plugin. The security reviewer checks these (native.md).

## Files

Add:
- `.nvmrc`, `package-lock.json`, `app.json`, `eas.json`, `tsconfig.json`, `jest.config.js`, `eslint.config.js`, `.prettierrc.json`, `.prettierignore`, `babel.config.js` (only if needed, above).
- `app/_layout.tsx`, `app/index.tsx`.
- `src/ui/screens/PlaceholderScreen.tsx`, `src/ui/screens/PlaceholderScreen.test.tsx`.
- `src/domain/math/clamp.ts`, `src/domain/math/clamp.test.ts`.
- `scripts/export-check.mjs` (and `scripts/lint-fixtures.mjs` only for the fallback above).
- `test/app-config.test.ts`, `test/lint/domain-purity.test.ts`, `test/lint/fixtures/domain/`: `pure.ts`, `impure-react.ts`, `impure-date.ts`, `impure-intl.ts`, `impure-random.ts`, `impure-io.ts` (imports `fs`, calls `fetch`, uses `require`), `impure-escape.ts` (imports `../ui/screens/PlaceholderScreen`).
- `docs/dev-setup.md`.

Change:
- `package.json`: `main: "expo-router/entry"`, `engines`, the scripts above next to the unchanged `harness:*` scripts, dependencies.
- `docs/README.md`: link `dev-setup.md`.
- `docs/01-context.md` Q-2: answered (Node 26, `.nvmrc`, LM-001).
- `docs/cycles/LM-001/verify.md` (tester), `review.md` (lead).
- Optional, lead decides: a "Confirmed in LM-001 (SDK 58)" line in ADR-0002 for the libraries installed here, including ESLint 9 and TypeScript 6.0; the architect can add it in this PR.

Not touched: `.github/`, `harness/`, `config/`, `.claude/`, `CLAUDE.md`. `.gitignore` already ignores `/ios/`, `/android/`, `.expo/`, `dist/`, `expo-env.d.ts`, `node_modules/`, `coverage/`; no change expected.

Data and API changes: none (no storage, no network calls, no domain API beyond `clamp`).

## Dependencies

All in the versions table: licences MIT or Apache-2.0 (TypeScript). Runtime packages with native code (`expo`, `react-native`, `expo-router` and its peers, `expo-dev-client`) are Expo SDK 58 modules on the New Architecture, which is the only architecture in SDK 58. Needing a development build: `expo-dev-client` (by design). No analytics, ads, crash-reporting or network SDK (C-07).

## Native changes

`minSdkVersion` 29 (R-PR-2), portrait lock (R-PR-77), `allowBackup` false (R-CP-53, R-PV-21), `scheme`, application ID and bundle identifier, the development client. Build profiles: `development`, `fixture` (placeholder), `production` (user only, B10). Reasons and sign-off above.

## Risks

1. **ESLint inside Jest:** flat config loading may fail in Jest's VM. Mitigation above (`overrideConfig` with `require`, else a spawned script).
2. **`expo-doctor` needs the network;** offline verify fails at that step by design. The React Native Directory check may warn about dev-only packages; handled with `listUnknownPackages`, never by turning the check off.
3. **Plugin peer ranges:** ESLint 10 and TypeScript 7 are out of range for the Expo lint stack; pinned to 9 and 6.0. Dependabot (later) must not bump them past the plugins.
4. **Clean-clone type check:** `expo-env.d.ts` and `.expo/types` are generated and git-ignored; typed routes are off so `tsc` is the same on a clean clone. Verified in the test plan.
5. **Jest presets:** `jest-expo/node` and the need for `babel.config.js` are to confirm (fallbacks above).
6. **WSL2 mirrored mode** needs Windows 11 22H2+; otherwise the tunnel fallback. The mirrored mode changes WSL networking for the whole machine (user's choice).
7. **EAS free plan:** queue time for the development build; the user generates the keystore once.
8. **Public details:** `eas init` puts the Expo username (`owner`) in the public `app.json`. Without `owner`, EAS uses the logged-in account; the user may drop it.
9. **Worktree cost:** after this merges, `worktree.mjs create` runs `npm ci` (now succeeds thanks to the lockfile; the failure this cycle started with goes away) and installs several hundred MB per worktree. Docs-only worktrees can use `--no-install`.
10. **Lockfile:** created with npm 11 (Node 26). LM-005's CI must use `.nvmrc` so `npm ci` uses the same npm major.
11. **Static test limits:** library manifests merged at build time are not seen (LM-040, LM-060).

## CI concurrency and ordering

Not applicable: this item changes no workflow. The existing `harness` and `pr-check` jobs run on its PR unchanged; `harness:check` needs no app dependencies.

## Test plan

| Acceptance criterion | Proof | Kind | Who |
|---|---|---|---|
| `npm run verify` passes on a clean clone after `npm ci` | In a scratch dir outside the repo, copy exactly what the PR will contain (`git ls-files --cached --others --exclude-standard` in the worktree, copied with `cp --parents`), run `npm ci` then `npm run verify`; record each step's result, the test counts and the exit code. Shows that nothing untracked or generated (`expo-env.d.ts`, `.expo/`, `node_modules`) is needed. If the guards block the copy, the lead or the user runs it; LM-005's CI repeats it on every PR later. | command | tester |
| …and fails on a type error | Add `const n: number = 'x';` to `src/domain/math/clamp.ts`; `npm run verify` exits non-zero at `typecheck`; revert. | command | tester |
| …and fails on a lint error | Add `const now = Date.now();` to `clamp.ts` (purity rule) **and**, separately, an unused variable in `PlaceholderScreen.tsx` (the base config); each run exits non-zero at `lint`; revert. | command | tester |
| …and fails on a failing test | Change one expectation in `clamp.test.ts`; `npm run verify` exits non-zero at `test`; revert. Each negative run records the failing step, the message and the exit code in `verify.md`; `git status` is clean afterwards. | command | tester |
| The domain-purity rule rejects a domain file that imports React or uses `Date`, and accepts a pure one | `test/lint/domain-purity.test.ts`: `impure-react.ts` gets `no-restricted-imports`; `impure-date.ts` gets `no-restricted-globals`; `pure.ts` (a relative import of `../math/clamp`, `Math.max`, typed arrays) gets **zero** messages of any rule. Also: `impure-intl` (`no-restricted-globals`), `impure-random` (`no-restricted-syntax`), `impure-io` (imports, `fetch`, `require`), `impure-escape` (`import/no-restricted-paths`). Allowed case for scope: `impure-date.ts` linted at a virtual path in `src/ui/` gets no purity message. | unit (lint) | implementer |
| `npm run harness:check` still passes | Run it in the worktree after `npm ci` (with `node_modules/` present); record the test count. | command | tester |
| Static check on the app config | `test/app-config.test.ts`, layers 1 and 2 above: application ID, `minSdkVersion` 29 (plugin entry and introspected `gradle.properties`), portrait (config and main activity), `allowBackup` false (config and manifest), no `hasFragileUserData` (config and manifest); plus the `eas.json` profiles. Negative check: temporarily set `allowBackup: true`; the test fails; revert (recorded). | unit | implementer, tester |
| Manual: a development build on the user's phone opens the placeholder route with JS served from this machine | The user follows `docs/dev-setup.md` steps 1–7. To show the JS comes from this machine: with the app open, change the placeholder text, see Fast Refresh update it on the phone, revert. `verify.md` records the date, phone model and Android version, the EAS build ID, the connection used (LAN or tunnel) and the result. | manual | user, recorded by tester |

Scope items without their own criterion:

| Scope item | Proof |
|---|---|
| Sample unit and component tests exist and pass | `clamp.test.ts`, `PlaceholderScreen.test.tsx` in `npm run test` |
| Hermes | `test:export` asserts a `.hbc` bundle |
| Bundle export works without network | `test:export` runs with `EXPO_OFFLINE=1` |
| Dependencies match SDK 58 | `npx expo install --check` clean, `expo-doctor` passes |
| `ios/`, `android/` generated and ignored; TypeScript strict | review of `.gitignore` and `tsconfig.json`; no native folder in the diff |

No property tests (nothing with invariants yet; `fast-check` arrives with the first domain item) and no Maestro flow (LM-059, LM-060).

## Needs the user

1. **Approve this plan** (L item gate).
2. Free Expo account; run `eas init` and `eas build --profile development --platform android` (agents never do); decide whether `owner` stays in `app.json`.
3. Windows: enable WSL2 mirrored networking and the port-8081 Hyper-V firewall rule (or use the tunnel).
4. Install the build on the phone and do the manual check with the tester.
