# LM-060 — CI: E2E on the emulator, merged-manifest and Gradle checks

- **Status:** todo
- **Type:** chore
- **Size:** M
- **Depends on:** LM-006, LM-040, LM-057, LM-059
- **Specs:** [01-context.md](../01-context.md) C-12, §1.4 item 5; capture.md R-CP-64, AC-CP-1, AC-CP-40 (APK part), AC-CP-45, AC-CP-46; product.md AC-PR-1, AC-PR-57 (Gradle and freshness part); privacy.md AC-PV-2 (Gradle part), AC-PV-3, AC-PV-22; gamification.md AC-GM-31 (merged manifest)

## Goal

Run, in CI builds, everything that needs an Android build and cannot run on WSL2: E2E on an emulator, the merged-manifest checks, the Gradle dependency checks and the notices freshness check.

## Scope

**In:** a job that builds the fixture profile, starts an Android emulator and runs LM-059's Maestro flows; on the CI Android build: LM-040's checks on the **merged** manifest (AC-PV-3, AC-CP-1, AC-CP-46, AC-PV-22, AC-GM-31, no `WAKE_LOCK` from keep-screen-on), the Gradle-tree denylist (AC-PV-2), the Gradle part of the notices generation and its freshness check (AC-PR-57), and AC-CP-40 on the production APK. AC-CP-40 scan method ([ADR-0009](../adr/0009-test-faces.md) §3): every `sha256` in `test/fixtures/faces/sources.json` is searched for among the hashes of the APK's files, the JS bundle inside the APK is searched for the fixture path (`test/fixtures`), and the APK's resource and asset names are searched for `test_fixtures` and `fixtures_faces`.

**Out:** the privacy-policy link check (LM-076).

## Acceptance

- A PR that breaks the first-run flow turns the E2E job red; the fixed PR is green.
- A stale notices file, an added permission and a denied Gradle dependency each fail their job (one test PR or a documented dry run).
- AC-CP-40 (APK part) passes on the production APK; an APK with a fixture file, the `test/fixtures` path in its bundle, or a resource named with `test_fixtures` or `fixtures_faces` fails it (test PR or documented dry run).

## Notes

- **Owner: the lead** (harness-only PR; `.github/` and `config/` are protected).
- **Needs the user:** adding the new jobs as required checks if wanted.
