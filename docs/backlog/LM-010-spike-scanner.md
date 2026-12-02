# LM-010 — Spike and ADR: ML Kit document scanner

- **Status:** todo
- **Type:** spike
- **Size:** L
- **Depends on:** LM-001
- **Specs:** capture.md R-CP-2, R-CP-14…R-CP-16, R-CP-55, R-CP-58, §18 items 1 and 4, PQ-4, PQ-9; privacy.md R-PV-4, R-PV-5, R-PV-7, R-PV-17, R-PV-32, R-PV-35, §12 rows 2 and 4, §13 (scanner ADR row), VQ-1; domain-evaluation.md R-EV-55, R-EV-64 (accepted exceptions)

## Goal

Choose the native module for Google's document scanner, prove it works in an Expo development build, and record the privacy exception and everything the scanner decides.

## Scope

**In:**
- Native module and Expo config plugin: New Architecture support, licence, maintenance; scanner configuration of R-CP-14 (basic mode, no filters, gallery import off, page limit 1, JPEG only).
- The three-way availability probe (available, not yet downloaded, unsupported) and the download request (R-CP-15), checked on a real phone.
- Whether manual cropping in basic mode can be turned off (R-CP-16); where the result JPEG lands (R-CP-37).
- The C-07 exception: what the metrics contain, the `datatransport` upload from the app's process, a re-check of ML Kit's terms (VQ-1); whether clearing the metrics queue on delete-all is safe (R-PV-17).
- The merged-manifest permission snapshot (R-CP-55, R-PV-7, AC-PV-3).
- The accepted exceptions R-EV-64 and R-EV-55, as documented.
- The iOS route (likely VisionKit's document camera, to confirm) so iOS keeps building (P-08), and its texts.
- **Names the reference phone** for all later device work (R-EV-50): the user's phone used in this spike, with model, Android version and RAM.
- A debug-only folder convention for scans (inside the app's private storage, pulled with `adb pull`; no share module, AC-PV-17), used by the spike build for LM-058 and implemented for the app in LM-075.
- The ADR-0003 amendment, privacy §12 rows 2 (SDK exception) and 4 (store label).

**Out:** the production adapter (LM-037) and step-photo processing (LM-075).

## Acceptance

- The ADR is written, linked from `docs/README.md` and accepted by the user; it answers every point of capture §18 item 1 and privacy §13's scanner row.
- Spike evidence in the cycle's `verify.md`: the scanner opened from a development build on a real Android phone, returned a JPEG with the R-CP-14 options, and the probe's three cases were observed or their method documented.
- The committed permission snapshot exists for LM-040 to check against.

## Notes

- **Needs the user:** the Expo account and EAS project; the user runs `eas build` for the development build and installs it on their phone (agents never run outward-facing EAS commands).
- Spike code lives under `spikes/LM-010/`, outside the app bundle, or is deleted; production code lands in LM-037 and LM-075.
