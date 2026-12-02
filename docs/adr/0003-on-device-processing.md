# ADR-0003: All image processing and data stay on the phone

- **Status:** Accepted (user, 2026-11-30). Library choice open until the spike (below).
- **Amended:** Decision bullet 2 (retention) and Consequence bullet 2 (backup), by [ADR-0006](0006-on-device-storage.md) (2026-12-02). The replacement text is in its §12.

## Context

Users pick photos of faces. Face data is sensitive personal data under many privacy laws. v1 has no accounts (P-07) and targets ages 13 and up (P-10).

## Options considered

1. **Everything on the phone, no accounts.** Faces never leave the device; works offline; no hosting; simple privacy story. Progress is lost with the phone. *Chosen.*
2. **On-device processing, accounts with sync.** Progress survives phone changes, but adds auth, a backend, stored personal data and costs.
3. **Server processing.** Easiest to build and tune, but faces leave the device and the app needs a connection.

## Decision

- Face landmarks, the Loomis construction, complexity, photo clean-up, alignment and scoring all run on the phone.
- Progress (points, levels, streak, drawings) is stored locally. Photos are kept in the app's private storage only as long as a drawing needs them, and the user can delete them. *(Amended by [ADR-0006](0006-on-device-storage.md) §12, row 1: kept until the user deletes the drawing, or all data.)*
- **No network call carries a photo or face data.** No analytics, ads or crash-reporting SDK in v1 without a new ADR.
- The **construction, complexity and scoring logic is a pure TypeScript domain module**: deterministic, no React, no I/O, unit and property tested. Native vision libraries sit behind small adapters, so the domain is tested without a device.

## Spike before the domain work

An early backlog item compares on-device options for Expo development builds, on a real Android phone:

| Need | Candidates to check |
|---|---|
| Face landmarks and head angle | MediaPipe Face Landmarker (dense landmarks) through a camera / image plugin; Google ML Kit face detection (fewer contour points) |
| Image clean-up and alignment | An OpenCV binding for React Native; React Native Skia image filters; plain TypeScript on pixel buffers |

Criteria: works in an Expo development build with the New Architecture; landmarks good enough for the Loomis lines at the P-02 angles; speed on a mid-range Android phone; licence; maintenance. The result is an ADR.

## Consequences

- Wording must stay honest (C-08): the landmark model is machine learning; everything after it is rules.
- No cloud backup in v1; a later backup or account feature needs its own ADR and privacy review. *(Amended by [ADR-0006](0006-on-device-storage.md) §12, row 3: no backup or transfer in v1.)*
- Store privacy labels can say "no data collected", provided no SDK sends any.
