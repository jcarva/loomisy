# LM-035 — Landmark adapter

- **Status:** todo
- **Type:** feature
- **Size:** L
- **Depends on:** LM-011, LM-012, LM-014
- **Specs:** [ADR-0009](../adr/0009-test-faces.md) §1, §2, §5; domain-construction.md §4 (R-IN-1…R-IN-3), AC-19; capture.md R-CP-6, R-CP-9, R-CP-11, R-CP-62 (`FaceLandmarkAdapter`); privacy.md R-PV-6, AC-PV-18

## Goal

The production `FaceLandmarkAdapter` with the library chosen in LM-012: from a working photo to the `construct` input, with normalised pose signs and named landmarks.

## Scope

**In:**
- The library installed through `npx expo install` (or as the ADR says) with its config plugin; model bundled in the app.
- Output normalisation: face count and sizes in a separate pass, L1–L18 mapping and derivations, pose conversion and `PITCH_OFFSET` (R-IN-1…R-IN-3); adapter and model versions recorded (R-CP-9).
- Runs on the encoded working file so pixels match the screen (R-CP-6); load or run failure reported as `FACE_CHECK_UNAVAILABLE` (R-CP-11).
- A fake adapter returning stored landmark fixtures for tests and E2E.
- Fills the tier B pose estimates in `test/fixtures/faces/sources.json`: the adapter's normalised yaw, pitch and roll (after `PITCH_OFFSET`) per tier B image, kept as `known: false`, with `estimatedBy` set to the item and library, for example `LM-035, <library> <version>` (ADR-0009 §1, §2).
- The iOS build stays green (a stub or the ADR's iOS route).

**Out:** camera, picker and normalisation (LM-036); tuning (LM-041).

## Acceptance

- AC-19 on the generated-face fixtures (landmark outputs stored as fixtures, so Node tests run without a device).
- Sign tests: a tier A render (known pose, LM-011) per pose direction gives the R-IN-3 sign; `PITCH_OFFSET` comes from the frontal tier A render. If the LM-012 gate fell back (ADR-0009 §5), these use the fallback the user accepted there.
- Every tier B entry in `sources.json` has a pose estimate with `known: false` and `estimatedBy` set (test).
- AC-PV-18: the model file is in the bundle and the adapter has no download code path.
- Manual: on the reference phone, landmarks of three fixtures match the stored fixture outputs within a tolerance set in the plan (recorded in `verify.md`).

## Notes

- **Needs the user:** the device check on the reference phone; the user runs `eas build` (agents never run outward-facing EAS commands).
