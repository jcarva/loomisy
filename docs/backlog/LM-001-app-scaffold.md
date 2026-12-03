# LM-001 — App scaffold and local verify

- **Status:** done (#15, PR #16)
- **Type:** feature
- **Size:** L
- **Depends on:** —
- **Specs:** [ADR-0002](../adr/0002-expo-managed-workflow.md); [01-context.md](../01-context.md) C-11, C-12, §1.4 items 5–6, Q-2; product.md R-PR-2, R-PR-77, §17 item 2; capture.md R-CP-52, R-CP-53, AC-CP-41; privacy.md R-PV-21; domain-construction.md R-DET-1; domain-complexity.md AC-CX-15; gamification.md AC-GM-26; domain-evaluation.md AC-EV-40 (source part)

## Goal

Create the Expo app next to the harness, so every later item has a place to land, one command (`npm run verify`) that checks it locally, and a documented route to run it on the user's phone.

## Scope

**In:**
- Expo managed workflow with Continuous Native Generation; `ios/` and `android/` generated and git-ignored; New Architecture; Hermes. Application ID `io.github.jcarva.loomisy` (user decision, 2026-12-02).
- `eas.json` with three profiles: `development` (development client), a `fixture` placeholder (filled in LM-059) and `production`.
- **Device route** (user decision, 2026-12-02): EAS development builds installed on the user's phone, JavaScript served from this machine; no Android SDK on WSL2. Documented in the repo (how the user builds, installs and connects).
- TypeScript strict. Expo Router with routes in `app/` and one placeholder route; the source layout under `src/` (at least `src/domain/`), chosen in the plan.
- Jest (the Expo preset) with React Native Testing Library; one sample unit test and one component test.
- ESLint (flat config) and Prettier, with the **domain-purity rule** for `src/domain/`: no imports from outside it, no `Date`, `Intl`, `Math.random`, React or I/O (R-DET-1, AC-CX-15, AC-GM-26, AC-CP-41, AC-EV-40). The other spec rules come in LM-002.
- `npm run verify` = type check, lint, unit and component tests, `expo-doctor`, a bundle export (C-12 local level). `npm run harness:check` keeps working.
- Node version pinned in `.nvmrc` (Q-2).
- App config: `expo-build-properties` `minSdkVersion` 29 (R-PR-2); one portrait lock (R-PR-77); `android.allowBackup: false` (R-CP-53, R-PV-21); no `hasFragileUserData` (R-CP-52).
- The plan records the architect's sign-off on product §17 item 2 and confirms the ADR-0002 stack against current versions (installed with `npx expo install` when an item first needs a library).

**Out:** other spec lint rules (LM-002); translations (LM-003); tokens (LM-004); CI workflows (LM-005, LM-006); backup-rules plugin and recents setting (LM-040).

## Acceptance

- `npm run verify` passes on a clean clone after `npm ci`, and fails when a type error, a lint error or a failing test is introduced (shown in `verify.md`).
- The domain-purity rule rejects a fixture file in `src/domain/` that imports React or uses `Date`, and accepts a pure one.
- `npm run harness:check` still passes.
- A static check (test) on the app config: application ID, `minSdkVersion` 29, portrait orientation, `allowBackup` false, no `hasFragileUserData`.
- Manual: a development build installed on the user's phone opens the placeholder route with JS served from this machine (recorded in `verify.md`).

## Notes

- **Needs the user:** a free Expo account and the EAS project (P-15); the user runs `eas build` for the development build (agents never run outward-facing EAS commands, 01-context §1.4 item 6).
- If the harness CI pins a Node version different from `.nvmrc`, the lead updates it in a harness PR.
- First app item: the architect signs off the native config changes (product §17 item 2).
