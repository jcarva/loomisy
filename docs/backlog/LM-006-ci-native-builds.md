# LM-006 — CI: Android build and iOS cloud build

- **Status:** todo
- **Type:** chore
- **Size:** M
- **Depends on:** LM-005
- **Specs:** [ADR-0002](../adr/0002-expo-managed-workflow.md) (verification, consequences); [01-context.md](../01-context.md) C-11, C-12; [02-product.md](../02-product.md) P-08, P-15

## Goal

Build the Android app in CI and the iOS app in the cloud from the start, so native-config regressions show up in the PR that causes them.

## Scope

**In:** `.github/` workflows only:
- an Android build job (prebuild and Gradle on the runner, or an EAS build; the plan decides) on PRs that touch native config or dependencies, and on `main`;
- an iOS cloud build (EAS, free plan) on `main` and on PRs that touch native config (ADR-0002 consequence on quota), using the profiles of LM-001's `eas.json`.

No outward-facing EAS command (submit, update, production release) in CI.

**Out:** `eas.json` (LM-001); E2E and merged-manifest checks (LM-060); gated production builds and submission (LM-066).

## Acceptance

- The Android build is green for the scaffold; a PR that breaks the app config turns it red.
- The iOS cloud build is green on `main`.

## Notes

- **Owner: the lead** (harness-only PR; `.github/` is protected).
- **Needs the user:** the Expo token stored only as a GitHub secret (P-15); adding the Android job as a required check if wanted.
