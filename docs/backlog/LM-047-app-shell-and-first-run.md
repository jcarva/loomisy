# LM-047 — App shell, start screen and first run

- **Status:** todo
- **Type:** feature
- **Size:** L
- **Depends on:** LM-033, LM-043, LM-046
- **Specs:** product.md §3.1, §3.2, R-PR-8, R-PR-10, R-PR-16…R-PR-19, R-PR-78 (process death), AC-PR-2, AC-PR-3, AC-PR-4, AC-PR-5, AC-PR-56; privacy.md R-PV-28, R-PV-34, R-PV-39, AC-PV-12 (S-02 page 3 part); capture.md R-CP-13 (region default), R-CP-56; design-system.md R-DS-34

## Goal

The navigation skeleton with Home as the hub, the start screen driven by the start sequence, and the four first-run pages.

## Scope

**In:**
- Expo Router stack with Home as root (R-PR-8); a committed route allow-list mapped to §3.1, extended by each later screen item (AC-PR-56).
- S-01: progress while starting; `STORE_UNAVAILABLE` with "Try again" (R-PR-16).
- S-02: Welcome (age line, Welcome illustration), How it works, Privacy (R-PV-39 order, link to S-21), Paper with the region default from a `RegionAdapter` (R-PR-17, R-CP-13); "Get started" disabled until start step 6, retry on start error (R-PR-18); no permission asked (R-PR-19).
- The writes-disabled state exposed to screens with `product.common.loading` (R-PR-10).
- A placeholder Home until LM-048.

**Out:** Home and Progress (LM-048); S-21 content (LM-056).

## Acceptance

- AC-PR-2, AC-PR-3, AC-PR-4, AC-PR-5, AC-PR-56 (for the routes that exist), AC-PV-12's S-02 page 3 part.
- Back on page 1 leaves the app; no skip control (R-PR-17).

## Notes

- S-02 page 3 is the prominent disclosure of the scanner metrics (R-PV-34); it is not skippable.
- Optional: the screens may be built against the start-service interface with a fake, so work can start before LM-033 merges; the dependency stays for the item's merge.
