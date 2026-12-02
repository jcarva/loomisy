# LM-069 — iOS privacy items (when iOS ships; after v1)

- **Status:** todo
- **Type:** feature
- **Size:** M
- **Depends on:** LM-062
- **Specs:** privacy.md R-PV-24, R-PV-35, §13 (iOS item row), §16 item 6

## Goal

Make the iOS build keep data out of backups and the app switcher, and prepare its App Privacy label, before iOS is released.

## Scope

**In:** `isExcludedFromBackup` on the database and drawing files; check whether excluded files are left out of a direct device-to-device migration; hide the app-switcher snapshot of face screens (R-PV-24); the privacy manifest and the App Privacy label ("Data Not Collected" if the iOS build has no transmitting SDK) with the policy URL (R-PV-35).

**Out:** publishing to the App Store (out of v1, 02-product §2.5).

## Acceptance

- A static check on the iOS project: backup exclusion set on the database and the `drawings/` and `pending/` folders; the privacy manifest present.
- Manual on an iPhone (needs the user): the app-switcher shows no face; recorded in `verify.md`.

## Notes

- **Deferred:** not needed for the v1 Android release; listed so the iOS privacy work is not lost.
- **Needs the user:** an iPhone for the manual check (C-12: no local iOS).
