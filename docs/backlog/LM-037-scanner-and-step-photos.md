# LM-037 — Page scanner adapter and availability probe

- **Status:** todo
- **Type:** feature
- **Size:** M
- **Depends on:** LM-010, LM-033
- **Specs:** capture.md R-CP-14, R-CP-15, R-CP-16, R-CP-62 (`DocumentScannerAdapter`); product.md R-PR-14 (probe result), R-PR-23 (service part); AC-CP-23, AC-CP-50, AC-CP-51

## Goal

The production `DocumentScannerAdapter` with the module chosen in LM-010: the R-CP-14 configuration, the three-way probe with the download request, scan, cancel and start failure.

## Scope

**In:** the native module and its config plugin; scanner start with basic mode, no filters, gallery import off, page limit 1, JPEG only (R-CP-14); the probe (available, not yet downloaded, unsupported) and the download request (R-CP-15); cancel returns quietly, start failure is `SCANNER_FAILED`; the probe result held for the session (R-PR-14); a fake adapter for tests and E2E; the iOS build stays green (a stub or the ADR's iOS route).

**Out:** what happens to the returned page (LM-075); the screens (LM-050, LM-052).

## Acceptance

- AC-CP-50, AC-CP-51; AC-CP-23's adapter part (the fake receives the R-CP-14 options).
- Manual on the user's phone, recorded in `verify.md`: AC-CP-23's scanner checks (no gallery-import control; the page is not mirrored).

## Notes

- **Needs the user:** a phone with Google Play services; the user runs `eas build`.
- Split from the former single scanner item (architect, 2026-12-02) so the new-drawing flow (LM-050) depends only on the probe.
