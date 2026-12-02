# LM-040 — Android privacy hardening: backups, recents, logs and prebuild checks

- **Status:** todo
- **Type:** feature
- **Size:** M
- **Depends on:** LM-002, LM-010
- **Specs:** privacy.md R-PV-7, R-PV-12, R-PV-21, R-PV-22, R-PV-25, §13 (first app item row), AC-PV-3, AC-PV-4, AC-PV-16, AC-PV-21, AC-PV-22; capture.md R-CP-52, R-CP-53, R-CP-55, AC-CP-1, AC-CP-46; gamification.md AC-GM-31 (manifest part)

## Goal

The platform settings that keep data on the phone and out of the recents screen, with local checks on the prebuild output. The merged-manifest and Gradle checks run in CI builds (LM-060), since there is no Android SDK on WSL2.

## Scope

**In:**
- `dataExtractionRules` file excluding every domain in `<cloud-backup>` and `<device-transfer>`, via a config plugin (R-PV-22).
- `setRecentsScreenshotEnabled(false)` in `MainActivity.onCreate` on API 33+, via a config plugin or a small local Expo module; no `FLAG_SECURE` (R-PV-25).
- The app logger (codes and counts only) and stripping `console.*` from release builds (R-PV-12), if not already done in LM-002.
- **Local checks on the prebuild output** (`expo prebuild` needs no SDK): `AndroidManifest.xml` sources have `allowBackup` false, the extraction rules, no `hasFragileUserData`, the permissions declared by the app config against the committed snapshot from LM-010, no `POST_NOTIFICATIONS`; `MainActivity` has the guarded recents call and no `FLAG_SECURE`. This item owns the check mechanism and the snapshot file; later items (LM-036) update the snapshot.
- The same checks written so LM-060 can run them on the **merged** manifest of a CI build.

**Out:** running the merged-manifest and Gradle checks in CI (LM-060).

## Acceptance

- Prebuild-output parts of AC-PV-3, AC-CP-1, AC-CP-46, AC-PV-22 and AC-GM-31, run in `npm run verify` or a script it calls.
- AC-PV-21: no `console.*` survives in the release JS bundle.
- Manual on the user's phone, recorded in `verify.md`: AC-PV-16 (recents card on Android 13+ shows no face); AC-PV-4 (cloud and device-transfer backups contain no app file), with the `bmgr` method fixed in the item.

## Notes

- **Needs the user:** AC-PV-16 and AC-PV-4 on their phone; the user runs `eas build`.
- Config plugins are an architect-gated change (ADR-0002).
