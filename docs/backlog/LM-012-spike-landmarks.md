# LM-012 — Spike and ADR: face landmark library

- **Status:** todo
- **Type:** spike
- **Size:** L
- **Depends on:** LM-001, LM-007
- **Specs:** [ADR-0003](../adr/0003-on-device-processing.md) (spike, landmarks row); domain-construction.md R-IN-1…R-IN-3, R-IN-5; privacy.md R-PV-6, §13 (landmark ADR row); capture.md R-CP-11

## Goal

Compare on-device face-landmark options in an Expo development build on the reference phone, and record the choice in an ADR.

## Scope

**In:**
- Candidates from ADR-0003 (for example MediaPipe Face Landmarker, ML Kit face detection), checked against: works in a development build with the New Architecture; can give every named landmark L1–L18 (R-IN-2) directly or derived; head pose and its conversion to the R-IN-3 conventions; `PITCH_OFFSET` measured; counting faces in a separate pass (R-IN-1); speed on the reference phone (named in LM-010); licence; maintenance.
- Model shipped inside the app with no download or metrics (R-PV-6); otherwise the ADR says so and privacy.md must be revised before release.
- What "landmark model failed to load" looks like, for `FACE_CHECK_UNAVAILABLE` (R-CP-11).

**Out:** the production adapter (LM-035); the full fixture set (LM-011, in parallel).

## Acceptance

- The ADR is written, linked from `docs/README.md` and accepted by the user, with the mapping of library points to L1–L18 and the pose conversion.
- Spike evidence in `verify.md`: landmarks drawn over several generated faces from the accepted source, on the reference phone, with timings.

## Notes

- **Needs the user:** the reference phone; the user runs `eas build` for the spike's development build.
- Depends on LM-007 so the spike runs on generated faces only (C-09); it uses a handful of faces from the accepted source while LM-011 builds the full set in parallel.
- Spike code lives under `spikes/LM-012/`, outside the app bundle, or is deleted.
- C-08: the ADR calls the landmark model a machine-learning model; nothing after it is.
