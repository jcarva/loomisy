# LM-030 — Spike and ADR: image pipeline

- **Status:** todo
- **Type:** spike
- **Size:** L
- **Depends on:** LM-001, LM-024
- **Specs:** [ADR-0003](../adr/0003-on-device-processing.md) (spike, image row); domain-evaluation.md R-EV-50, R-EV-51, R-EV-52, §19 item 1; capture.md R-CP-5, R-CP-20, R-CP-62 (`ImageAdapter`), R-CP-65; product.md R-PR-49

## Goal

Decide how the app gets pixels in and out, where the heavy image work runs, and how the UI stays responsive, based on measurements on the reference phone.

## Scope

**In:**
- Pixel access: decoding the scanner JPEG and face photos to RGBA (React Native Skia read-back, an OpenCV binding, or other), checked against the installed versions' type definitions.
- Where face normalisation (EXIF, downscale with area averaging, metadata-free JPEG), page rotation and the independent x/y resample run (R-CP-5, R-CP-20).
- Whether ink extraction runs in TypeScript or as a native CPU port under the integer rule (R-EV-5, R-EV-52), from Hermes timings of LM-024 on the reference phone against R-EV-50.
- Threading: how a check runs without blocking the UI and keeps S-16's animation running (R-EV-50, R-PR-49).
- Config-plugin and New Architecture checks; app-size cost of any OpenCV binary; licence.

**Out:** production adapters and runners (LM-036, LM-075, LM-038); the port itself (LM-039).

## Acceptance

- The ADR is written, linked from `docs/README.md` and accepted by the user, answering every point of evaluation §19 item 1.
- Spike evidence in `verify.md`: per-stage timings of LM-024 on the reference phone (median and worst of at least 10 runs) and the measured memory.

## Notes

- **Needs the user:** the reference phone named in LM-010; the user runs `eas build` for the spike's development build.
- Spike code lives under `spikes/LM-030/`, outside the app bundle, or is deleted.
- If the ADR requires a native port, LM-039 is pulled in at once and runs in parallel with LM-025…LM-029.
- C-12: device timing is never checked locally or on the CI emulator.
