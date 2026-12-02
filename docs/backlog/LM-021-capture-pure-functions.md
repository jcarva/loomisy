# LM-021 — Capture pure functions: paper, orientation, page checks, pending file, clean-up plan

- **Status:** todo
- **Type:** feature
- **Size:** L
- **Depends on:** LM-009, LM-020
- **Specs:** capture.md R-CP-13, R-CP-17, R-CP-18, R-CP-19, R-CP-23 item 2 (pending-file header), R-CP-24 (header check), R-CP-49, R-CP-63, §17; AC-CP-24, AC-CP-27, AC-CP-36 (`defaultPaperFor` part), AC-CP-41, AC-CP-48 (checks part), AC-CP-21 (plan part)

## Goal

The rest of capture's pure decisions, testable in Node: page sizes, orientation turns, the scanner-output checks, the pending-page file format and the start-up clean-up plan.

## Scope

**In:**
- Paper list and `defaultPaperFor(region, LETTER_REGIONS)` with the constant from LM-009 (R-CP-13).
- `pageSizeFor(paper, orientation)` and `orientationFor(scanWidth, scanHeight, storedOrientation)` (R-CP-18…R-CP-20).
- `outputChecks(stats, paper)` in table order with the provisional constants (R-CP-17, §17), plus the TypeScript measuring of those statistics (median luma, glare blobs, edge rise width in x and y) on an RGBA buffer, and simple synthetic test pages (light page, aspect, dark, glare blobs, blur, sketch-pad holes).
- Pending-page header encode and check (format version, width, height, CRC-32).
- `cleanupPlan(files, records)` (R-CP-49), quarantined folders never listed.

**Out:** decoding the scanner JPEG, rotation and resampling on the phone (LM-075).

## Acceptance

- AC-CP-24, AC-CP-27, AC-CP-41; `defaultPaperFor` part of AC-CP-36; the `outputChecks` part of AC-CP-48; AC-CP-21 (b) and (c) at plan level.
- A corrupted header or CRC is detected by the check.

## Notes

- The image-pipeline ADR (LM-030) may move the measuring to native code; the TypeScript version then stays as the reference for tests.
- Thresholds are provisional until LM-071; LM-058 proposes `ASPECT_TOL` first.
