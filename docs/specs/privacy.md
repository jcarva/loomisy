# Spec: privacy (what stays on the phone, deletion, backups, store labels, age rating)

> Status: **approved by the user, 2026-12-01.** All sections approved; open questions decided (§17). Revised once after the architect's review; this spec gathers decisions already made in the approved specs and ADRs and turns them into testable rules, user-facing texts and store declarations; it re-decides nothing they decided. Amended 2026-12-02 (privacy.intro.scanner attributes the image claim to Google, decided by the user with LM-003). Amended 2026-12-02 (inventory rows 17 and 19: the invalid-state copy and the internal `dbCleanupPending` setting, and AC-PV-6 allows that key to remain until the database clean-up succeeds, from ADR-0006).

Related: [01-context.md](../01-context.md) (C-07, C-08, C-09, C-10), [02-product.md](../02-product.md) (P-07, P-08, P-09, P-10, P-11), [ADR-0002](../adr/0002-expo-managed-workflow.md), [ADR-0003](../adr/0003-on-device-processing.md), [capture.md](capture.md) (approved 2026-12-01; R-CP-2, R-CP-4, R-CP-9, R-CP-23, R-CP-29, R-CP-35…R-CP-37, R-CP-41, R-CP-45…R-CP-60, §14, §18, PQ-1, PQ-2), [gamification.md](gamification.md) (approved 2026-12-01; R-GM-9, R-GM-15, R-GM-31, R-GM-32, §11, GQ-12), [domain-evaluation.md](domain-evaluation.md) (approved 2026-12-01; R-EV-18, R-EV-64, R-EV-65, R-EV-68), [domain-complexity.md](domain-complexity.md) (approved 2026-12-01; R-CX-1, R-CX-12), [domain-construction.md](domain-construction.md) (approved 2026-12-01; R-OUT-10), [product.md](product.md) (approved 2026-12-01; R-PR-3, R-PR-7, R-PR-10, R-PR-11, R-PR-13, R-PR-14, R-PR-17, R-PR-30, R-PR-52, R-PR-64, R-PR-65, R-PR-67, R-PR-69, PRQ-5, §17 item 4). §14 traces every requirement those specs place on this one.

## 1. Purpose

Loomisy handles photos of faces, which many privacy laws treat as sensitive. Its promise is simple: photos and face data stay on the phone (C-07). This spec makes that promise exact and checkable:

- an **inventory** of every piece of data the app creates or holds, where it lives, whether it is face-derived, how long it is kept and how it is deleted (§4);
- the **network** boundary: what the app's own code may do, and the outbound traffic that comes from Google's libraries and the operating system (§3);
- **deletion** of one drawing, of all data, and by uninstalling (§5); **backups** and phone-to-phone transfer (§6); the **recents preview** (§7);
- **photos of other people** (§8) and the **age** line and ratings (§9);
- the **store declarations**: Google Play Data safety, content rating, target audience, privacy policy, and the Apple label for the later iOS build (§10);
- the **user-facing texts**, as translation keys (§11), and the **ADR-0003 amendment** wording (§12).

## 2. Scope

**In scope (v1):** the rules above for the Android app; the content of S-02 page 3, S-21 Privacy and S-22 Delete all data, and the S-07 note (screens placed by `product.md`); the Play Console answers; the contents and hosting of the privacy policy; the iOS label and backup rule, prepared for when iOS ships.

**Out of scope (v1):**
- Screen layouts and visual style (`design-system.md`); navigation (`product.md`).
- How files and records are stored, migrated and repaired (storage ADR); what capture keeps and when it deletes it (`capture.md` §10, which this spec only lists).
- Legal advice. Where a law may apply (§9, VQ-9), this spec records the user's decision to check it.
- Accounts, sync, backup, export, sharing, analytics, crash reporting, ads (P-07, R-PR-7). Any of them later needs an ADR and a revision of this spec.

## 3. Network

**R-PV-1. Photos and face data stay on the phone.** Every inventory item (§4) marked "No" in its "Leaves the phone" column lives only in the app's private storage or in memory, and no code path sends it anywhere (C-07, R-CP-2, R-EV-65, R-OUT-10, R-CX-12). The only data that leaves the phone is the scanner's usage metrics (R-PV-4 item 1, R-PV-5), sent by Google's library, never by the app's own code.

**R-PV-2. The app's own code makes no network call.** Code in `src/` and `app/` uses no `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource` or `navigator.sendBeacon`, and no network library. Every asset (fonts, images, illustrations, the landmark model) is bundled; nothing is loaded from a URL. The only URLs in the app are the privacy policy and, if shown, the source repository; tapping them opens the **system browser** (an action of the user, in another app). There is no in-app web view.

**R-PV-3. No data-sending SDKs.** The app includes no analytics, attribution, crash-reporting, ads, remote-config or push SDK, and no over-the-air update client unless an ADR changes VQ-8 (C-07). A dependency check enforces a denylist (AC-PV-2). Adding any library that transmits data needs an ADR and an update of §10 before release.

**R-PV-4. Outbound traffic outside the app's own code.** Only these, each stated to the user (§11):
1. **Google's ML Kit document scanner** (capture R-CP-2, R-CP-14). Its ML models and UI are delivered and run by Google Play services on the phone. ML Kit's terms say input images and results are not sent to Google, and that the APIs send **performance and usage metrics** to Google, which the app must disclose. The scanner library also brings Google's `datatransport` logging components into the app (verified 2026-12-01 in the library's published dependency list: `transport-runtime`, `transport-backend-cct`). So the metrics are uploaded **from the app's own process** by that library, not only by Play services; the scanner ADR confirms the details (§16 item 1).
2. **Google Play services downloads and updates the scanner modules and models** (first use: `SCANNER_DOWNLOAD_NEEDED`, R-CP-15). Play services makes these connections, under its own identity, not the app.
3. **The system photo picker** may download a photo the user keeps with a cloud provider, onto the phone, before handing it to the app (R-CP-2). That is the operating system fetching the user's own photo; the app never uploads it.
4. **Android's own diagnostics.** If the user allows usage and diagnostics sharing in the phone's settings, Android may report the app's crashes and freezes to Google (Android vitals). This is the operating system, with no SDK in the app.

**R-PV-5. What ML Kit's metrics contain.** Per Google's ML Kit data disclosure for Android (which lists the data collected by all ML Kit features; the document scanner has no entry of its own as of 2026-12-01, so these common rows are taken as the worst case): device information (manufacturer, model, OS version and build, available ML accelerators); app information (package name, app version); identifiers (a device identifier for Play services ("thin") features, and per-installation identifiers that Google says are not meant to identify a user or device); performance metrics such as latency; API configuration such as image format and resolution; input and output sizes; feature version; event types (initialisation, model download, detection) and error codes. Google states this data is encrypted in transit (HTTPS) and not transferred to third parties. ML Kit's terms say Google uses it to measure performance, debug, maintain and improve the APIs, and detect misuse or abuse. **Not sent:** images, pages, scan results, faces, landmarks, constructions, ratings, references, scores, drawing records or settings.

