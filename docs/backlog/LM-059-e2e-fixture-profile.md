# LM-059 — E2E: fixture build profile and Maestro flows

- **Status:** todo
- **Type:** feature
- **Size:** L
- **Depends on:** LM-055, LM-056
- **Specs:** capture.md R-CP-61, R-CP-64, AC-CP-40, AC-CP-45; product.md AC-PR-1; domain-evaluation.md §16 (CI level); [01-context.md](../01-context.md) C-12

## Goal

The `fixture` build profile (placeholder from LM-001) with fixture adapters, and Maestro flows that walk the app from first run to a result screen on an emulator, with nothing of it in production.

## Scope

**In:**
- Fixture adapters for the camera, picker, scanner and landmarks that read generated faces and synthetic pages pushed with `adb` into the debug-only folder of R-CP-64 (the same folder convention as LM-075's export); no fixture image bundled.
- Maestro flows: AC-PR-1's path; step-1 check showing a result (score not asserted).
- A static check on the production JS bundle: no fixture adapter code, no fixture flag, no fixture image (AC-CP-40; the APK part runs in LM-060).
- A script that runs the flows against an emulator.

**Out:** CI wiring (LM-060).

## Acceptance

- AC-PR-1 and AC-CP-45 pass on an Android emulator with the fixture profile. With no emulator on WSL2, the first green run is LM-060's CI job, or a run on the user's phone with the fixture build; recorded in `verify.md`.
- AC-CP-40's JS-bundle part passes on a production export.

## Notes

- Fixture images come from LM-011 and the renderer (LM-023, LM-072) (C-09).
- **Needs the user** if the flows are first run on their phone (the user runs `eas build` for the fixture profile).
