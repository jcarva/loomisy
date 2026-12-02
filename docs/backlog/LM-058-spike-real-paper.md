# LM-058 — Spike: early real-paper measurement

- **Status:** todo
- **Type:** spike
- **Size:** M
- **Depends on:** LM-010, LM-024
- **Specs:** domain-evaluation.md §19 item 2, R-EV-8, R-EV-17, §17.2 (`NEW_SEP_R`, `NEW_SEP_PX`, `REG_SCALE_MIN`/`MAX`, ink thresholds); capture.md §18 item 5, R-CP-17, §17 (`ASPECT_TOL`)

## Goal

Measure real pencil drawings scanned with Google's scanner early, before registration and matching are built, so their limits rest on data rather than guesses. First half of the real-paper test (user decision, 2026-12-02).

## Scope

**In:**
- The user draws one sheet and scans it 10 times under varied light (daylight, lamp, phone shadow, glare) with the LM-010 spike build, plus the capture scans (including sketch-pad pages); the scans are copied off with `adb pull` from the spike build's debug-only folder.
- In Node: run LM-024's ink extraction on the scans, and LM-021's R-CP-17 statistics if LM-021 is merged (otherwise the scans are kept and measured in LM-071).
- Report: pencil darkness of guide and construction lines against R-EV-8; skeleton jitter between scans against `NEW_SEP`; scanner aspect error, with an `ASPECT_TOL` proposal.

**Out:** on-device timing, shutter-to-confirm time, cache folder names, device transfer and the final constants ADR (LM-071).

## Acceptance

- A measurement note in the cycle's `verify.md` with the three tables (darkness, jitter, aspect error) and the `ASPECT_TOL` proposal.
- Scans kept as fixtures show only paper (no hands, faces or personal items), have metadata stripped, and are listed with source and licence (C-09, R-CP-61).
- Finished before LM-026 and LM-027 start.

## Notes

- **Needs the user:** drawing the sheet and scanning it on the reference phone with the spike build (the user runs `eas build` if a new build is needed).
- Spike code lives under `spikes/LM-058/`, outside the app bundle.
