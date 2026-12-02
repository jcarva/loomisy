# LM-075 — Step-photo processing: checks, orientation, resampling, submit

- **Status:** todo
- **Type:** feature
- **Size:** L
- **Depends on:** LM-021, LM-030, LM-037
- **Specs:** capture.md R-CP-12, R-CP-13, R-CP-17…R-CP-23, R-CP-37, R-CP-45, R-CP-62 (`ImageAdapter`), R-CP-64; domain-evaluation.md R-EV-55…R-EV-59, R-EV-64; privacy.md R-PV-9, AC-PV-17; AC-CP-25, AC-CP-26, AC-CP-27 (on decoded JPEGs), AC-CP-28, AC-CP-29, AC-CP-30, AC-CP-31, AC-CP-33, AC-CP-37, AC-CP-48

## Goal

From the scanner's JPEG to a submitted pending page: the output checks, orientation and Turn, resampling to the paper size, and the hand-off to the submit service.

## Scope

**In:**
- Decode and scale the JPEG; measure and run `outputChecks` (R-CP-17); capture rejections are not attempts.
- Orientation at step 1 (Turn by 90°) and at k ≥ 2 (match stored orientation, Turn by 180°) (R-CP-18, R-CP-19); resample independently in x and y to the paper size (R-CP-20).
- Confirm-screen data and the submit hand-off to LM-032's submit service; the scanner JPEG deleted on submit, rescan, leaving, or at start (R-CP-45, R-EV-64).
- **The one debug-only export of pending pages:** in debug and fixture builds only, a copy of each submitted page goes to a debug-only folder in the app's private storage (the folder convention of LM-010 and R-CP-64), pulled with `adb pull`; no share or media module (AC-PV-17). Used by LM-071 and LM-063. Absent from production builds.

**Out:** the screens S-14…S-16 (LM-051, LM-052); running `evaluateStep` (LM-038).

## Acceptance

- AC-CP-25, AC-CP-26, AC-CP-27 on decoded JPEGs, AC-CP-28, AC-CP-29, AC-CP-30, AC-CP-37, AC-CP-48.
- A static check: the debug export code is not in the production bundle.
- Manual on the user's phone, recorded in `verify.md`: AC-CP-31 (no image left in the gallery or app storage, production-like build) and AC-CP-33 (network off, modules installed).

## Notes

- **Needs the user:** the manual checks; the user runs `eas build`.
- Split from the former single scanner item (architect, 2026-12-02).