**R-PV-6. The landmark model.** The face-landmark model ships inside the app and makes no network call. If the landmark ADR (ADR-0003 spike) picks a library that downloads models or sends metrics (for example ML Kit face detection), this spec's §3, §10 and §11 are updated, and approved, before release.

**R-PV-7. Network permissions.** The merged manifest has the permissions of capture R-CP-55 plus `INTERNET` and `ACCESS_NETWORK_STATE`, kept in v1 (VQ-1). `INTERNET` is declared by Expo's base template, is needed by React Native in development (Metro, the development client) and is declared by the scanner's `transport-backend-cct`; `ACCESS_NETWORK_STATE` is declared by `transport-runtime`, which schedules its upload jobs with a required network type. No other network-related permission is added. The full permission list is pinned by a committed snapshot (AC-PV-3).

## 4. Data inventory

**R-PV-8. Inventory.** The app holds exactly the data below. A new kind of data needs a row here first. "Face-derived" means computed from, or drawn after, the user's face photo; it is handled as sensitive (C-07, R-EV-68).

| # | Data | Where | Face-derived | Kept until | Deleted by | Leaves the phone |
|---|---|---|---|---|---|---|
| 1 | Camera photo, picker copy, resize outputs (face flow) | Libraries' cache sub-folders (R-CP-37) | Yes | Working photo written or draft dropped | R-CP-45; start clean-up R-CP-49 | No |
| 2 | Draft: working photo (cache), construct input, construction, rating (memory) | Cache + memory | Yes | N confirmed or draft dropped; process end | R-CP-8 | No |
| 3 | Landmark library's raw output | Memory only, never stored (R-CP-9) | Yes | End of the face check | Garbage collected | No |
| 4 | Working photo (JPEG, no metadata, R-CP-5) | `drawings/<id>/` | Yes | The user deletes the drawing, finished or not (R-CP-46, PQ-1, PQ-2) | Delete drawing, delete all, uninstall | No |
| 5 | Construct input: landmarks, pose, image size, face count and sizes, adapter and model versions (R-CP-9) | Database record | Yes | As row 4 | As row 4 | No |
| 6 | Construction (`model`, `stages`, `lines`) (R-OUT-10) | Database record | Yes | As row 4 | As row 4 | No |
| 7 | Step plan (`planSteps`) | Database record | Yes | As row 4 | As row 4 | No |
| 8 | Rating (`version`, `score`, `tier`, `basePoints`, `reasons`) (R-CX-1, R-CX-12) | Database record | Yes | As row 4 | As row 4 | No |
| 9 | Scanner JPEG (the cropped page) | Scanner result location / cache | Yes (the user's drawing after the face) | Submit, "Scan again", leaving the confirm screen, next start (R-CP-45) | Capture | No |
| 10 | The scanner's own camera photo | Inside Google Play services | Yes | Outside the app's control (accepted exception R-EV-64) | Not by the app | Outside the app; Google states the scan runs on the phone |
| 11 | Pending page (`pending/<attemptId>.rgba`) | App files | Yes | Its result is recorded (R-CP-48) | Capture; delete drawing; delete all | No |
| 12 | Overlay page buffer (R-PR-52) | Memory only | Yes | Live S-17 closes or the app goes to the background | Released | No |
| 13 | Reference file: the user's lines of the passed steps (R-EV-18, R-EV-68) | `drawings/<id>/` | Yes | Next pass, restart, finishing pass, deletion (R-CP-47) | Capture | No |
| 14 | Attempts: status, reason, scores, dates, orientation, versions (R-EV-61) | Database record | No (scores and codes; kept with the drawing) | As row 4 | As row 4 | No |
| 15 | Other record fields: `drawingId`, `schemaVersion`, `appVersion`, dates, `face.source`, `face.width`, `face.height`, N, multiplier, points, paper, progress, restarts (R-CP-29) | Database record | No | As row 4 | As row 4 | No |
| 16 | Quarantined record and its folder (R-CP-42) | Database + `drawings/<id>/` | Yes | The user deletes it | Delete drawing, delete all | No |
| 17 | Gamification `stateVersion` and awards `{ points, finishedOn, gamificationVersion, N }` by `drawingId` (R-GM-9, R-GM-31). If the stored state is ever invalid, a copy of it is kept in the database (table `gamification_invalid`, never read back by the app) until delete-all ([ADR-0006](../adr/0006-on-device-storage.md) §7) | Database (gamification state) | No, by decision (GQ-12, R-PV-10) | Delete all data | Delete all, uninstall | No |
| 18 | Streak `{ current, longest, lastActiveDate }` (in the same state, with `stateVersion`) | Database (gamification state) | No | Delete all data | Delete all, uninstall | No |
| 19 | Settings: onboarding done, paper default, guidance seen, step-view mode (R-PR-11). Also the internal key `dbCleanupPending`, which holds no user data: written last by the delete-all transaction and deleted after a successful database clean-up ([ADR-0006](../adr/0006-on-device-storage.md) §10) | Database | No | Delete all data | Delete all, uninstall | No |
| 20 | Session state: scanner probe result, award outcome, pending-lost markers, cached records and state (R-PR-14) | Memory only | Cached records: yes | Process end | Delete all resets it; process end | No |
| 21 | Decoded face images, thumbnails, sketch renders (R-PR-13) | Memory only, no disk cache | Yes | Screen closes | Released | No |
| 22 | Device region (paper default, R-CP-13) | Read when needed; only the chosen paper is stored | No | Not stored | — | No |
| 23 | ML Kit metrics queue: `transport-runtime` keeps a SQLite event store; any ML Kit installation identifier | App private storage, owned by the libraries | No | Uploaded or dropped by the library | Not by the app unless the scanner ADR finds it safe (R-PV-17) | **Yes**: R-PV-5 |
| 24 | Scanner modules and models | Google Play services | No | Managed by Play services | Not the app's | — |
| 25 | Logs (logcat) | Android system log | No (R-PV-12) | Android's log buffer | Android | No |

**R-PV-9. No copies outside private storage.** No face-derived item is written to the gallery, shared storage, external files directory, clipboard, share sheet or any other app (R-CP-23, R-CP-45, R-PR-7). The app includes no media-library, sharing or clipboard-image module.

**R-PV-10. Awards hold nothing from the face.** An award holds only `points`, `finishedOn`, `gamificationVersion` and `N`, keyed by a random `drawingId` (R-GM-3, R-GM-9, GQ-12). **Known limit (accepted by the user, 2026-12-01):** a kept award's `points` and `N` give back the drawing's base points exactly: one of 21 values, a coarse difficulty score derived from the head's angle. That cannot rebuild a face, a photo or a sketch. Awards are therefore treated as **not face-derived, by decision**, and may outlive the drawing (R-PV-14).

**R-PV-11. Storage at rest.** All data lives in the app's private storage only, protected by Android's file-based encryption while the phone is locked. The app adds **no app-level encryption** in v1, and no text claims it does (R-PV-38). The storage ADR records this and supersedes ADR-0002's `expo-secure-store` line for this data (§13).

**R-PV-12. Logs.** No log line, in any build, contains face-derived data, pixel values, file paths or record contents; logs carry codes and counts only. Release builds strip `console.*` calls (a Babel transform or a lint rule, the architect's choice). Checked by AC-PV-21.

## 5. Deletion

**R-PV-13. Delete one drawing.** As capture R-CP-35 and R-CP-50: one transaction removes the record (with any pending attempt), then its folder and pending page are deleted; leftovers after a crash go at the next start (R-CP-49). No derived image remains (R-PR-13). Confirmation and wording: product R-PR-59.

**R-PV-14. What survives deleting one drawing.** Its award, if finished (R-GM-15): total points, level and streak do not change. Nothing else. Why: points reward practice that happened and levels never drop (GQ-9, R-GM-21), and the award holds nothing from the face (R-PV-10).

**R-PV-15. Delete all data: what it clears.** Everything the app holds, back to a fresh install:
1. every drawing record (finished, unfinished, quarantined), with attempts, pending attempts, restarts, ratings, constructions and construct inputs;
2. every file in `drawings/` and `pending/`, and every file in capture's and the libraries' cache sub-folders (R-CP-51);
3. the gamification state, reset to its initial value (no awards, streak 0, 0, `null`; R-GM-32, gamification §11);
4. every setting of R-PR-11 (onboarding done, paper default, guidance seen, step-view mode) and capture's settings (R-CP-51);
5. the session state of R-PR-14 and any face-flow draft (R-CP-8).

**R-PV-16. Delete all data: order.** It runs in the write queue (R-CP-40), is disabled while writes are disabled (R-PR-10) and is reached only from S-19 with a confirmation (R-PR-65):
1. **one exclusive transaction** deletes items 1, 3 and 4 of R-PV-15 together, so there is never a state with settings cleared and records kept, or the reverse;
2. after the commit, the database leaves no deleted rows behind in its free pages or write-ahead log (the storage ADR picks `PRAGMA secure_delete`, or a WAL checkpoint followed by `VACUUM`);
3. the files of item 2 are deleted; any left after a crash are orphans, removed at the next start (R-CP-49 already removes folders and pending files with no record);
4. memory is reset (item 5) and the navigation stack is replaced so S-02 is its root (R-PR-65).

If the transaction fails, nothing is deleted and S-22 shows `privacy.deleteAll.failed`. A check still running finishes into a no-op (R-CP-41, R-PR-15); no record, award, streak day or pending-lost marker reappears.

**R-PV-17. Delete all data: the result.** After it, and after the next start, the app's private files, database and cache hold the same file names as a fresh install after its first start, except library-owned files that hold no face data: the ML Kit metrics queue and any ML Kit installation identifier (inventory row 23). The scanner ADR says whether clearing those is safe; until then delete-all leaves them. The next start shows S-02 and the next "New drawing" runs the scanner probe again (AC-PR-40).

**R-PV-18. What delete-all does not touch, said plainly.** The user's original photos in their gallery or cloud (the app only ever read a copy, R-CP-4); the camera permission (an Android setting the user controls); usage data Google already received from the scanner; the scanner's own camera photo inside Play services (R-EV-64); the scanner modules in Play services.

**R-PV-19. Uninstall.** As capture R-CP-52: Android removes the app's private storage; the manifest does not set `hasFragileUserData`, so Android does not offer to keep the data.

**R-PV-20. Honest deletion wording.** As capture R-CP-54: "removed from this phone" or "deleted from this app", never "permanently erased" or "unrecoverable".

## 6. Backups and new phones

**R-PV-21. No cloud backup.** The app sets `android:allowBackup="false"` (capture R-CP-53, ADR-0003). This answers gamification §11 and evaluation R-EV-68: Android Auto Backup includes **none** of the drawing records, attempts, references, files, gamification state or settings.

**R-PV-22. No phone-to-phone transfer** (VQ-2, decided). On Android 12+, some manufacturers still copy app data in a device-to-device transfer when `allowBackup` is false (Android's backup documentation). The app therefore also sets `android:dataExtractionRules` to a file whose `<cloud-backup>` and `<device-transfer>` sections each **exclude every domain**: `root`, `file`, `database`, `sharedpref`, `external`, `device_root`, `device_file`, `device_database`, `device_sharedpref`. It is added through a config plugin. No `<cross-platform-transfer>` section is declared. The effect is checked on a device (AC-PV-4).

**R-PV-23. The consequence, stated.** Changing or resetting the phone starts Loomisy fresh: drawings, points, level and streak do not move with the user in v1 (ADR-0003, "progress is lost with the phone"). The first-run page and S-21 say so (§11). There is no export or import (R-PR-7). Revisiting this needs an ADR (R-CP-53).

**R-PV-24. iOS, when it ships.** iOS backs up an app's `Documents` and `Library` folders (except `Library/Caches` and `tmp`) to iCloud or the computer by default. The iOS build marks the database and the drawing files as excluded from backup (`isExcludedFromBackup`). The iOS item also checks whether excluded files are left out of a direct device-to-device migration, and hides the app-switcher snapshot of face screens (the iOS counterpart of R-PV-25).

## 7. The recents preview

**R-PV-25. Recents preview** (VQ-3, decided). On Android 13+ (API 33) the app turns off the screenshot Android takes for the recents (overview) card, by calling `Activity.setRecentsScreenshotEnabled(false)` in `MainActivity.onCreate`, so a face never shows in the app switcher; Android shows a placeholder instead. The call is added by a config plugin or a small local Expo module (architect's choice), **not** `expo-screen-capture`, which uses `FLAG_SECURE`. User screenshots and screen recording stay allowed: the photo is the user's, and a screenshot is the user's own choice. `FLAG_SECURE` is not used. On Android 10–12 the preview is not hidden; the item records what those versions show. Checked by AC-PV-16 and AC-PV-22.

## 8. Photos of other people

**R-PV-26. The note.** S-07 shows `privacy.face.someoneElse` under the source buttons (R-PR-30), and S-21 repeats it. It asks the user to use only photos they may use and to ask the person first, and says the photo stays on the phone. It does not block, check or ask anything: the app cannot verify consent and collects nothing about the person.

**R-PV-27. Store material.** Store screenshots, the feature graphic and any promotional video use generated faces only, with source and licence recorded per image (C-09, P-11); no real person's face. Checked by AC-PV-23.

## 9. Age

**R-PV-28. The age line.** S-02 page 1 keeps `product.welcome.age` as approved ("Loomisy is made for ages 13 and up."); this spec confirms it as the final wording (PRQ-5). S-21 adds `privacy.screen.age`. There is **no age gate and no age question** (PRQ-5, R-PR-3): asking would collect personal data the app otherwise never asks for.

**R-PV-29. Target audience (Play Console, "Target audience and content").** Age groups: **13–15, 16–17, 18 and over** (P-10). None under 13, so Google Play's Families policy does not apply and the app does not opt into it. "Could the app unintentionally appeal to children?": **No**; the store listing avoids child-styled art, characters or wording (Play may otherwise ask for the Families requirements). Play notes that the 13–15 and 16–17 groups may count as children under some local laws; the US state app-store laws are checked at submission (VQ-9).

**R-PV-30. Content rating (IARC questionnaire).** Category: **Reference, News, or Educational** (to confirm at submission; the app is a drawing course with game mechanics, not a game). Expected answers, all **No**: violence, fear, sexuality or nudity, bad language, controlled substances, crude humour, gambling or simulated gambling; users can interact or exchange content; shares the user's location; digital purchases; unrestricted internet access (the system-browser links of R-PV-2 are not in-app browsing). The ratings are issued by IARC from these answers; the expected result is the lowest tier (for example PEGI 3, ESRB Everyone), recorded at submission. The content rating describes content; the 13+ audience is set by R-PV-29.

**R-PV-31. No ads, no purchases.** Play's ads declaration: **no ads**. No in-app products (R-PR-7).

## 10. Store declarations

**R-PV-32. Google Play Data safety** (VQ-6, decided: collected and shared). Play counts as "collected" any user data transmitted off the device by the app, **including by SDKs in it**. It counts as "shared" any transfer to a third party, including directly by an SDK to its provider, **unless** the recipient is a service provider that processes the data only on the developer's behalf and instructions. ML Kit's terms state Google's own purposes for the metrics (R-PV-5), so the service-provider exception is not claimed. The data types below are **this spec's mapping** of Google's ML Kit disclosure onto Play's types, not names Google gives them.

| Question | Answer |
|---|---|
| Does the app collect or share any of the required user data types? | **Yes** (ML Kit scanner metrics only) |
| Is all collected data encrypted in transit? | **Yes** (Google: HTTPS) |
| Do you provide a way for users to request deletion? | **No**: the app cannot delete data held by Google; all data the app itself holds is deleted on the phone (§5) and never collected |
| App info and performance → **Diagnostics** | **Collected and shared**; not ephemeral; **required** (cannot be turned off); purposes **Analytics** and **Fraud prevention, security and compliance** |
| **Device or other IDs** | **Collected and shared**; not ephemeral; required; purposes **Analytics** and **Fraud prevention, security and compliance** |
| Photos and videos; Personal info; Location; Contacts; Messages; Health; Financial; Audio; Files; Calendar; Web browsing; App activity; Crash logs | **Not collected**: photos, pages and results are processed only on the phone; the app has no crash-reporting SDK (Android vitals is the OS, R-PV-4 item 4) |

The store listing may say "Photos stay on your phone" but **not** "No data collected" or "No data shared" (§12 row 4).

**R-PV-33. Privacy policy.** Google Play requires a privacy policy link for every app, including apps that collect nothing, both in Play Console and inside the app. Requirements on the document:
- clearly titled as a privacy policy; names the app and the developer as shown on the store listing; gives a privacy contact: a dedicated privacy email the user creates before store submission (VQ-5), written as the placeholder `<privacy contact address>` until then;
- states what the app accesses and keeps (the inventory of §4 in plain words), that it is processed and stored only on the phone, the retention and deletion rules (§5), backups (§6), the scanner metrics as collected and shared with Google, with a link to Google's ML Kit terms (R-PV-5, R-PV-32), the picker and Android diagnostics (R-PV-4), the age line (§9), and that there are no accounts, ads, analytics or crash-reporting SDKs;
- hosted on GitHub Pages from this repository (VQ-4; the user enables Pages): an active, public, non-geofenced URL, not a PDF; every change goes through a PR;
- linked from S-21 (`privacy.screen.policy`, opens the system browser) and from Play Console;
- texts match §11; the policy is longer, the app's texts are the summary.

**R-PV-34. Prominent disclosure** (VQ-7, decided). Play's User Data policy asks for an in-app disclosure, shown in normal use, when data use may fall outside what users expect. The first-run privacy page (S-02 page 3, not skippable, PRQ-6) shows the scanner line (`privacy.intro.scanner`) before any scan can happen, and S-21 repeats it with detail. No separate consent dialog in v1.

**R-PV-35. Apple App Privacy label** (iOS, when it ships; P-08). Apple counts data as "collected" only when it is sent off the device and kept longer than needed to serve a request in real time, including by third-party SDKs; data processed only on the device is not collected. The iOS build uses Apple's VisionKit document camera (capture §18 item 1, to confirm), not ML Kit. If the iOS build has no ML Kit or other transmitting SDK, and the landmark library sends nothing (R-PV-6), the label is **Data Not Collected**. The privacy policy URL of R-PV-33 is given. The iOS privacy manifest declares the required-reason APIs the app and its libraries use (Expo `ios.privacyManifests`).

**R-PV-36. Re-check on change.** Each release checks this section against the shipped dependencies: any new or updated library that transmits data, or a change to Google's ML Kit disclosure or terms, updates §3, §10 and §11 before release. The release checklist and the dependency denylist (AC-PV-2) carry this.

## 11. User-facing texts

**R-PV-37. Keys and limits.** Every privacy text is a `privacy.*` translation key (P-09), at most 120 characters in English, with plural forms where a count appears, and matches neither `/\b(ai|smart|intelligen\w*|accura\w*|perfect\w*|permanent\w*|unrecoverable)\b/i` (R-CP-60) nor `/\b(lose|lost|broke|broken|hurry|last chance)\b/i` (R-PR-67).

**R-PV-38. Honest privacy claims** (C-08). Texts and the store listing never claim more than is true. Not allowed: "no data is collected", "no data shared", "nothing leaves your phone", "nothing is copied off", "100 % private", "anonymous", "fully offline", "encrypted" (the app adds no encryption of its own, R-PV-11). Allowed, because exact under R-PV-1…R-PV-7, R-PV-21 and R-PV-22: "Photos stay on this phone", "Loomisy has no server", "never your images". This confirms capture's "Photos stay on this phone" (`capture.permission.cameraWhy`, iOS `NSCameraUsageDescription`, R-CP-58) as final wording. Checked by AC-PV-11.

**R-PV-39. First run, S-02 page 3** (R-PR-17; replaces product's interim content, which it covers). In order: `privacy.intro.title`, `.onPhone`, `.noAccount`, `.scanner`, `.backup`, then the link `privacy.intro.more` → S-21.

**R-PV-40. S-21 Privacy** (R-PR-64). Readable offline, inside the app. In order: what stays on the phone (`privacy.screen.onPhone.*`, `.scans`, `.overlay`); Google's page scanner (`privacy.screen.scanner.*`); the photo picker and the camera (`privacy.screen.picker`, `.camera`); Android diagnostics (`privacy.screen.vitals`); backups and new phones (`privacy.screen.backup.*`); photos of other people (`privacy.screen.people.heading`, `privacy.face.someoneElse`); age (`privacy.screen.age`); deleting (`privacy.screen.delete.*`); the policy link (`privacy.screen.policy`, with the accessibility hint `privacy.screen.policyHint`).

**R-PV-41. S-22 Delete all data** (R-PR-65). Shows `privacy.deleteAll.title`; what will be removed, with counts from the store: `privacy.deleteAll.count` (every record, quarantined ones included) or `.countNone`, `privacy.deleteAll.progress` (total points) or `.progressNone`, and `.settings`; what is not touched (`.notTouched`, `.google`); and the button `privacy.deleteAll.button` (disabled while writes are disabled, R-PR-10). Tapping it opens one confirmation dialog: `privacy.deleteAll.confirmTitle`, `.confirmBody`, `.confirmButton` and Cancel (`product.common.cancel`, no confirm-shaming, R-PR-70). While it runs: `privacy.deleteAll.working`. On failure: `privacy.deleteAll.failed`. On success: S-02 (R-PV-16).

**R-PV-42. Draft texts** (English; wording approved with this spec).

| Key | Draft |
|---|---|
| `privacy.intro.title` | Your photos stay on this phone |
| `privacy.intro.onPhone` | Face photos and sketches are kept only on this phone; scans of your drawing are checked here, then deleted. |
| `privacy.intro.noAccount` | No account, no ads, and Loomisy has no server. |
| `privacy.intro.scanner` | Google's page scanner sends Google usage data, like phone model and errors. Google says never your images. |
| `privacy.intro.backup` | Android backup is off, so a new or reset phone starts Loomisy fresh. |
| `privacy.intro.more` | More about privacy |
| `privacy.screen.title` | Privacy |
| `privacy.screen.onPhone.heading` | What stays on this phone |
| `privacy.screen.onPhone.body` | Your face photos, the face points found in them, sketches, ratings, step results, points and settings. |
| `privacy.screen.onPhone.never` | Loomisy has no account or server, and sends none of this anywhere. |
| `privacy.screen.scans` | Scans of your drawing are checked here, then deleted. Loomisy keeps the result and your last passed step's lines. |
| `privacy.screen.overlay` | "Show the target on your page" uses the scan in memory only. It is never saved. |
| `privacy.screen.scanner.heading` | Google's page scanner |
| `privacy.screen.scanner.onDevice` | The page scanner comes from Google Play services and runs on this phone. Google says images aren't sent. |
| `privacy.screen.scanner.metrics` | Google's terms say it sends usage data: phone model, Android and app version, IDs, timings and errors. |
| `privacy.screen.scanner.download` | The first time, Google Play services may download the scanner. That needs an internet connection. |
| `privacy.screen.scanner.photo` | The scanner takes its photo inside Google Play services. Loomisy only receives the cropped page. |
| `privacy.screen.picker` | If you choose a photo stored online, your phone may download it first. Loomisy never uploads it. |
| `privacy.screen.camera` | Loomisy asks for the camera only when you take a face photo. Choosing a photo needs no permission. |
| `privacy.screen.vitals` | If you share diagnostics in your phone's settings, Android may send Google crash reports for Loomisy. |
| `privacy.screen.backup.heading` | Backups and new phones |
| `privacy.screen.backup.body` | Loomisy turns off Android backup and asks Android not to copy its data to a new phone. |
| `privacy.screen.backup.newPhone` | On a new or reset phone, Loomisy starts fresh. Drawings and points can't be moved in this version. |
| `privacy.screen.people.heading` | Photos of other people |
| `privacy.face.someoneElse` | Use photos you're allowed to use. If it shows someone else, ask them first. It stays on this phone. |
| `privacy.screen.age` | Loomisy is made for ages 13 and up. It never asks for your age, name or email. |
| `privacy.screen.delete.heading` | Deleting |
| `privacy.screen.delete.body` | Delete one drawing from its menu, or everything with Delete all data. Uninstalling removes it all too. |
| `privacy.screen.delete.points` | Points from a deleted drawing stay. They keep only the points, steps and date, not your photo or sketch. |
| `privacy.screen.policy` | Read the full privacy policy |
| `privacy.screen.policyHint` | Opens in your browser |
| `privacy.deleteAll.title` | Delete all data |
| `privacy.deleteAll.count` | one: This removes your drawing, with its photo, sketch and results. · other: This removes your {count} drawings, with their photos, sketches and results. |
| `privacy.deleteAll.countNone` | You have no drawings yet. |
| `privacy.deleteAll.progress` | one: Your {count} point, your level and your streak go back to the start. · other: Your {count} points, your level and your streak go back to the start. |
| `privacy.deleteAll.progressNone` | You have no points yet; your streak goes back to the start. |
| `privacy.deleteAll.settings` | Your settings are cleared, and Loomisy opens with the welcome pages like a new install. |
| `privacy.deleteAll.notTouched` | Photos in your gallery or cloud are not touched. Loomisy only removes its own copies. |
| `privacy.deleteAll.google` | Usage data the scanner already sent to Google is held by Google, not by Loomisy. |
| `privacy.deleteAll.button` | Delete all data |
| `privacy.deleteAll.confirmTitle` | Delete everything? |
| `privacy.deleteAll.confirmBody` | All drawings, photos, points and settings will be removed from this phone. This can't be undone. |
| `privacy.deleteAll.confirmButton` | Delete everything |
| `privacy.deleteAll.working` | Deleting… |
| `privacy.deleteAll.failed` | Loomisy couldn't delete your data, so nothing was removed. Please try again. |

The scanner lines (`privacy.intro.scanner`, `privacy.screen.scanner.metrics`) stay even if `INTERNET` is removed later (VQ-1): removing it never proves that nothing is sent.

## 12. ADR-0003 amendment (wording to apply in an ADR, not here)

Capture §18 items 1 and 4 require ADR-0003 to be amended; ADR-0003 itself is not edited by this spec. Proposed replacement lines:

| ADR-0003 line (current) | Replacement | Applied in |
|---|---|---|
| Decision: "Photos are kept in the app's private storage only as long as a drawing needs them, and the user can delete them." | "A drawing's face photo and the data derived from it (landmarks and pose, construction, steps, rating, reference) are kept in the app's private storage **until the user deletes the drawing, finished or not, or all data** (capture R-CP-46, PQ-1, PQ-2). Step scans are deleted once checked. Nothing is kept outside the app's private storage, except the scanner's own camera photo, which stays inside Google Play services outside the app's control (accepted exception R-EV-64)." | Storage ADR or a privacy ADR |
| Decision: "No analytics, ads or crash-reporting SDK in v1 without a new ADR." | Keep, and add: "One SDK exception is accepted: Google's ML Kit document scanner sends performance and usage metrics to Google; Google's terms state that images and results are not sent (privacy R-PV-4, R-PV-5). The scanner's first use may need a connection for Google Play services to download its modules." | Scanner ADR |
| Consequence: "No cloud backup in v1; a later backup or account feature needs its own ADR and privacy review." | "No backup or transfer in v1: Android Auto Backup is off (`allowBackup` false) and device-to-device transfer is excluded (data extraction rules) (privacy R-PV-21, R-PV-22); the iOS build excludes its data from backup (R-PV-24); a new or reset phone starts the app fresh. A later backup, transfer, export or account feature needs its own ADR and privacy review." | Storage ADR or a privacy ADR |
| Consequence: "Store privacy labels can say 'no data collected', provided no SDK sends any." | "The Google Play Data safety form declares the ML Kit scanner's metrics as **collected and shared** (diagnostics and device or other IDs; analytics and fraud prevention, security and compliance; encrypted in transit) (privacy R-PV-32). An iOS build without ML Kit or any other transmitting SDK can use Apple's 'Data Not Collected' label (privacy R-PV-35)." | Scanner ADR |

## 13. Requirements on other specs and ADRs

| To | Requirement |
|---|---|
| Scanner ADR (capture §18 item 1) | Confirm the metrics upload by `datatransport` in the app's process; what the document scanner sends (it has no row of its own on Google's disclosure page); re-check ML Kit's terms (VQ-1); whether clearing the metrics queue and any installation identifier on delete-all is safe (R-PV-17); the permission snapshot (AC-PV-3); the §10 answers; apply §12 rows 2 and 4. |
| Storage ADR | The single delete-all transaction and the database clean-up after it (R-PV-16: `secure_delete`, or checkpoint plus `VACUUM`); the library-file allow-list (R-PV-17); storage at rest without app-level encryption, superseding ADR-0002's `expo-secure-store` line for this data (R-PV-11); apply §12 rows 1 and 3 unless a privacy ADR does. |
| Landmark ADR (ADR-0003 spike) | Confirm the chosen library ships its model in the app and sends nothing (R-PV-6); otherwise this spec is revised before release. |
| First app item (architect) | `dataExtractionRules` config plugin (R-PV-22); the recents-preview call in `MainActivity` (R-PV-25); the network lint rule and dependency denylist (AC-PV-1, AC-PV-2); stripping `console.*` from release builds (R-PV-12); where the denylist lives (it guards a privacy rule, so the lead may place it in protected config). |
| `design-system.md` | Layout of S-02 page 3, S-21 (long, scrolling, headed sections) and S-22 with its confirmation dialog. |
| `product.md` | None new: S-21 and S-22 are already placed; the policy link opens the system browser as R-PR-66 does for the repository link. |
| iOS item (later) | R-PV-24 (backup exclusion, device migration, app-switcher snapshot), R-PV-35. |

## 14. Traceability of requirements placed on this spec

| Source | Requirement on `privacy.md` | Satisfied by |
|---|---|---|
| capture §14 | Disclose ML Kit's usage metrics (never images) on the privacy screen | R-PV-4, R-PV-5, R-PV-39, R-PV-40, `privacy.intro.scanner`, `privacy.screen.scanner.*` |
| capture §14 | … and in the store data-safety form | R-PV-32, VQ-6 |
| capture §14, R-CP-53 | State that backups are off and what device-to-device transfer does; revisit only through an ADR | R-PV-21…R-PV-23, VQ-2, `privacy.intro.backup`, `privacy.screen.backup.*` |
| capture §14, R-CP-2 | State that the system picker may fetch the user's own cloud photo | R-PV-4 item 3, `privacy.screen.picker` |
| capture §14 | Note that the user should have permission to use a photo of someone else | R-PV-26, `privacy.face.someoneElse` |
| capture §14, R-CP-59 | Final wording of "Photos stay on this phone"; final privacy wording including the scanner's metrics | R-PV-38, R-PV-42 |
| capture §14 | Consider removing `INTERNET` from production builds | R-PV-7, VQ-1 |
| capture §14, R-CP-9, R-CP-46 | List the stored construct input as face-derived, kept until the drawing is deleted | §4 rows 5…8 |
| capture PQ-1, PQ-2 | Face data kept until the user deletes the drawing, finished or not | §4 row 4, §12 row 1 |
| capture R-CP-2 | Scanner and picker exceptions stated honestly | R-PV-4 |
| capture R-CP-50 | Delete one drawing leaves nothing of it | R-PV-13 |
| capture R-CP-51 | Delete all data (capture's part) runs from this spec's screen | R-PV-15, R-PV-16 |
| capture R-CP-52 | Uninstall | R-PV-19 |
| capture R-CP-54 | Honest deletion wording | R-PV-20, R-PV-37 |
| capture R-EV-64 exception (R-CP-16) | Raw scanner photo stays in Play services | §4 row 10, R-PV-18, §12 row 1, `privacy.screen.scanner.photo` |
| capture §18 items 1, 4 | ADR-0003 amendment (retention, store label) | §12 |
| gamification §11, R-GM-15, GQ-12 | Awards stay after deletion and hold no face-derived data | R-PV-10, R-PV-14, AC-PV-10 |
| gamification §11, R-GM-31 | Whether OS backups include the gamification state and drawing records | R-PV-21, R-PV-22 (none) |
| gamification §11 | A full wipe resets the gamification state to its initial value | R-PV-15 item 3, AC-PV-5 |
| evaluation R-EV-68 | Reference is face-derived; whether Auto Backup includes references and attempt results | §4 rows 13, 14; R-PV-21 (none) |
| evaluation R-EV-65 | No network call carries a page, reference or result | R-PV-1, R-PV-2, AC-PV-1, AC-PV-14 |
| complexity R-CX-12 | The rating is face-derived and stays on the phone | §4 row 8 |
| construction R-OUT-10 | The construction stays on the phone | §4 row 6 |
| product R-PR-17, §17 item 4 | Privacy summary for S-02 page 3 | R-PV-39 |
| product R-PR-64 | S-21 content, readable offline | R-PV-40, AC-PV-13 |
| product R-PR-30, §17 item 4 | The "photo of someone else" note on S-07 | R-PV-26 |
| product R-PR-65, R-PR-11, R-PR-14, §17 item 4 | S-22 screen, text and confirmation; clears every setting and the session state | R-PV-15…R-PV-17, R-PV-41, AC-PV-5 |
| product PRQ-5, R-PR-17 | Final age line, no age gate | R-PV-28 |
| product §17 item 4 | Mention that the result overlay holds the page in memory only | §4 row 12, `privacy.screen.overlay` |
| product R-PR-69 | Store listing follows honest wording | R-PV-27, R-PV-38 |
| Lead's brief (2026-12-01) | Recents screenshot and `FLAG_SECURE` trade-off | R-PV-25, VQ-3 |
| ADR-0003 | On-device only; no cloud backup; store-label consequence | R-PV-1, R-PV-21, §12 |
| C-07 | Faces never leave the phone; no analytics, ads or crash SDK | R-PV-1…R-PV-12 |
| C-08 | Honest wording | R-PV-37, R-PV-38 |
| C-09 | Public-safe content | R-PV-27 |
| P-07, P-10 | No accounts; 13+ | R-PV-28…R-PV-30, `privacy.intro.noAccount` |

## 15. Acceptance criteria

"Manual" = checked by hand on a phone or emulator and recorded in the item's `verify.md`. Others are unit, component or app-service tests with fake adapters, or static checks.

| ID | Given | When | Then |
|---|---|---|---|
| AC-PV-1 | The app source (`src/`, `app/`) | lint rule in `npm run verify` | No use of `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource` or `sendBeacon`; no import of a network library; no `http://` or `https://` URI in an image, font or asset source; URLs appear only in the privacy-policy and repository constants, used only with the system-browser call |
| AC-PV-2 | `package.json` and the release build's Gradle dependency tree | dependency check in CI | None of the denylist: analytics, attribution, crash reporting, ads, remote config, push and over-the-air update packages (for example `@sentry/*`, `@bugsnag/*`, `@react-native-firebase/*`, `firebase-analytics`, `firebase-crashlytics`, `play-services-ads`, `play-services-measurement*`, `expo-updates` (VQ-8), Amplitude, Mixpanel, Segment, AppsFlyer, Adjust, Branch); a test adds one and the check fails |
| AC-PV-3 | The merged manifest of a production build and a committed permission snapshot fixed by the scanner ADR | static check in CI | `android:allowBackup="false"`; `android:dataExtractionRules` points to a file whose `<cloud-backup>` and `<device-transfer>` sections exclude every domain of R-PV-22 and which has no `<cross-platform-transfer>`; no `hasFragileUserData="true"`; the permission list equals the snapshot (AC-CP-1's list plus `INTERNET` and `ACCESS_NETWORK_STATE`); any added permission fails |
| AC-PV-4 | Manual: an Android 12+ emulator or phone with data in the app; Android's backup test tools (`bmgr`, method fixed in the item) | a cloud backup and a device-transfer backup are run | Neither contains any file of the app; on a restore into a fresh install the app shows S-02 |
| AC-PV-5 | Data in every inventory location: finished, unfinished and quarantined records, a pending page, a reference, files in the cache sub-folders, settings (all four of R-PR-11), awards and a streak | delete all data, then the next start | No record loads; `loadState` gives the initial state (no awards, streak 0, 0, `null`); every R-PR-11 setting is absent; the **file names** in the app's files, database and cache directories equal a fresh install's after its first start (sizes not compared), apart from the allow-listed library files of R-PV-17; S-02 is the stack root (as AC-PR-40) |
| AC-PV-6 | Fakes that stop the app before the delete-all transaction, after it, and after each file deletion | the next start | Before: everything intact. After: no record, initial gamification state, no user setting (only the internal key `dbCleanupPending`, which holds no user data, may remain until the database clean-up succeeds, [ADR-0006](../adr/0006-on-device-storage.md) §10); leftover files removed by the start clean-up. Never settings cleared with records kept, or the reverse |
| AC-PV-7 | A fake database that fails the delete-all transaction | delete all data | `privacy.deleteAll.failed`; every record, file, setting and award intact; the user stays on S-22 |
| AC-PV-8 | A check running (fake slow evaluation) | delete all data, then the check ends | Delete-all completes; the check's result is a no-op; no record, award, streak day or file reappears, and no `PENDING_LOST` marker shows |
| AC-PV-9 | A slow fake start (writes disabled) | S-22 | `privacy.deleteAll.button` is disabled with its loading reason (R-PR-10) until writes are enabled |
| AC-PV-10 | A finished drawing with an award | delete the drawing | The award remains; its entry has exactly the keys `points`, `finishedOn`, `gamificationVersion`, `N`; the stored gamification state contains no rating, landmark, pose, construction or file-path field |
| AC-PV-11 | The English translation file and the store listing texts in the repository | scanned | Every key of R-PV-42 exists, ≤ 120 characters, with `one` and `other` forms for `privacy.deleteAll.count` and `.progress`; no key or listing text matches either pattern of R-PV-37 or `/\b(no data (is )?(collected\|shared)\|nothing leaves\|nothing (is )?copied off\|100 ?% private\|anonymous\|fully offline\|encrypted)\b/i` |
| AC-PV-12 | S-02 page 3, S-21, S-22 with its dialog, S-07 | render | Each shows its keys in the order of R-PV-39…R-PV-41 and R-PV-26; S-22's counts come from the store, quarantined records included (3 drawings and 1 point give the `other` and `one` forms; 0 drawings and 0 points give `.countNone` and `.progressNone`) |
| AC-PV-13 | S-21 with `fetch`, `XMLHttpRequest` and `WebSocket` stubbed to record any call and throw | render; tap the policy link | All content shows; no call is recorded; the link calls the system-browser adapter with the configured policy URL, and no in-app web view exists |
| AC-PV-14 | Manual: a phone with the scanner installed; the AC-PR-1 path with three step scans; then the upload job forced (`adb shell cmd jobscheduler run -f <package> <jobId>`) or a 24-hour window; the app's data usage read from Android settings or a local capture tool | after the path | Covers the **app's UID only** (Play services' traffic is under its own UID). Bytes sent by the app stay **under 50 kB in total**; the size of one scanned page is recorded next to it; any destinations seen are Google endpoints only |
| AC-PV-15 | Manual: airplane mode, scanner modules already installed | AC-PR-1's path | Everything works (as AC-PR-53, AC-CP-33) |
| AC-PV-16 | Manual: Android 13+ phone, a drawing open on S-13; then an Android 10–12 emulator | open the recents screen; take a screenshot | 13+: the Loomisy card shows no face (placeholder); the screenshot works. 10–12: what the card shows is recorded |
| AC-PV-17 | The app source and dependencies | static check | No media-library, sharing or clipboard-image module; no call that writes to shared storage or the external files directory |
| AC-PV-18 | The release bundle and the landmark adapter | static check | The landmark model file is in the bundle; the adapter has no download code path (R-PV-6) |
| AC-PV-19 | The privacy policy URL in the app config | CI link check and manual reading | The URL answers publicly without sign-in; the page is titled as a privacy policy and covers every point of R-PV-33, with the real privacy contact (no placeholder) |
| AC-PV-20 | Manual: the Play Console forms before the first submission | compared with §9 and §10 | Data safety, target audience, content rating and ads answers match R-PV-29…R-PV-32; the result is recorded in the store item's `verify.md` |
| AC-PV-21 | The app source and the release JS bundle | lint rule and static check | No `console.*` call survives in the release bundle; the logger's call sites pass only codes and numbers (no record, path, pixel, landmark or construction values) |
| AC-PV-22 | The generated Android project of a production build (prebuild output) | static check in CI | `MainActivity.onCreate` calls `setRecentsScreenshotEnabled(false)` guarded by API level 33 or higher; no `FLAG_SECURE` appears in the app's code or config plugins |
| AC-PV-23 | Manual, in the store item: every store screenshot, feature graphic and video | reviewed | Each image lists a generated-face source and licence; no real person's face (R-PV-27) |

## 16. Before implementation and submission

1. **Scanner ADR** (capture §18 item 1): the items of §13 row 1, including the VQ-1 terms re-check; apply §12 rows 2 and 4.
2. **Storage ADR or a privacy ADR**: R-PV-11, R-PV-16, R-PV-17; apply §12 rows 1 and 3.
3. **Landmark ADR**: R-PV-6.
4. **Privacy policy item** (docs, before the first store submission): write the policy (R-PV-33) and publish it on GitHub Pages; the **user enables Pages** and **creates the dedicated privacy email** that replaces `<privacy contact address>` (VQ-4, VQ-5).
5. **At the first store submission**: check the US state app-store age laws and record the outcome in an ADR (VQ-9); then fill the Play Console forms (§9, §10) through the gated store action (01-context §1.4 item 6).
6. **iOS item** (later): R-PV-24, R-PV-35.

## 17. Decisions (user, 2026-12-01)

| ID | Question | Decision | Rationale and conditions |
|---|---|---|---|
| VQ-1 | Remove the `INTERNET` permission (capture §14)? | **Keep `INTERNET` in v1** (R-PV-7). A later spike **may** remove `INTERNET` only, under the conditions on the right. `ACCESS_NETWORK_STATE` is never removed. | `transport-runtime` schedules its upload jobs with a required network type, and on Android 14+ that throws a `SecurityException` without `ACCESS_NETWORK_STATE`. A spike would remove `INTERNET` only in the release EAS profile, run E2E on a build with the release manifest, and watch for uncaught exceptions and job churn. Play services' own module download is not affected. A spike never proves that nothing is sent, so the disclosure stays. Removing `INTERNET` rules out over-the-air updates. ML Kit's terms forbid only reverse engineering (and extracting source) and require informing users; the scanner ADR re-checks them. |
| VQ-2 | Device-to-device transfer on Android 12+ (capture R-CP-53) | **Exclude it** with `dataExtractionRules` (R-PV-22) | Same behaviour on every phone; matches ADR-0003 ("progress is lost with the phone"); a transfer or export feature can come later with an ADR. |
| VQ-3 | Hide faces from the recents preview? | **Yes, on Android 13+, with `setRecentsScreenshotEnabled(false)`** in `MainActivity.onCreate`, through a config plugin or a small local Expo module, not `expo-screen-capture` (R-PV-25, AC-PV-16, AC-PV-22) | Hides the one place a face shows without the user choosing to; screenshots stay allowed. Android 10–12 stay uncovered. |
| VQ-4 | Where is the privacy policy hosted? | **GitHub Pages from this repository**; the user enables Pages (R-PV-33) | Public, stable URL, versioned with the app, every change reviewed in a PR, no new service. |
| VQ-5 | Privacy contact named in the policy | **A dedicated privacy email the user creates before store submission**; the placeholder `<privacy contact address>` until then (R-PV-33, §16 item 4) | Keeps personal addresses out of the public repo (C-09). |
| VQ-6 | Data safety answers for the scanner's metrics | **Collected and shared**; Diagnostics and Device or other IDs (this spec's mapping); purposes Analytics and Fraud prevention, security and compliance (R-PV-32) | Conservative: Play treats an SDK sending data to its provider as sharing unless the provider acts only on the developer's behalf and instructions, and ML Kit's terms state Google's own purposes. |
| VQ-7 | Prominent disclosure of the scanner metrics | **The non-skippable first-run page and S-21; no consent dialog** (R-PV-34) | Disclosed before any scan; the scanner cannot run without the metrics, so a consent tap offers no choice. Revisit if Play review asks. |
| VQ-8 | Over-the-air updates (`expo-updates`, EAS Update) in production | **No update client in v1**; updates ship through the store only (R-PV-3, AC-PV-2) | Keeps R-PV-2 exact. Changing it needs an ADR and a revision of §3, §10 and §11. |
| VQ-9 | US state app-store age laws and Google's Play Age Signals API | **Check at the first store submission and record the outcome in an ADR** (§16 item 5) | Facts as found on 2026-12-01, to re-check then. Texas SB 2420 was preliminarily enjoined by a federal court on 2025-12-23; Google's help page now reports the law in effect after the injunction was stayed on appeal; the appeal's status is to be checked. Utah's law was reported effective in May 2026, and Louisiana's on 2026-07-01, but sources disagree after legislative changes. Google says developers decide whether the laws apply to their app. Any age API would be a new library and data flow, so it needs an ADR and a revision of PRQ-5's no-age-question approach. |

## Sources

Paraphrased in this spec's own words; no text copied. Checked 2026-12-01.

- Google ML Kit terms (on-device processing; input data and results not sent; performance and usage metrics sent to Google and the purposes Google states; the developer informs users; no reverse engineering; last updated 2025-05-14): <https://developers.google.com/ml-kit/terms>
- Google ML Kit, Android data disclosure (data types collected for diagnostics and usage analytics, identifiers for thin and bundled features, HTTPS, no transfer to third parties; no document-scanner entry): <https://developers.google.com/ml-kit/android-data-disclosure>
- Google ML Kit document scanner (flow runs on the device; models and UI delivered by Google Play services; no camera permission for the app): <https://developers.google.com/ml-kit/vision/doc-scanner>
- `play-services-mlkit-document-scanner` 16.0.0, published dependency list (includes `transport-runtime` and `transport-backend-cct`): <https://dl.google.com/android/maven2/com/google/android/gms/play-services-mlkit-document-scanner/16.0.0/play-services-mlkit-document-scanner-16.0.0.pom>
- `transport-backend-cct` manifest (declares `INTERNET`, `ACCESS_NETWORK_STATE`); `transport-runtime` manifest (declares `ACCESS_NETWORK_STATE`; job scheduler service): <https://github.com/firebase/firebase-android-sdk/tree/main/transport>
- Google Play, Data safety section (collection and sharing definitions, SDK data, service providers, ephemeral processing, data types, purposes, privacy policy required even with no data collected): <https://support.google.com/googleplay/android-developer/answer/10787469>
- Google Play, User Data policy (privacy policy contents and hosting; prominent disclosure and consent): <https://support.google.com/googleplay/android-developer/answer/10144311>
- Google Play, target audience and content (age groups, Families policy, unintended appeal to children, teen groups): <https://support.google.com/googleplay/android-developer/answer/9867159>
- Google Play, content ratings (IARC rating required; questionnaire): <https://support.google.com/googleplay/android-developer/answer/9898843>, <https://support.google.com/googleplay/android-developer/answer/188189>
- Google Play, US state app-store laws and the Play Age Signals API: <https://support.google.com/googleplay/android-developer/answer/16569691>
- Android, Auto Backup (included and excluded folders, `allowBackup`, data extraction rules and domains, device-to-device transfer, cross-platform transfer): <https://developer.android.com/identity/data/autobackup>; Android 12 behaviour changes (backup and restore): <https://developer.android.com/about/versions/12/behavior-changes-12>
- Android, `FLAG_SECURE` (blocks screenshots and non-secure displays): <https://developer.android.com/security/fraud-prevention/activities>; `Activity.setRecentsScreenshotEnabled` (API 33): <https://developer.android.com/reference/android/app/Activity#setRecentsScreenshotEnabled(boolean)>
- Android vitals (collected by the system from users who allow it): <https://developer.android.com/topic/performance/vitals>
- Apple, App privacy details (definition of collection, on-device processing, third-party SDKs, privacy policy URL): <https://developer.apple.com/app-store/app-privacy-details/>; iCloud backup of app data (`isExcludedFromBackup`; to verify in the iOS item): <https://developer.apple.com/documentation/foundation/optimizing-your-app-s-data-for-icloud-backup>; Expo, Apple privacy manifests: <https://docs.expo.dev/guides/apple-privacy/>

The inventory, rules, texts and store answers are this spec's own proposals, built on the approved specs and the user's decisions; the store answers are to be confirmed against Play Console at submission.
