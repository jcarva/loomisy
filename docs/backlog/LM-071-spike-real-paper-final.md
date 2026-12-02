# LM-071 — Spike and ADR: real-paper constants on the device

- **Status:** todo
- **Type:** spike
- **Size:** L
- **Depends on:** LM-038, LM-075
- **Specs:** domain-evaluation.md §19 item 2, §17.2, R-EV-47, R-EV-50; capture.md §17, §18 item 5, R-CP-17, R-CP-37, R-CP-53

## Goal

The second half of the real-paper test: measure what only the app on the phone can show, and set the provisional evaluation and capture constants for good in an ADR.

## Scope

**In:**
- Hermes timing of each evaluation stage on the reference phone against R-EV-50.
- 20 scans with the app: orientation with the phone held flat; a user cropping part of the sheet in the scanner's review screen (does `PAGE_SHAPE` catch it); output-check thresholds (§17); time from shutter to the confirm screen (target set by the ADR); the library cache folder names (R-CP-37); device-to-device transfer behaviour (R-CP-53).
- Pending pages copied off with LM-075's debug-only export.
- The ADR records the final values, using LM-058's measurements too; `EVALUATION_VERSION` bumped and goldens regenerated (reviewed diff) if any evaluation constant changes.

**Out:** the pass mark (LM-063).

## Acceptance

- The ADR is written, linked from `docs/README.md` and accepted by the user, with the measurement tables.
- Photos kept as fixtures show only paper, metadata stripped, source and licence per file (C-09, R-CP-61).
- `npm run verify` green after the constants change; snapshots (AC-EV-42) updated with the version bump.

## Notes

- **Needs the user:** real-paper drawings and scans on the reference phone; the user runs `eas build` for the build used.
- Split from LM-058 (user decision, 2026-12-02).
