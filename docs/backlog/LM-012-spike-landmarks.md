# LM-012 — Spike and ADR: face landmark library

- **Status:** todo
- **Type:** spike
- **Size:** L
- **Depends on:** LM-001, LM-007, LM-011 (first slice), LM-014
- **Specs:** [ADR-0003](../adr/0003-on-device-processing.md) (spike, landmarks row); [ADR-0009](../adr/0009-test-faces.md) §5 (gate); domain-construction.md R-IN-1…R-IN-3, R-IN-5, AC-19; privacy.md R-PV-6, §13 (landmark ADR row); capture.md R-CP-11

## Goal

Compare on-device face-landmark options in an Expo development build on the reference phone, run the ADR-0009 §5 gate on the test faces, and record the choice in an ADR.

## Scope

**In:**
- Candidates from ADR-0003 (for example MediaPipe Face Landmarker, ML Kit face detection), checked against: works in a development build with the New Architecture; can give every named landmark L1–L18 (R-IN-2) directly or derived; head pose and its conversion to the R-IN-3 conventions; `PITCH_OFFSET` measured; counting faces in a separate pass (R-IN-1); speed on the reference phone (named in LM-010); licence; maintenance.
- Model shipped inside the app with no download or metrics (R-PV-6); otherwise the ADR says so and privacy.md must be revised before release.
- What "landmark model failed to load" looks like, for `FACE_CHECK_UNAVAILABLE` (R-CP-11).
- **ADR-0009 §5 gate,** for the chosen library, on the gate images from LM-011's first slice: the six gate renders (0, 0, 0), (+45, +20, 0), (−45, −20, 0), (+45, 0, 0), (0, −20, 0) and (0, 0, +20), and three tier B images (detection and landmarks only, no pose check). A render passes when:
  - a face is found;
  - L1–L18 can be derived;
  - after subtracting `PITCH_OFFSET` (measured on the (0, 0, 0) render), the reported yaw, pitch and roll, normalised to R-IN-3, are each within 5° of the rendered pose;
  - AC-19's 0.05 r checks hold: `browLine.ball`, `noseLine.face` and `chin.line` from `construct` pass within 0.05 r of L1, L2 and L3 (and the 0.1 r check on c for |yaw| ≤ 5°).
- **Outcome** (ADR-0009 §5): all pass, partial or none. On a partial outcome, tier A keeps known angles only for the passing poses; the other renders become detection-only fixtures. If none pass, the full fallback applies (tier B for realism, `known: false` image poses, `PITCH_OFFSET` from tier B images the user judges frontal). The user accepts any fallback before ADR-0009 is amended.

**Out:** the production adapter (LM-035); the rest of the fixture set (LM-011, second PR).

## Acceptance

- The ADR is written, linked from `docs/README.md` and accepted by the user, with the mapping of library points to L1–L18 and the pose conversion.
- Spike evidence in `verify.md`: landmarks drawn over the gate images on the reference phone, with timings.
- The gate table in `verify.md` gives, per gate image: face found (yes/no), L1–L18 derivable (yes/no), yaw, pitch and roll error after `PITCH_OFFSET` (tier A, pass at ≤ 5°), and the AC-19 distances (pass at ≤ 0.05 r); plus the overall outcome (all pass, partial or none).
- If the outcome is partial or none, the user's acceptance of the fallback is recorded and an ADR-0009 amendment is opened.

## Notes

- **Needs the user:** the reference phone; the user runs `eas build` for the spike's development build; acceptance of any fallback.
- Depends on LM-011's first slice so the spike runs on recorded generated faces only (C-09); it reads them from `test/fixtures/faces/` and keeps no copies (ADR-0009 §3). Depends on LM-014 (done) for `construct` in the AC-19 check.
- Spike code lives under `spikes/LM-012/`, outside the app bundle, or is deleted.
- C-08: the ADR calls the landmark model a machine-learning model; nothing after it is.
