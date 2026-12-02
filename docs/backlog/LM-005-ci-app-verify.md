# LM-005 — CI: app verify job and dependency denylist

- **Status:** todo
- **Type:** chore
- **Size:** S
- **Depends on:** LM-001
- **Specs:** [01-context.md](../01-context.md) C-05, C-12, §1.4 item 5; privacy.md R-PV-3, AC-PV-2 (`package.json` part); gamification.md AC-GM-31 (`package.json` part)

## Goal

Run `npm run verify` on every PR and on `main`, and block data-sending packages, so app checks are enforced by CI, not only locally.

## Scope

**In:**
- A CI job that installs with `npm ci` and runs `npm run verify` (same pinned Node as LM-001).
- A dependency check against a denylist (analytics, attribution, crash reporting, ads, remote config, push, over-the-air updates, `expo-notifications`; AC-PV-2, AC-GM-31), with a test that adds one denied package and sees the check fail.

**Out:** Android and iOS builds (LM-006); E2E and release-bundle checks (LM-060); the Gradle-tree part of AC-PV-2 (LM-060).

## Acceptance

- A PR with a failing unit test is red; the same PR fixed is green.
- AC-PV-2 (`package.json` part) and the `package.json` part of AC-GM-31 are checked in CI.

## Notes

- **Owner: the lead**, in a `harness/<slug>` worktree and a harness-only PR: `.github/` and `config/` are protected paths. privacy §13 allows the lead to place the denylist in protected config.
- **Needs the user:** add the new job as a required check in branch protection.
