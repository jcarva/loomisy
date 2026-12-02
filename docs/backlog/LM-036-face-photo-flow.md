# LM-036 — Face photo flow and drawing creation

- **Status:** todo
- **Type:** feature
- **Size:** L
- **Depends on:** LM-016, LM-017, LM-030, LM-032, LM-035, LM-040
- **Specs:** capture.md §4 (R-CP-3…R-CP-9, R-CP-11), R-CP-37, R-CP-45, R-CP-55…R-CP-57; gamification.md R-GM-7; product.md R-PR-9; AC-CP-1 (CAMERA), AC-CP-2, AC-CP-3, AC-CP-4, AC-CP-5, AC-CP-6, AC-CP-7, AC-CP-8, AC-CP-47

## Goal

The face side of capture as a service: take or pick a photo, normalise it, check it with landmarks and `construct`, rate it, hold the draft, and create the record.

## Scope

**In:**
- `CameraAdapter` (`expo-camera`, mirror off, `recordAudioAndroid: false`) and `PhotoPickerAdapter` (system picker, images only, single, pending result) (R-CP-3).
- Manifest: camera permission only; ImagePicker's extra permissions removed with plugin flags and `blockedPermissions` (R-CP-4, R-CP-55). This item updates the committed permission snapshot (check mechanism owned by LM-040) and asserts `CAMERA` is in it.
- Normalisation to the working photo (R-CP-5) through the image route of LM-030.
- Check, rate, draft in memory, record creation with `N`, `multPct`, `points`, `gamificationVersion` (R-CP-7, R-CP-8, R-GM-7); transient files deleted (R-CP-45).
- Camera permission request on first camera use, denied path data (R-CP-56, R-CP-57).

**Out:** redraw (LM-074); the screens S-07…S-12 (LM-050).

## Acceptance

- AC-CP-1 for `CAMERA` via LM-040's snapshot check on the prebuild output; AC-CP-3, AC-CP-4, AC-CP-6, AC-CP-7, AC-CP-8, AC-CP-47.
- Manual on the user's phone, recorded in `verify.md`: AC-CP-2 (picker opens with no permission dialog; the API 29 case on a second phone or stated as not covered) and AC-CP-5 (front camera not mirrored).

## Notes

- **Needs the user:** the manual checks on their phone; the user runs `eas build` (agents never run outward-facing EAS commands).
- AC-CP-2 asks for API 29 and API 33+; with no emulator on WSL2, coverage depends on the phones the user has.
