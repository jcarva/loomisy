# Spec: product (users, flow, screens, v1 scope)

> Status: **approved by the user, 2026-12-01.** All sections approved; open questions decided (§16), including an output-only amendment to `domain-evaluation.md` (R-EV-54 `placement` and `placeOnPage`, AC-EV-50). Revised twice after the architect's review before approval. Screen layouts, visual style, tokens and components belong to `design-system.md` (not written yet); privacy texts, the full "delete all data" screen and the age rating belong to `privacy.md` (not written yet). Amended 2026-12-02 (draft English texts for `product.a11y.back`, `product.permission.cameraContinue` and `product.a11y.onboardingPage`, asked for by `design-system.md` §10, approved by the user 2026-12-02 in the text-drafts PR). Amended 2026-12-02 (R-PR-11 lists the internal `dbCleanupPending` key, from ADR-0006).

Related: [02-product.md](../02-product.md) (§2.1–§2.5, P-01…P-16), [domain-construction.md](domain-construction.md) (approved 2026-12-01; R-IN-6, R-ST-4, R-STEP-2, R-STEP-3, R-OUT-3, R-OUT-7, OQ-11, AC-18), [domain-complexity.md](domain-complexity.md) (approved 2026-12-01; §3, R-CX-10, R-CX-17, R-CX-18, CQ-8), [domain-evaluation.md](domain-evaluation.md) (approved 2026-12-01, amended 2026-12-01; R-EV-3, R-EV-16, R-EV-31, R-EV-37, R-EV-39, R-EV-41…R-EV-46, R-EV-50, R-EV-54, R-EV-66, R-EV-67, EQ-8, EQ-14), [capture.md](capture.md) (approved 2026-12-01; §6, R-CP-3, R-CP-5, R-CP-7…R-CP-28, R-CP-35, R-CP-37, R-CP-40…R-CP-42, R-CP-46, R-CP-51, R-CP-54, R-CP-56…R-CP-60, §14, PQ-3, PQ-7, PQ-9), [gamification.md](gamification.md) (approved 2026-12-01; R-GM-8, R-GM-16, R-GM-27, R-GM-29, R-GM-30, R-GM-37…R-GM-41), [ADR-0002](../adr/0002-expo-managed-workflow.md), [ADR-0003](../adr/0003-on-device-processing.md), constraints C-07…C-12 in [01-context.md](../01-context.md). §15 traces every requirement the approved specs place on this spec.

## 1. Purpose

This spec turns the product doc and the five approved specs into the app's **screens and navigation**. For each screen it says what it shows, what the user can do, its states, where Back goes and what is stored. It owns:

- who the app is for and what v1 contains (and does not);
- the first run;
- the screen inventory and the navigation map;
- the flow between screens, including restart, delete, redraw and resume;
- error and edge states as the user meets them;
- the product's own settings and in-memory session state;
- accessibility basics, orientation and wording rules for product texts.

It does **not** redefine rules other specs own. Texts are referenced by their keys (for example `capture.scan.unsupported`); rules by their IDs. New texts in this spec use the `product.*` namespace (§12).

## 2. Users and v1 scope

**R-PR-1. Users.** Loomisy is for people aged **13 and up** who want to learn to draw heads with the Loomis method (P-10). It is not designed for or marketed to children. No prior drawing skill is assumed. The user needs paper, a pencil or dark pen and an Android phone.

**R-PR-2. Platform.** v1 is an **Android phone app** (P-08); iOS keeps building in CI and is not released. The minimum version is **Android 10 (API 29)** (decided, PRQ-1): set with `expo-build-properties` `minSdkVersion` 29, a native config change that the architect signs off in the first app item. On low-end Android 10 phones a step check may take longer than evaluation's budget (R-EV-50); that budget is stated for the reference phone only, and the app never promises a check time (AC-PR-58).

**R-PR-3. No accounts.** There is no sign-up, sign-in, profile name, email or age question in v1 (P-07). The app opens into the first run (§4), then Home. Everything is stored on the phone (ADR-0003).

**R-PR-4. Language.** English only, and **every** user-visible text, including accessibility labels, is a translation key from day one (P-09). No text is concatenated from fragments in code; counts use plural forms (as R-GM-41); lists of names use a `{lines}` parameter formatted as a locale list.

**R-PR-5. Works offline.** Every screen works without a network connection. The only step that may need one is the scanner module download that Google Play services performs (`SCANNER_DOWNLOAD_NEEDED`, R-CP-15). No screen shows a network status, and no screen waits on the network.

**R-PR-6. In scope (v1).** Human heads only (P-01), front to three-quarter views (P-02); a face photo from the in-app camera or the system photo picker; the rating, the N choice (3–10, default 6), the step-by-step drawing session with a scan of the paper after each step; points, levels and a daily streak; a list of drawings with restart, delete and redraw; settings with paper size, tips, how it works, privacy, delete all data, about and licences.

**R-PR-7. Out of scope (v1).** Each is absent from the app (no screen, no button, no "coming soon" teaser):
- bodies, other subjects, profile and extreme angles (02-product §2.5);
- accounts, sync, backup and restore, leaderboards, sharing or exporting photos and drawings;
- badges, hearts, lives, currencies, purchases, ads (P-06, R-GM-39);
- notifications and reminders (GQ-8);
- other languages (P-09);
- drawing directly on the screen;
- importing step photos from the gallery or files (R-EV-59);
- statistics screens built on retry counts (gamification §2);
- a history of step photos (they are not stored, R-CP-23, R-CP-25);
- a manual-corners fallback for phones without the scanner (PQ-9: a later item);
- changing N after a drawing starts (R-GM-8, R-CP-31);
- landscape layouts on phones (PRQ-4);
- publishing to the iOS App Store.

## 3. Screens, navigation and session state

### 3.1 Inventory

IDs are this spec's; route names and file layout are the architect's.

| ID | Screen | Section |
|---|---|---|
| S-01 | Start (loading; `STORE_UNAVAILABLE`) | §4.1 |
| S-02 | First run: Welcome → How it works → Privacy → Paper | §4.2 |
| S-03 | Home | §5.1 |
| S-04 | Progress | §5.2 |
| S-05 | Drawings (list) | §5.3 |
| S-06 | Drawing detail (with the drawing menu) | §5.4 |
| S-07 | Face source (camera or photos; permission explanation) | §6.2 |
| S-08 | Camera (in-app, face photo) | §6.3 |
| S-09 | Photo check (checking; rejected; unavailable) | §6.4 |
| S-10 | Rating (photo accepted) | §6.5 |
| S-11 | Choose steps (N) | §6.6 |
| S-12 | Paper size | §6.7 |
| S-13 | Step view (the drawing session) | §7 |
| S-14 | Tips (step-photo guidance) | §8.1 |
| — | Google's document scanner (not ours) | §8.2 |
| S-15 | Confirm page (with Turn; capture rejections) | §8.3 |
| S-16 | Checking | §8.4 |
| S-17 | Result: live or read-only; with the target overlay when live | §9 |
| S-18 | Drawing finished | §10.1 |
| S-19 | Settings | §11.1 |
| S-20 | How it works | §11.2 |
| S-21 | Privacy (content from `privacy.md`) | §11.3 |
| S-22 | Delete all data (content from `privacy.md`) | §11.4 |
| S-23 | About and licences | §11.5 |
| D-1 | Dialog: start again on a new sheet | §10.3 |
| D-2 | Dialog: delete a drawing | §10.4 |

### 3.2 Navigation map

```
S-01 Start ──(no "onboarding done")──► S-02 First run ──► S-03 Home
   │ STORE_UNAVAILABLE: "Try again" (stays on S-01)
   ├──(picker result recovered after process death, R-PR-20)──► S-09
   └──(otherwise)──────────────────────────────────────────────► S-03 Home

S-03 Home ──► S-04 Progress
          ──► S-19 Settings ──► S-12 (default paper) │ S-14 │ S-20 │ S-21 │ S-23
          │                 ──► S-22 Delete all data ──► S-02 (new root)
          ──► S-05 Drawings ──► S-06 Drawing detail ──┬─► S-13 (Continue, unfinished only)
          ──► "Continue" card (unfinished) ───────────┤   step row ─► S-17 read-only
          │                                            │   D-1 Start again ─► S-12 ─► S-13
          │                                            │   D-2 Delete ─► S-05 (or S-03)
          │                                            └─► "Draw this face again" ─► S-10
          └─► "New drawing"
                 │ scanner probe (R-PR-23): unsupported / download needed ─► message on S-03
                 ▼
              S-07 Face source ──► S-08 Camera ──┐
                    └──► system photo picker ────┴─► S-09 Photo check
                                                       │ rejected: "Choose another photo" ─► back to S-07
                                                       ▼ accepted
                                                     S-10 Rating ─► S-11 Choose steps
                                                       ─("Start drawing": record created;
                                                          S-07…S-11 leave the stack)─► S-12 ─► S-13

S-13 Step view ──► (first scan ever) S-14 Tips ──► Google scanner ──► S-15 Confirm
               ──► last-result card ─► S-17 read-only        │ capture rejection: "Scan again"
                                                             ▼ "Check this step"
                                                           S-16 Checking ─► S-17 live
S-17 live ── passed, steps remain ─► S-13 (next step)
          ── passed, last step ────► S-18 Finished ─► S-03 │ S-10 (redraw)
          ── not yet / rejected ───► "Scan again" (scanner) │ S-13 (same step)
          ── action restartDrawing ► D-1 ─► S-12 ─► S-13 (step 1, new sheet)
```

**R-PR-8. Stack navigation from Home.** Home is the root of one stack (PRQ-3); every other screen is reached from it and returns toward it with Back. Android's system Back and the on-screen back control behave the same on every screen.

**R-PR-9. Flows that leave nothing behind.**
- Leaving the new-drawing flow before N is confirmed drops the draft quietly (R-CP-8): no record, no file, no confirmation dialog.
- "Start drawing" on S-11 **consumes** the draft: the record is created and S-07…S-11 are removed from the stack, so Back from S-12 goes to the screen the flow started from (S-03, S-06 or S-18), and the drawing stays (`created`).
- In a redraw (§10.5), Back on S-10 returns to the origin (S-06 or S-18) and drops the draft.
- After N is confirmed, leaving any later screen keeps the drawing (it appears in Drawings and on Home).

**R-PR-10. Writes wait for the start sequence.** Until step 6 of the start sequence has succeeded (R-CP-26, R-CP-40), every control that writes is shown **disabled**: "Get started" (R-PR-18), "New drawing", "Start drawing" (S-11), "Continue" on S-12, "Scan this step", "Start again on a new sheet", "Delete", "Draw this face again", the paper change and "Delete all data". Reading and viewing work. A disabled control has a text reason for screen readers (`product.common.loading`).

### 3.3 Settings and session state

**R-PR-11. Stored settings.** The product's settings live with capture's settings in the database (R-CP-37):

| Setting | Owner | Written when |
|---|---|---|
| Onboarding done | this spec | "Get started" (R-PR-18) |
| Paper default | capture (R-CP-13) | S-02 page 4, S-12, Settings |
| Guidance seen | capture (R-CP-12) | S-14 is **first shown** (R-PR-45) |
| Step-view mode | this spec | the user changes the view mode (R-PR-38) |

"Delete all data" clears **all** of them (requirement on `privacy.md` and the storage ADR; capture R-CP-51 covers capture's).

*Internal key, not a setting:* `dbCleanupPending` lives in the same table and holds no user data. The delete-all transaction writes it last, and it is deleted after a successful database clean-up ([ADR-0006](../adr/0006-on-device-storage.md) §10; capture R-CP-26 step 1; privacy inventory row 19).

**R-PR-12. UI preferences.** A UI-only preference (the step-view mode) applies in memory at once and is stored through the write queue (R-CP-40); a failed store never undoes it on screen for the session.

**R-PR-13. Face images in memory only.** Face photos, thumbnails and sketch renders are drawn from the drawing's own files and decoded **in memory only**: no image component writes a disk cache, resized copy or thumbnail file (in the cache directory or anywhere else). Deleting a drawing therefore leaves no derived image (AC-PR-35, AC-PR-42).

**R-PR-14. Session state.** Kept in memory only, never stored:
- the scanner probe result, valid for the session; it is re-run on every tap of "New drawing" (R-PR-23);
- the award outcome of a finishing pass recorded after the user left S-16 (R-PR-57), dropped as soon as it is shown or skipped;
- the page buffer for the overlay (R-PR-52);
- `PENDING_LOST` markers (R-PR-22, R-PR-42);
- cached records and gamification state.

"Delete all data" resets all of it and replaces the navigation stack so that S-02 is the root (R-PR-65).

**R-PR-15. One check at a time.** Step checks run one at a time, app-wide, in a **separate serial check queue**; only the submit and the `recordResult` transaction go through the write queue (R-CP-23, R-CP-25, R-CP-40), so deletes and other writes are never held up by a running check. A drawing whose submitted page waits for another drawing's check shows `product.drawing.checkingLast` until its own check has run. A queued check whose drawing or pending attempt no longer exists when its turn comes is **skipped silently** (as R-CP-41); this is not `PENDING_LOST`.

## 4. Start and first run

### 4.1 S-01 Start

**R-PR-16. Start screen.** While the store opens and records load (R-CP-26 steps 1–3), S-01 shows the app name and a progress indicator. It never shows a face.
- `STORE_UNAVAILABLE`: S-01 shows `capture.storage.unavailable` and "Try again" (`product.common.tryAgain`), which re-runs the start sequence from step 1. Nothing else is reachable.
- Otherwise: S-02 if "onboarding done" is absent; else S-09 with a recovered picker draft (R-PR-20); else S-03.

### 4.2 S-02 First run

**R-PR-17. Four short pages, no sign-up** (PRQ-6). Each page has "Next" (`product.common.next`); the last has "Get started" (`product.onboarding.start`). Back returns one page; Back on the first page leaves the app. There is no skip.

| Page | Content |
|---|---|
| 1 Welcome | `product.welcome.title`, `product.welcome.body`, `product.welcome.age` (PRQ-5). An original illustration of a Loomis head built from a ball (design-system; never copied from Loomis's books, C-09). |
| 2 How it works | `product.howItWorks.flow`; `capture.howItWorks` (both on-device machine-learning models named, R-CP-59); `product.howItWorks.rules`. |
| 3 Privacy | The privacy summary from `privacy.md`. Until it exists, its required content is: photos and drawings stay on this phone; no account; the scanner's usage metrics go to Google, never images (R-CP-2); nothing is backed up (R-CP-53); a link to S-21. |
| 4 Paper | `product.onboarding.paper` with the region default (R-CP-13) pre-selected and "Change" (`product.common.change`) opening the paper list. A choice here is the user's choice, the default for new drawings (R-CP-13). |

**R-PR-18. "Get started".** Shown **disabled, with the start progress indicator**, until start step 6 has succeeded, then enabled (R-PR-10). Tapping it stores "onboarding done" and the paper default through the write queue, then opens S-03. In the start-error state (R-CP-26), page 4 shows `capture.start.retry` with "Try again" (re-runs steps 5–6) in place of the indicator; "Get started" stays disabled until the retry succeeds. Leaving the app mid-way stores nothing; S-02 shows again next time. After "Delete all data", S-02 shows again (R-PR-11, R-PR-65).

**R-PR-19. No permission at first run.** First run asks for no permission (R-CP-56).

### 4.3 Recovered picker result

**R-PR-20. Picker result after process death** (R-CP-3). When "onboarding done" is set, the app asks the picker adapter for a pending result (Expo ImagePicker `getPendingResultAsync`) **after start steps 1–2 and before step 3**, because the clean-up of step 3 deletes the libraries' cache sub-folders (R-CP-49) where the picker copy lives (R-CP-37). If it returns an image, the app reads and normalises it into the in-memory draft (R-CP-5) **before** step 3 runs; step 3 then deletes the picker copy as usual. After start, if a draft exists, the app runs the scanner probe (R-PR-23) and, if available, opens S-09 with it; otherwise S-03. If the image cannot be read and normalised before step 3, the draft is lost silently and the app goes to S-03. Nothing is recovered for the camera path.

## 5. Home, progress and drawings

### 5.1 S-03 Home

**R-PR-21. Content.**
- **Progress summary** (R-GM-37): `gamification.level.label`, the progress bar with `gamification.level.progress`, `gamification.streak.current` and the day's line from `viewStreak` (`gamification.streak.none`, `.doneToday`, `.notYet`, `.startNew`, or no line when `activeToday` is `'unknown'`, R-GM-30). Tapping it opens S-04.
- **"New drawing"** (`product.home.newDrawing`), primary.
- **"Continue"** card (`product.drawing.continue`) for the unfinished drawing with the latest activity (its last attempt, restart or creation): face thumbnail, `product.drawing.stepOf`, and its checking state if any. Absent when no unfinished drawing exists.
- **"All drawings"** (`product.home.allDrawings`) to S-05, with the count of unfinished drawings when > 0.
- **Settings** entry (`product.settings.title`).

**R-PR-22. States.**
- *Empty:* no Continue card; `product.home.empty` above "New drawing".
- *Start-error state* (R-CP-26): a banner with `capture.start.retry` and "Try again" (re-runs steps 5–6); writes stay disabled (R-PR-10) until the retry succeeds.
- *Pending lost:* `capture.page.pendingLost` on the affected drawing's card and in its S-13, until the user opens that drawing (R-PR-14).
- *Scanner unsupported* (R-CP-15, PQ-9), after a probe said so this session: `capture.scan.unsupported` is shown under "New drawing"; "Scan this step" and "Draw this face again" are not offered; existing drawings stay viewable and deletable.
- *Writes disabled* during start: R-PR-10.

**R-PR-23. "New drawing" gate.** Every tap on "New drawing" (and every redraw, R-PR-60) runs the scanner probe **before** any face photo (R-CP-15, AC-CP-50, AC-CP-51):
- available → S-07;
- not yet downloaded → `capture.scan.downloadNeeded` with "Try again" on S-03; the adapter requests the download; no draft;
- unsupported → `capture.scan.unsupported`; no draft; the session state of R-PR-22 applies.

**R-PR-24. Today stays current.** S-03 and S-04 recompute "today" on return to the foreground and at local midnight while open (R-GM-27, AC-GM-20).

**R-PR-25. Back.** Back on Home leaves the app (Android default). Nothing is lost (R-PR-9).

### 5.2 S-04 Progress

**R-PR-26. Content** (R-GM-37). `product.progress.title`; level, progress bar and `gamification.level.progress`; total points (`product.progress.total`); current streak; longest streak (`gamification.streak.longest`); the R-GM-30 line; `product.progress.finishedCount`; `gamification.points.rules`. No timer, no countdown, no comparison with other people (R-GM-39). Back → S-03.

### 5.3 S-05 Drawings

**R-PR-27. List.** `product.drawings.title`. Every drawing on the phone, unfinished first (latest activity first), then finished (latest `finishedAt` first). No limit on unfinished drawings (PQ-3). Each row:
- the face thumbnail (R-PR-13);
- unfinished: `product.drawing.stepOf` (current step, R-CP-29) and `product.drawing.sheet` when `sheet` > 1; finished: `product.drawing.finished` with its points; the tier label (R-CX-10);
- a drawing with a pending attempt: `product.drawing.checkingLast`;
- a **quarantined** record (R-CP-42): `capture.record.invalid`, no thumbnail if the photo cannot be read, and only "Delete" (D-2). It cannot be opened.

Tapping a row opens S-06. *Empty:* `product.drawings.empty` and "New drawing". Back → S-03.

### 5.4 S-06 Drawing detail and the drawing menu

**R-PR-28. Content.** The face photo with the sketch (display rules R-PR-36 items 1–6): all stages for a finished drawing, the lines of steps 1..k−1 for an unfinished one at step k; tier and reasons (R-CX-17); N, multiplier and promised points (`gamification.points.option`); the step list with each step's titles (R-STEP-3), passed or not, and the pass date for passed steps; `sheet` when > 1; for finished drawings the finish date and the points earned. A step row with an attempt on the current sheet opens S-17 **read-only** for that step's latest attempt (R-PR-54).

**R-PR-29. Actions.**

| Action | Shown when | Goes to |
|---|---|---|
| "Continue" (`product.drawing.continue`) | Unfinished | S-13 at the current step |
| Menu (`product.drawing.menu`): "Start this drawing again on a new sheet" (`evaluation.action.restartDrawing`) | Unfinished, no pending attempt (R-CP-33) | D-1 |
| Menu: "Delete drawing" (`product.delete.action`) | Always, including pending | D-2 |
| "Draw this face again" (`product.redraw.action`) | Any non-quarantined drawing, scanner not known unsupported | §10.5 |

There is no "change steps" action (R-CP-31). A finished drawing never opens S-13. Back → where the user came from (S-05 or S-03).

## 6. New drawing

### 6.1 Flow summary

Probe (R-PR-23) → S-07 → camera or picker → S-09 → S-10 → S-11 → record created (R-CP-8) → S-12 → S-13 at step 1.

### 6.2 S-07 Face source

**R-PR-30. Content and actions.** `product.face.title`; "Take a photo" (`product.face.camera`) and "Choose from your photos" (`product.face.gallery`, system photo picker, R-CP-3); `product.face.tips`; `product.face.mirrorNote` (R-CP-5 item 3); the note that the user should have permission to use a photo of someone else (wording from `privacy.md`, capture §14).
- **Camera permission** (R-CP-56, R-CP-57): the first tap on "Take a photo" shows `capture.permission.cameraWhy` before the system prompt, in a dialog with "Continue" (`product.permission.cameraContinue`), which opens the prompt, and "Cancel" (`product.common.cancel`). If denied, S-07 shows `capture.permission.cameraDenied`, the picker and "Open Settings" (`capture.permission.openSettings`). The explanation shows again only when the user taps the camera again.
- Closing the camera or picker returns quietly to S-07 (R-CP-11).
- Back → the screen before the flow (S-03, S-06 or S-18), dropping the draft.

### 6.3 S-08 Camera

**R-PR-31. Camera.** Live preview, shutter (`product.a11y.shutter`), front/back switch (`product.a11y.switchCamera`), close. The front preview may be mirrored for comfort; the photo is not (R-CP-5). `CAMERA_UNAVAILABLE` shows `capture.camera.unavailable` and returns to S-07 with the picker offered. Taking a photo goes straight to S-09. Back → S-07.

### 6.4 S-09 Photo check

**R-PR-32. States.**
- *Checking:* the working photo with `product.face.checking` and a progress indicator.
- *Rejected* (R-CP-7, R-IN-6): the reason's message (`construction.reject.*`, `capture.face.cannotOpen`) and "Choose another photo" (`product.face.chooseAnother`), which **pops back** to the existing S-07 (no new S-07 is pushed). Nothing is stored (R-CP-7).
- *Unavailable* (`FACE_CHECK_UNAVAILABLE`): `capture.face.checkUnavailable` ("Close the app and try again") with "OK" (`product.common.ok`), which pops back to S-07; no "Try again" button, so the button matches the message (R-CP-11).
- *Accepted:* replaced by S-10.

Back during checking cancels it and drops the draft → S-07.

### 6.5 S-10 Rating

**R-PR-33. Content** (R-CX-17, AC-CX-16). The working photo with the **full sketch** (all stages, drawn by R-PR-36 items 1–6; the rating may show before the sketch, complexity §3), the tier label, `product.rating.base` (the **base points**, before the step multiplier; final points appear per N on S-11), and the reasons in order; `product.rating.howRated` (R-CX-18). **No 0–100 number** (CQ-8). Actions: "Choose steps" (`product.common.next`) → S-11; "Choose another photo" → pops back to S-07 (drops the draft; in a redraw, to the origin, R-PR-9). Back: as "Choose another photo".

### 6.6 S-11 Choose steps

**R-PR-34. Content** (R-GM-37, AC-GM-28). `product.steps.title`; one option per N from 3 to 10, each with `gamification.points.option` ("6 steps · ×1.4 · 21 points", the multiplier formatted from `multPct / 100` with the locale's number formatting), **6 pre-selected** (P-04); `gamification.multiplier.explain`; `product.steps.locked`. "Start drawing" (`product.steps.start`) creates the record (R-CP-8) and consumes the draft (R-PR-9). `STORAGE_FULL` shows `capture.storage.full` and keeps the user on S-11 with the draft. Back → S-10 (draft kept).

### 6.7 S-12 Paper size

**R-PR-35. Paper.** `product.paper.title`; shown after "Start drawing", after every restart (R-CP-12), from S-13's "Change" (R-PR-40) and from Settings (default mode). The five sizes of R-CP-13 (`product.paper.*`), the drawing's paper (or the default) pre-selected, and `product.paper.hint`. "Continue" (`product.common.next`) applies `setPaper` (only while the drawing is `created` without a pending attempt, R-CP-33), stores the choice as the new default (R-CP-13) and opens S-13. In Settings mode it stores the default only. Back → the previous screen (S-03, S-06 or S-18 after "Start drawing", R-PR-9; S-13 otherwise); the drawing keeps its stored paper.

## 7. S-13 Step view (the drawing session)

**R-PR-36. Sketch display (R-EV-66).** The canvas draws the construction's stored `segments` (R-OUT-3) in the working photo's pixel frame (R-CP-6):
1. **roll kept**: the head is shown at the angle it has in the photo; nothing straightens it;
2. **not mirrored** (OQ-11);
3. one **uniform scale** for x and y, the same for photo and sketch;
4. **no crop, stable framing:** the canvas is framed on the union of the photo rectangle and the bounding box of **all** construction segments (every stage, as R-EV-39 places the whole construction; segments can reach up to r beyond the image, construction AC-18), with a margin. So the scale and position at fit zoom are the same at every step of a drawing. Areas outside the photo are plain background;
5. **no rotation** of the canvas, by gesture or by code;
6. stroke weights keep the role ratio guide 1 : construction 2 (R-OUT-7) **within each group** of R-PR-37; pixel widths come from `design-system.md`;
7. **which lines:** only the lines of steps 1..k (the target of step k, R-STEP-2). Lines of later steps are **never** drawn in S-13 (they would invite drawing ahead, R-EV-40).

**R-PR-37. New lines stand out without relying on colour.** The current step's new lines differ from earlier steps' lines in colour **and** at least one non-colour property (for example earlier lines lighter and thinner, or new lines with a halo); the choice is `design-system.md`'s. A legend names both groups (`product.step.legendNew`, `product.step.legendEarlier`). At step 1 every line is new and the legend shows only the new group.

**R-PR-38. View modes.** One canvas with a view switch (`product.step.view.label`) of three modes: **sketch on photo** (photo dimmed; the default, PRQ-7), **sketch only** (plain background), **photo only**. The mode is the stored step-view mode (R-PR-11, R-PR-12). Switching mode never changes the scale or position.

**R-PR-39. Zoom and pan.** Pinch to zoom from fit up to 4×, drag to pan, double tap to return to fit; never below fit. Zoom and pan stay uniform (R-PR-36). A "Fit" control (`product.step.fit`) does the same for users who cannot pinch. The mapping from canvas to screen is a **pure function** `viewTransform(contentBox, viewport, zoom, pan)` that clamps zoom to [1, 4] and pan to the content, tested without gestures (AC-PR-18).

**R-PR-40. Step text.** `product.drawing.stepOf`, a progress row of N marks (passed, current, to do; each with a shape or text as well as colour; spoken as `product.a11y.stepProgress`), then for each stage of the step its title and instruction keys in stage order (R-STEP-3). For a `created` drawing **without a pending attempt**: `product.step.paper` with "Change" (`product.common.change`) → S-12. Once a step has passed, or while a check is pending, no paper change is offered.

**R-PR-41. Actions.**
- **"Scan this step"** (`product.step.scan`), primary → S-14 the first time ever (R-CP-12), otherwise the scanner (§8.2). Not offered while a pending attempt exists (R-CP-23).
- **"Tips"** (`product.step.tips`) next to it → S-14.
- **Last-result card** (`product.step.lastResult`) when the current step has an attempt on this sheet: the latest attempt's score line or rejection message (from stored fields, R-PR-54) and "See result" (`product.step.seeResult`) → S-17 read-only.
- **Menu** (`product.drawing.menu`): "Start this drawing again on a new sheet" (not while pending), "Delete drawing", "How the check works" (`product.step.howChecked`, opening `evaluation.score.howChecked`).

**R-PR-42. States.**
- *Pending:* `product.drawing.checkingLast` with a progress indicator instead of the scan button, also while waiting for another drawing's check (R-PR-15). It ends as R-PR-57 says.
- *Just passed after leaving S-16:* S-13 moves to step k+1 and shows `product.step.previousPassed` once (R-PR-57).
- *Pending lost:* `capture.page.pendingLost` above the scan button (R-CP-27, R-PR-14).
- *Writes disabled:* R-PR-10.
- *Scanner unsupported:* `capture.scan.unsupported`; the sketch stays viewable.
- S-13 never shows a finished drawing (R-PR-57).

**R-PR-43. Keep the screen on** (PRQ-8). While S-13 is in the foreground the screen stays on, through a window flag released when S-13 is left (the system ignores it in the background); no wake-lock permission (to verify in the item, §17).

**R-PR-44. Back.** Back → the screen the session was opened from (S-03, S-05, S-06 or, after "Start drawing", the flow's origin). Nothing is written by leaving.

## 8. Scanning a step

### 8.1 S-14 Tips

**R-PR-45. Guidance** (R-CP-12, R-EV-63). `product.tips.title`, then `product.tips.paper`, `product.tips.glare` (together the evaluation text of R-EV-63), `product.tips.surface` and `product.tips.wholeSheet` (capture's two lines), with an original illustration of a sheet flat on a darker surface (design-system). Shown automatically once, before the first scan ever; "guidance seen" is stored **when S-14 is first shown** (R-PR-11), whether or not the user then scans. From the automatic showing, "Scan" (`product.tips.scan`) continues to the scanner; Back → S-13 without scanning. From "Tips" or Settings it is information only.

### 8.2 The scanner

**R-PR-46. Scanner hand-off.** The app starts Google's scanner with the configuration of R-CP-14 and shows nothing of its own while it runs (R-CP-16). Cancelling returns quietly to S-13. A start failure shows `capture.scan.failed` on S-13 (R-CP-15). The app never presents the scanner's screens as its own.

### 8.3 S-15 Confirm page

**R-PR-47. Confirm** (R-CP-22, PQ-5). The straightened page as it will be checked, with:
- **"Check this step"** (`product.confirm.check`), primary → S-16 (the submit moment, R-CP-23);
- **"Turn"** (`product.confirm.turn`): 90° clockwise per tap while the drawing is `created`, 180° from step 2 on (R-CP-18, R-CP-19); spoken with `product.a11y.turned`; at step 1, `capture.confirm.turnHint` is shown;
- **"Scan again"** (`product.confirm.scanAgain`) → the scanner.

Portrait as R-PR-77. Back → S-13; the scanner JPEG is deleted (R-CP-45).

**R-PR-48. Capture rejections** (R-CP-17). When an output check fails, S-15 shows the message (`capture.page.*`) instead of the page and offers "Scan again". For `capture.page.shape` (paper not locked) it also offers "Change paper size" (`product.confirm.changePaper`) → S-12, only while the drawing is `created` without a pending attempt; for `capture.page.shapeLocked` it also offers the restart action → D-1. These are not attempts (EQ-12) and change nothing stored. `STORAGE_FULL` at submit: `capture.storage.full`, the user stays on S-15 (R-CP-23).

### 8.4 S-16 Checking

**R-PR-49. Checking.** The confirmed page with `product.checking` and an animation that keeps running while the check works (R-EV-50; static with text under reduced motion, R-PR-76); no time estimate and no timeout. Back is allowed and does **not** cancel: the check finishes and its result is recorded (R-PR-57). Leaving S-16 before S-17 opens drops the overlay page buffer (R-PR-52). If the app is closed, the pending attempt is recovered at the next start (R-CP-27). When the result is recorded while S-16 is open, S-16 is replaced by the live S-17.

## 9. S-17 Result

**R-PR-50. Live and read-only.** S-17 is **live** only when it replaces S-16 for the attempt just checked; the live screen holds the full result (R-EV-54) and the award or streak outcome in memory. Every other way in (S-13's last-result card, S-06's step rows, a result recorded after Back on S-16, a result recovered at start) opens it **read-only** (R-PR-54).

**R-PR-51. Live scored result** (R-EV-43, R-EV-45).
- **Score line:** `evaluation.score.label` with `displayScore` ("Line match: about 80 %", R-EV-31). The exact score is never shown.
- **Outcome:** `evaluation.score.passed` or `evaluation.score.notYet` ("Not yet", never "failed"), written as text, not only colour or icon.
- **Findings:** at most two (`evaluation.find.*` with the line's `nameKey`), or `evaluation.find.allGood`.
- **Notes and warning:** `evaluation.note.extraMarks`, `evaluation.note.drewAhead`, `evaluation.warn.room` when present.
- **How it was checked:** "How was this checked?" (`product.result.howChecked`) opens `evaluation.score.howChecked`.
- **Not yet:** `evaluation.note.retake`; **"Scan again"** (`product.result.scanAgain`) is the primary action → the scanner (R-EV-44); "Back to the sketch" (`product.result.back`) → S-13 at the same step. Retries are unlimited (P-03); no counter of failed tries is shown.
- **Passed, steps remain:** "Next step" (`product.result.next`) → S-13 at step k+1. If the pass changed the streak, the line for its `change`: `gamification.streak.current` for `started` and `extended`, `gamification.streak.restart` for `restarted`; no line for `same`, `ignored` or `reanchored` (R-GM-29).
- **Passed, last step:** "Finish" (`product.result.finish`) → S-18.

**R-PR-52. Target overlay on the user's page** (EQ-14, PRQ-2). On a live scored result, a switch "Show the target on your page" (`product.result.overlay`) draws, over the checked page:
- the step's **checked new lines** (emphasised as in R-PR-37) and the earlier steps' target lines (faint), sampled from the sketch frame and placed with evaluation's `placeOnPage(placement, q)` and the result's `placement` (R-EV-3, R-EV-54 as amended; the same function the scorer uses), so the user sees where the check expected each line;
- lines in `notChecked` and `drewAhead` are **left out**, and `product.result.overlayNotChecked` says so when any were left out;
- `product.result.overlayNote`.

The overlay uses the page pixels **held in memory** for the live S-17 only (R-PR-14). They are never written to storage and are dropped when S-17 closes, when the user leaves S-16 before S-17 opens (R-PR-49), or when the app goes to the background; after a background round trip the switch is no longer offered. Rejected results and read-only S-17 have no overlay. Zoom and pan as R-PR-39.

**R-PR-53. Live rejected result** (R-EV-35, R-EV-37). The reason's message (`evaluation.reject.*`) with no score, "Scan again" and "Back to the sketch". When the result carries `action: 'restartDrawing'` (`OFF_PAGE`, `PREVIOUS_LINES_NOT_FOUND`, `LINES_HIDDEN`), it also shows "Start this drawing again on a new sheet" → D-1 (R-EV-41, R-CP-28). The app never accuses the user of cheating (R-EV-46).

**R-PR-54. Read-only result.** Shows only what the stored attempt holds (R-CP-25: `status`, `reason`, `displayScore`, `passed`) and the drawing's stored paper:
- scored: the score line and passed or not yet;
- rejected: the message rebuilt from `reason` (its `evaluation.reject.*` key, with `{size}` computed from the stored paper, R-EV-37);
- "Back to the sketch", and, only when the drawing is unfinished, has no pending attempt and the attempt is the **latest attempt of the current step on the current sheet**: "Scan again", plus the restart action when the reason is one of R-EV-41's three.

No findings, notes, warning, streak line or overlay. A read-only S-17 re-renders when its drawing's state changes (R-PR-57), so these actions disappear as soon as the conditions stop holding.

**R-PR-55. Back.** From the **live** S-17: → S-13, at step k+1 after a pass and at the same step otherwise; after a finishing pass, → S-18. From a **read-only** S-17: always back to the screen it was opened from (S-13 or S-06).

## 10. Finishing, restart, delete, redraw, resume

### 10.1 S-18 Drawing finished

**R-PR-56. Content** (R-GM-37, AC-GM-29). The face photo with the full sketch; `gamification.points.earned`; `gamification.points.breakdown`; level and `gamification.level.progress`; `gamification.level.up` when `levelAfter` > `levelBefore`; the streak line for `awardDrawing`'s `change` as in R-PR-51. Actions: "Done" (`product.common.done`) → S-03; "Draw this face again" → §10.5. Back → S-03. The tone is plain: no screen-blocking celebration, no prompt to rate the app or share.

### 10.2 Results recorded after leaving S-16

**R-PR-57. After Back on S-16.**
- *Non-finishing result:* if the user is on that drawing's S-13, it updates in place: after a pass it moves to step k+1 and shows `product.step.previousPassed`; otherwise the last-result card shows the attempt.
- *Finishing pass:* the award outcome (`awardDrawing`'s points, levels and `change`) is held in memory (R-PR-14) only until it is used: if the user is on that drawing's S-13 when the result is recorded, S-13 is **replaced by S-18** with that outcome (live, not a replay); otherwise no S-18 is shown and the drawing shows as finished in S-05 and S-06 with its points (PRQ-9). Either way the outcome is dropped at once.
- *Recovered at start* (R-CP-27): a finishing pass is awarded by `reconcileAwards`, never with S-18 (PRQ-9).
- *Open screens follow the state:* any open screen or dialog for that drawing (a read-only S-17, D-1, D-2, the drawing menu, S-06) re-renders when the drawing's state changes, so "Scan again", "Continue" and the restart action disappear for a drawing that is now finished; an open D-1 for it closes without restarting.
- S-13 never shows a finished drawing; opening a finished drawing goes to S-06.

### 10.3 Restart (D-1)

**R-PR-58. Restart path** (R-EV-67, EQ-8, R-CP-28, R-CP-34, R-GM-8). Offered from the drawing menu (S-06, S-13) of an unfinished drawing without a pending attempt, from S-17 on the three `restartDrawing` reasons, and from S-15 on `capture.page.shapeLocked`. D-1 shows `product.restart.confirm` with "Start again" (`product.restart.confirmButton`) and "Cancel" (`product.common.cancel`). On confirm: `restart` (R-CP-34) → S-12 with the drawing's paper pre-selected → S-13 at step 1 with `product.drawing.sheet`. Photo, N, promised points, rating and sketch are unchanged; no "change N" is offered. Never offered for a finished drawing (use "Draw this face again").

### 10.4 Delete a drawing (D-2)

**R-PR-59. Delete** (R-CP-35, R-CP-54, R-GM-15). From the drawing menu (S-06, S-13) and quarantined rows (S-05). D-2 shows `product.delete.confirmFinished` (points earned stay), `product.delete.confirmUnfinished`, or for a quarantined record `product.delete.confirmInvalid`, with "Delete" (`product.delete.confirmButton`) and "Cancel". Wording says "removed from this phone", never "permanently" (R-CP-54). After deleting: S-05 (or S-03 if the list is now empty); the drawing is gone from Home's Continue card; no derived image remains (R-PR-13). A check still running for it ends silently (R-CP-41). No undo.

### 10.5 Draw this face again

**R-PR-60. Redraw** (PQ-7, R-CP-10, R-GM-16). From S-06 and S-18. Runs the scanner probe (R-PR-23), then creates a draft from the stored photo and construct input with the current rules (no landmark model run) → S-10 (rating, possibly different) → S-11 → record → S-12 → S-13. Back on S-10 returns to the origin and drops the draft (R-PR-9). `REDRAW_REJECTED`: `capture.redraw.rejected` with "Choose another photo" → S-07. The new drawing earns its full points (R-GM-16); `product.redraw.note` says the sketch follows the current rules and may differ a little.

### 10.6 Resume

**R-PR-61. Resume.** An unfinished drawing is resumed from Home's Continue card or from S-05/S-06 and always opens at its current step (R-CP-29) with its stored paper. Any number of unfinished drawings can coexist (PQ-3); each keeps its own step, sheet and paper. Unfinished drawings never expire (R-CP-46, R-GM-14). Working on one never changes another.

## 11. Settings and information

### 11.1 S-19 Settings

**R-PR-62. Entries.** `product.settings.paper` (S-12 in default mode, showing the current default); `product.settings.tips` (S-14); `product.settings.howItWorks` (S-20); `product.settings.privacy` (S-21); `product.settings.deleteAll` (S-22); `product.settings.about` (S-23). Back → S-03.

### 11.2 S-20 How it works

**R-PR-63. Content.** `product.howItWorks.flow`; `capture.howItWorks` (both ML models named, R-CP-59); `product.rating.howRated` (R-CX-18); `evaluation.score.howChecked` (R-EV-44); `product.howItWorks.rounding` (R-EV-31); `gamification.points.rules` (R-GM-38); `product.howItWorks.passMark` with `{passMark}` = `PASS_MARK` (R-EV-30, P-03). No text calls any part "AI", "smart" or "intelligent".

### 11.3 S-21 Privacy

**R-PR-64. Privacy.** Content belongs to `privacy.md`. This spec places it (S-02 page 3, S-19) and requires that it is readable offline, inside the app.

### 11.4 S-22 Delete all data

**R-PR-65. Delete all data.** The screen, its text and its confirmation belong to `privacy.md`; capture deletes its part (R-CP-51) and gamification resets its state (gamification §11). This spec requires: reached only from S-19; an explicit confirmation step; disabled while writes are disabled (R-PR-10); it clears every setting of R-PR-11 and resets the session state of R-PR-14; afterwards the navigation stack is replaced so S-02 is its root (Back on S-02 page 1 leaves the app). Wording follows R-CP-54.

### 11.5 S-23 About and licences

**R-PR-66. About.** App name, version and build (`product.about.version`), `product.about.licence` (MIT, P-15), and the **open-source notices** (`product.about.notices`): a generated, **committed** notices file covering the shipped JavaScript packages, the native Gradle dependencies (including the ML Kit document scanner and Google Play services libraries) and the landmark model's licence notice. CI checks that the committed file is up to date; the generation method is left to an ADR or the item. A link to the source repository, if shown, opens the system browser.

## 12. Product texts

**R-PR-67. Keys and limits.** Every `product.*` text is a translation key, at most **120 characters** in English, with plural forms where a count appears, and matches neither `/\b(ai|smart|intelligen\w*|accura\w*|perfect\w*|permanent\w*|unrecoverable)\b/i` (as R-CP-60) nor `/\b(lose|lost|broke|broken|hurry|last chance)\b/i` (as AC-GM-25). Source code has no string literals in JSX text or in accessibility props outside the translation files (AC-PR-55).

**R-PR-68. Draft texts** (English; wording approved with this spec):

| Key | Draft |
|---|---|
| `product.welcome.title` | Learn to draw heads, one step at a time. |
| `product.welcome.body` | Pick a photo of a face. Loomisy turns it into a Loomis construction sketch you draw on paper. |
| `product.welcome.age` | Loomisy is made for ages 13 and up. |
| `product.howItWorks.flow` | Pick a face, choose how many steps, then draw each step on paper and scan it to check it. |
| `product.howItWorks.rules` | The rating, the sketch, the step check and the points all follow fixed rules. |
| `product.howItWorks.passMark` | About {passMark} % line match unlocks the next step. Retries are unlimited and keep full points. |
| `product.howItWorks.rounding` | The line match is rounded down to the nearest 5 % and shown as "about", because photos and lines vary. |
| `product.onboarding.paper` | Your paper: {paper}. You can change it for each drawing. |
| `product.onboarding.start` | Get started |
| `product.common.next` / `.done` / `.cancel` / `.ok` / `.change` / `.tryAgain` / `.loading` | Next / Done / Cancel / OK / Change / Try again / Loading your progress |
| `product.home.newDrawing` | New drawing |
| `product.home.allDrawings` | All drawings ({count} unfinished) (none: All drawings) |
| `product.home.empty` | No drawings yet. Pick a face photo to start your first one. |
| `product.progress.title` | Your progress |
| `product.progress.total` | {points} points in total (one: {points} point in total) |
| `product.progress.finishedCount` | {count} drawings finished (one: 1 drawing finished) |
| `product.drawings.title` | Your drawings |
| `product.drawings.empty` | No drawings yet. |
| `product.drawing.stepOf` | Step {step} of {steps} |
| `product.drawing.sheet` | Sheet {sheet} |
| `product.drawing.finished` | Finished · {points} points (one: {points} point) |
| `product.drawing.continue` | Continue |
| `product.drawing.checkingLast` | Checking your last photo… |
| `product.drawing.menu` | Drawing options |
| `product.face.title` | Choose a face to draw |
| `product.face.camera` | Take a photo |
| `product.face.gallery` | Choose from your photos |
| `product.face.tips` | One clear face, from the front to a three-quarter view, in even light. |
| `product.face.mirrorNote` | Some camera apps save selfies mirrored; the sketch follows the photo as saved. |
| `product.face.checking` | Checking the photo… |
| `product.face.chooseAnother` | Choose another photo |
| `product.rating.base` | {base} base points (one: {base} base point) |
| `product.rating.howRated` | Rated by fixed rules from the head's estimated angle. |
| `product.steps.title` | How many steps? |
| `product.steps.start` | Start drawing |
| `product.steps.locked` | The number of steps and the points are fixed once you start. |
| `product.paper.title` | Which paper are you drawing on? |
| `product.paper.a4` / `.a5` / `.letter` / `.sketch9x12` / `.sketch55x85` | A4 / A5 / US Letter / 9 × 12 in sketch pad / 5.5 × 8.5 in sketch pad |
| `product.paper.hint` | Use the same sheet for every step of this drawing. |
| `product.step.scan` | Scan this step |
| `product.step.tips` | Tips |
| `product.step.legendNew` / `.legendEarlier` | New in this step / Earlier steps |
| `product.step.view.label` | View |
| `product.step.view.sketchOnPhoto` / `.sketchOnly` / `.photoOnly` | Sketch on photo / Sketch only / Photo only |
| `product.step.fit` | Fit to screen |
| `product.step.paper` | Paper: {paper} |
| `product.step.lastResult` | Last check on this step |
| `product.step.seeResult` | See result |
| `product.step.howChecked` | How the check works |
| `product.step.previousPassed` | Step {step} passed. On to the next one. |
| `product.tips.title` | Before you scan |
| `product.tips.paper` | Use plain white paper and a graphite pencil or dark pen; coloured pencils may not be seen. |
| `product.tips.glare` | Avoid glare and keep the whole sheet in view. |
| `product.tips.surface` | Lay the sheet flat on a darker surface, so its edges stand out. |
| `product.tips.wholeSheet` | Keep the whole sheet in the scan; don't crop it. |
| `product.tips.scan` | Scan |
| `product.confirm.check` / `.turn` / `.scanAgain` | Check this step / Turn / Scan again |
| `product.confirm.changePaper` | Change paper size |
| `product.checking` | Checking your lines… |
| `product.result.scanAgain` | Scan again |
| `product.result.back` | Back to the sketch |
| `product.result.next` / `.finish` | Next step / Finish |
| `product.result.howChecked` | How was this checked? |
| `product.result.overlay` | Show the target on your page |
| `product.result.overlayNote` | Where the check placed this step's lines on your page. |
| `product.result.overlayNotChecked` | Lines that couldn't be checked are not shown. |
| `product.restart.confirm` | Your passed steps on this sheet will be cleared. Points and streak days you already have stay. |
| `product.restart.confirmButton` | Start again |
| `product.delete.action` | Delete drawing |
| `product.delete.confirmUnfinished` | Delete this drawing? Its photo, sketch and results will be removed from this phone. |
| `product.delete.confirmFinished` | Delete this drawing? Its photo, sketch and results will be removed from this phone. Your points stay. |
| `product.delete.confirmInvalid` | Delete this drawing? What is left of it will be removed from this phone. |
| `product.delete.confirmButton` | Delete |
| `product.redraw.action` | Draw this face again |
| `product.redraw.note` | The new sketch follows the current rules, so it may differ a little. |
| `product.settings.title` | Settings |
| `product.settings.paper` / `.tips` / `.howItWorks` / `.privacy` / `.deleteAll` / `.about` | Default paper size / Tips for scanning / How it works / Privacy / Delete all data / About and licences |
| `product.about.version` | Version {version} ({build}) |
| `product.about.licence` | Loomisy is open source under the MIT licence. |
| `product.about.notices` | Open-source notices |
| `product.a11y.shutter` / `.switchCamera` | Take photo / Switch camera |
| `product.a11y.turned` | Turned {degrees} degrees |
| `product.a11y.canvas` | Step {step} of {steps}. New lines: {lines} |
| `product.a11y.stepProgress` | Step {step} of {steps}, {passed} passed |
| `product.a11y.back` | Back |
| `product.permission.cameraContinue` | Continue |
| `product.a11y.onboardingPage` | Page {page} of {pages} |

Notes on the last three rows, added 2026-12-02 for `design-system.md` §10 (approved by the user 2026-12-02 in the text-drafts PR):
- `product.a11y.back` labels the top app bar's back icon button; TalkBack adds the button role.
- `product.permission.cameraContinue` is the continue button of the camera explanation dialog (R-PR-30) that shows `capture.permission.cameraWhy` and then opens the system prompt; Cancel uses `product.common.cancel`. It has its own key, apart from `product.drawing.continue`, because the meaning differs.
- `product.a11y.onboardingPage` is the spoken S-02 page indicator. `{page}` and `{pages}` are numbers formatted for the locale; no noun follows a count, so it needs no plural forms. `{pages}` follows `design-system.md` §10 and the `{step}` / `{steps}` pattern of `product.a11y.stepProgress`.

Texts taken from other specs keep their source wording and only gain a key here: `product.face.mirrorNote` (R-CP-5), `product.rating.howRated` (R-CX-18's example), `product.tips.paper` with `product.tips.glare` (R-EV-63, split to stay under 120 characters), `product.tips.surface` and `.wholeSheet` (R-CP-12), `product.confirm.check`, `.turn`, `.scanAgain` (R-CP-22), `product.restart.confirm` (R-CP-28), `product.drawing.checkingLast` (capture §14).

**R-PR-69. Honest wording (C-08).** Product texts follow R-CP-59, R-CX-18, R-EV-44 and R-GM-38: the face points and the page scanner are on-device machine-learning models; the rating, sketch, check and points are fixed rules; the score is a "line match", "about", never "accuracy", a grade or a judgement of talent. The store listing and screenshots follow the same rule (with `privacy.md`'s store work).

**R-PR-70. No dark patterns** (R-GM-39, P-10). No guilt or loss messages, no countdowns or "last chance", no streak-at-risk warnings beyond `gamification.streak.notYet`, no notifications, no prompts to rate or share, no purchases, no confirm-shaming on Cancel buttons, and **no promotional or rating interstitial**. The N default is 6 (×1.4, P-04); no default costs the user anything they did not choose. **Delete is reachable in at most two taps from S-06 and S-13** (menu, then "Delete drawing").

**R-PR-71. Mechanics, not branding (C-10).** No names, mascots, icons, sounds or texts copied from other apps; streak, level and points visuals are original (design-system). No other scanner app's names or screens are imitated (R-CP-61).

## 13. Accessibility, orientation and devices

**R-PR-72. Text scaling.** All text uses scalable units and follows the system settings up to **the largest system font and display size** (font up to 200 % on Android 14+). At that size no key text or control is cut off or overlaps: screens scroll instead (AC-PR-45).

**R-PR-73. Contrast and targets.** Text contrast meets at least WCAG 2.1 AA (4.5 : 1, 3 : 1 for large text) for every text/background token pair of `design-system.md`, and every interactive control has a touch target of at least 48 × 48 dp.

**R-PR-74. Screen reader labels.** With TalkBack on, every control has a spoken label (a translation key) and role. At least: New drawing, Continue, Take a photo, Choose from your photos, shutter, camera switch, each N option (its full points text), paper options, Change, Scan this step, Tips, view mode switch, Fit to screen, Turn (with `product.a11y.turned`), Check this step, Scan again, Change paper size, Next step, Finish, overlay switch, drawing menu and its items, D-1 and D-2 buttons. The S-13 canvas is described with `product.a11y.canvas`, listing its new lines by `nameKey` through `{lines}`; the progress row with `product.a11y.stepProgress`.

**R-PR-75. Not colour alone.** Current-step lines (R-PR-37), pass and not yet (R-PR-51), passed steps in the progress row and the streak state are each conveyed by text or shape as well as colour; each such component takes a text or shape property, not only a colour.

**R-PR-76. Motion.** Animations respect the system's "remove animations" setting; S-16's indicator then shows a static state with `product.checking`.

**R-PR-77. Orientation** (PRQ-4). The app config sets **one portrait lock** for the whole app; on phones (smallest width < 600 dp) every screen therefore stays portrait. Layouts must also work in landscape on **large screens** (smallest width ≥ 600 dp), because Android 16+ ignores the lock there for apps targeting API 36: each screen offers a usable, scrolling portrait-style layout in landscape (content centred, nothing cut off); no separate landscape design. Capture's portrait lock (R-CP-21) has the same limit on large screens. Google's scanner screens are Google's.

**R-PR-78. System Back, edge-to-edge and process death.** System Back follows §3.2 and the per-screen rules. Predictive back and edge-to-edge display are verified in the first UI item (§17). If Android ends the process in the background, reopening goes through S-01 and lands on Home, or on S-09 with a recovered picker result (R-PR-20); drafts are gone (R-CP-8), records and pending attempts are kept (R-CP-27).

## 14. Acceptance criteria

"Manual" = checked by hand on a phone or emulator and recorded in the item's `verify.md`. "E2E" = Maestro flow on the CI emulator with the fixture build profile (R-CP-64). Others are unit, component or app-service tests with fake adapters, or static checks.

| ID | Given | When | Then |
|---|---|---|---|
| AC-PR-1 | E2E: a fresh install, fixture face and synthetic page | first run, New drawing, the photo, N = 6, paper, step 1 scan, confirm, check | S-02's four pages, S-03, S-07, S-09, S-10, S-11, S-12, S-13, S-14, S-15, S-16 and S-17 appear in that order; a result screen is shown (score not asserted, R-EV-48) |
| AC-PR-2 | A fresh install | S-02 is shown | No permission dialog during first run; page 2 contains `capture.howItWorks`; page 4 shows the region default (fake region US → Letter, DE → A4) |
| AC-PR-3 | First run left at page 3; the app restarted | start | S-02 shows again from page 1 and nothing was stored |
| AC-PR-4 | A slow fake start; then a fake `reconcileAwards` that fails once | page 4 of S-02 | Slow: "Get started" is disabled with the start indicator until start step 6, then enabled; tapping it stores "onboarding done" and the paper default and opens S-03. Failing: page 4 shows `capture.start.retry` with "Try again" and "Get started" stays disabled; after the retry succeeds it is enabled |
| AC-PR-5 | The store fails to open (fake) | start | S-01 shows `capture.storage.unavailable` and "Try again"; no other screen is reachable; "Try again" re-runs the start |
| AC-PR-6 | A slow fake start (recovery and reconcile delayed) | S-03 is shown | Every write control of R-PR-10 is disabled with its label; S-04 and S-05 open; controls enable after reconcile |
| AC-PR-7 | Fake `reconcileAwards` failing once | start, then "Try again" on Home's banner | Banner with `capture.start.retry`; writes disabled; after the retry, the banner is gone and writes are enabled |
| AC-PR-8 | Scanner probe "unsupported", then "available" | "New drawing" twice | First tap: `capture.scan.unsupported`, no draft, S-07 not opened; "Scan this step" and "Draw this face again" hidden; existing drawings open and delete. Second tap: the probe runs again and S-07 opens |
| AC-PR-9 | Scanner probe "not yet downloaded", then "available" | "New drawing", then "Try again" | First `capture.scan.downloadNeeded` on S-03 and a download request; then S-07 |
| AC-PR-10 | Camera permission denied (fake) | "Take a photo" twice | First tap: `capture.permission.cameraWhy` then the system prompt; after denial: `capture.permission.cameraDenied`, the picker and "Open Settings"; the second tap shows the explanation again |
| AC-PR-11 | S-07; fake camera and picker that the user closes; fake camera that fails to open | — | S-07 shows `product.face.tips`, `product.face.mirrorNote` and the someone-else note slot; closing camera or picker returns to S-07 with no message; the failing camera shows `capture.camera.unavailable` and returns to S-07 |
| AC-PR-12 | Fake landmark results for each R-IN-4 reason, `PHOTO_CANNOT_OPEN` and `FACE_CHECK_UNAVAILABLE` | the photo is checked | S-09 shows the matching message with "Choose another photo" (or "OK" for unavailable); the stack after returning holds one S-07 (popped, not pushed); no record exists |
| AC-PR-13 | An accepted photo rated base 15; English and a fake German number locale | S-10, then S-11 | S-10: tier label, "15 base points", the reasons, the full sketch; no 0–100 number. S-11: options 3–10 with 30, 26, 23, 21, 20, 18, 17, 15 points; ×2 … ×1 (×1,75 and ×1,4 in the German locale); 6 pre-selected |
| AC-PR-14 | The user on S-10 or S-11 | Back to S-07, then Back from S-07 | No record and no file in `drawings/` or caches after the next start (R-CP-8) |
| AC-PR-15 | N = 6 confirmed from Home | "Start drawing", then Back on S-12 | One `created` record; S-12 with the default pre-selected; Back from S-12 lands on S-03 (S-07…S-11 are gone); S-05 lists the drawing as "Step 1 of 6" |
| AC-PR-16 | Fixture constructions with roll ±20° and segments beyond the photo (construction AC-18 case), N = 6 | S-13 at fit zoom at steps 1, 3 and 6 | Rendered coordinates = stored `segments` × one scale + one offset (same scale in x and y, no rotation, no mirroring); scale and offset identical at the three steps; every segment of every stage lies inside the canvas; only lines of steps 1..k are drawn |
| AC-PR-17 | N = 6, step 3 | S-13 render (component test) | Step 3's lines differ from steps 1–2's lines in colour and a non-colour property; within each group construction lines are twice the guide-line width; the legend shows both groups (only the new group at step 1) |
| AC-PR-18 | `viewTransform` with content boxes and viewports of several shapes | zoom 0.5, 1, 4, 6; pans past the edges; a mode switch | Zoom clamped to [1, 4]; pan clamped to the content; fit returns zoom 1 centred; the mode switch leaves the transform unchanged. Gestures checked by hand or Maestro |
| AC-PR-19 | S-13 for N = 3, step 1 | render | Four stage titles and instructions in stage order (R-STEP-3) and "Step 1 of 3" |
| AC-PR-20 | Fresh install | the first "Scan this step", Back on S-14, then the second "Scan this step" | S-14 shows the first time and "guidance seen" is stored at that moment; the second tap goes straight to the scanner; "Tips" opens S-14 any time (covers AC-CP-44) |
| AC-PR-21 | Fake scanner returns a page; drawing `created`; then step 2 | S-15 | Step 1: "Check this step", "Turn" (90° per tap, label "Turned 90 degrees"), "Scan again", `capture.confirm.turnHint`. Step 2: "Turn" turns 180°; no hint |
| AC-PR-22 | Fake output checks failing with each R-CP-17 code; `PAGE_SHAPE` in `created` and in `inProgress` | S-15 | The matching `capture.page.*` message and "Scan again"; "Change paper size" only for `capture.page.shape`; the restart action only for `capture.page.shapeLocked`; no attempt recorded |
| AC-PR-23 | Fake store failing with no space at record creation and at submit | "Start drawing"; "Check this step" | `capture.storage.full`; the user stays on S-11 (draft kept) or S-15; no record, attempt or pending page is created |
| AC-PR-24 | Fake scanner cancelled; fake scanner failing to start | "Scan this step" | Cancel: back on S-13 with no message. Failure: S-13 shows `capture.scan.failed` |
| AC-PR-25 | A live not-yet result with two findings, the `extraMarks` note and the `ROOM` warning | S-17 | "Line match: about {displayScore} %", the not-yet text, the two findings, the note, the warning, `evaluation.note.retake`; "Scan again" is the primary action; the exact score is not shown |
| AC-PR-26 | Live passes at step 2 of 6 with streak changes `extended`, `restarted`, `same` and `reanchored` | S-17, then "Next step" | `gamification.streak.current` for `extended`, `gamification.streak.restart` for `restarted`, no streak line for `same` or `reanchored`; then S-13 at "Step 3 of 6" |
| AC-PR-27 | A live scored result with a `placement`, one line in `notChecked` and one in `drewAhead` | toggle the overlay; then send the app to the background and back; then reopen via "See result" | Target lines drawn within 1 px of `placeOnPage(placement, q)` (the overlay calls evaluation's function, not its own copy); the `notChecked` and `drewAhead` lines are not drawn and `product.result.overlayNotChecked` shows; after the background round trip the switch is gone; the read-only S-17 has no switch; no page file exists in storage. Leaving S-16 before S-17 releases the buffer (its holder is empty) |
| AC-PR-28 | Live rejected results `OFF_PAGE`, `PREVIOUS_LINES_NOT_FOUND`, `LINES_HIDDEN`, `NOTHING_NEW` | S-17 | The reason message, no score; the restart action for the first three only |
| AC-PR-29 | Stored attempts of an unfinished drawing: a scored not-yet, a scored pass of an earlier step, a rejected `DRAWING_TOO_SMALL` on Letter paper, a rejected `OFF_PAGE` as the current step's latest attempt; then the same `OFF_PAGE` attempt while another page of the drawing is pending; then the drawing finishes (fake) while its read-only S-17 is open | open each from S-13's card or S-06's step row; Back | Read-only S-17 shows the score line and outcome, or the rebuilt message with `{size}` for Letter; "Scan again" and the restart action only for the latest attempt of the current step with no pending attempt (restart only for `OFF_PAGE`); with a pending attempt, neither; when the drawing finishes, both disappear at once; no findings, notes, streak line or overlay switch; Back returns to the screen it was opened from |
| AC-PR-30 | Back on S-16 during a slow check, the user on that drawing's S-13 | (a) a non-finishing pass is recorded; (b) a finishing pass is recorded; (c) as (b) but the user is on S-05 | (a) S-13 moves to the next step and shows `product.step.previousPassed`. (b) S-13 is replaced by S-18 with the award's points, levels and streak line; the in-memory outcome is then empty. (c) No S-18 and the in-memory outcome is empty; S-05 shows the drawing as finished with its points; opening it goes to S-06, never S-13; an open D-1 or drawing menu for it re-renders without restart |
| AC-PR-31 | Two drawings each with a submitted page (fake slow evaluation); then a third case where the waiting drawing is deleted while the first check runs | both checks queued | Checks run one after the other in the check queue; a delete or restart of another drawing is not held up by the running check; the second drawing shows `product.drawing.checkingLast` until its own check has run. Deleted waiting drawing: the delete completes at once, its queued check is skipped silently (no `PENDING_LOST`, no error, no record or file reappears) |
| AC-PR-32 | An `inProgress` drawing at step 3 of 6 | the restart action from S-17, S-13's menu and S-06's menu; confirm D-1; also Cancel | D-1 shows `product.restart.confirm`; after confirm: S-12 with the drawing's paper → S-13 at "Step 1 of 6", "Sheet 2"; points, N and rating unchanged on S-06; Cancel changes nothing |
| AC-PR-33 | A finished drawing; a drawing with a pending attempt | open their menus | No restart action for either; delete offered for both; the finished drawing has no "Continue" |
| AC-PR-34 | A live finishing pass, total 110 before, points 21 | S-17 → "Finish" | S-18 shows "+21 points", the breakdown, "Level 4", the level-up line, "11 / 80 points to level 5" (as AC-GM-29); "Done" → S-03 |
| AC-PR-35 | A finished drawing, an unfinished one and a quarantined row, each viewed first | delete each via D-2 | Texts `confirmFinished`, `confirmUnfinished`, `confirmInvalid`; each drawing gone from S-05 and Home; total points and level unchanged for the finished one; no file derived from the face photo remains in the cache directory |
| AC-PR-36 | "Draw this face again" from S-06 with an accepted stored input; with a rejected one (AC-CP-52 fixture); Back on S-10 from S-18 | tap | Accepted: S-10 with a rating from the current rules, then S-11; a new drawing with a new ID after "Start drawing". Rejected: `capture.redraw.rejected` and "Choose another photo" → S-07. Back on S-10 returns to S-06 or S-18 with no draft |
| AC-PR-37 | Three unfinished drawings with different steps, sheets and papers | open each from S-05 and Home's Continue card | Each opens at its own current step with its own paper; Continue shows the one with the latest activity |
| AC-PR-38 | A `created` drawing; the same with a pending attempt; an `inProgress` drawing | S-13 | "Change" for paper only in the first case |
| AC-PR-39 | A fake picker adapter whose pending result holds an image stored in the picker's cache sub-folder; one with none; one whose image cannot be read in time | app start after onboarding, with the real `cleanupPlan` order of R-CP-26 | With an image: it is read into the in-memory draft before step 3 deletes the cache sub-folder, then S-09 opens with it; with none: S-03; unreadable: S-03 with no message and no draft |
| AC-PR-40 | Data, settings (view mode, paper default, guidance seen, onboarding done), a cached probe result and a pending-lost marker | "Delete all data" confirmed (fake privacy screen) | S-02 is the stack root (Back on page 1 leaves the app); every R-PR-11 setting is absent; the next "New drawing" runs the probe again; no marker shows |
| AC-PR-41 | S-13 in "sketch on photo" mode | switch to "sketch only"; restart the app | The mode applies at once, the write goes through the queue, and after restart S-13 opens in "sketch only" |
| AC-PR-42 | Source and component config | static check and component test | Every image component that shows face photos, thumbnails or sketch renders uses a memory-only cache policy and writes no file |
| AC-PR-43 | A pending attempt dropped at start (`PENDING_LOST`) | S-03 and the drawing's S-13 | `capture.page.pendingLost` on its card and in S-13, gone after the user opens the drawing |
| AC-PR-44 | Fake clock at 23:59 on Home with the streak done today | midnight passes | The line changes from `doneToday` to `notYet` without a restart (as AC-GM-20) |
| AC-PR-45 | Manual: largest system font and display size, TalkBack on | walk AC-PR-1's path and S-17, S-18 | No cut-off or overlapping text (screens scroll); every control of R-PR-74 is announced with its label; the S-13 canvas description lists the new lines |
| AC-PR-46 | The design-system tokens | unit test | Every text/background token pair meets 4.5 : 1 (3 : 1 for large-text pairs) |
| AC-PR-47 | Every interactive component | component test | Hit area ≥ 48 × 48 dp |
| AC-PR-48 | The line-style, outcome, progress-mark and streak components | component test | Each colour-coded state also has a text or shape property that differs between states |
| AC-PR-49 | Reduced motion on (fake setting) | S-16 | A static indicator with `product.checking`; no running animation |
| AC-PR-50 | Every control listed in R-PR-74 | component test | `accessibilityLabel` from a translation key and the right `accessibilityRole`; the canvas label lists the step's new line names through `{lines}` |
| AC-PR-51 | Manual: S-13 open for 10 minutes untouched (screen timeout 1 min); then the app sent to the background | — | The screen stays on while S-13 is in front; it turns off normally after leaving S-13 or in the background |
| AC-PR-52 | The app config; manual on a phone; manual on a large-screen emulator (smallest width ≥ 600 dp, API 36) | static check; rotate every screen | The config has one portrait lock for the app; on the phone every screen stays portrait; on the large screen every screen in landscape is usable and scrolls, with nothing cut off |
| AC-PR-53 | Manual: airplane mode, scanner modules already installed | AC-PR-1's path | Everything works; no screen mentions the network |
| AC-PR-54 | The English translation file | scanned | Every key of R-PR-68 exists, ≤ 120 characters, with plural forms where it has a count; none matches either pattern of R-PR-67 |
| AC-PR-55 | The app source | lint rule in `npm run verify` | No string literal in JSX text or in `accessibilityLabel`, `accessibilityHint` or similar props outside the translation files |
| AC-PR-56 | Route files under `app/` | test against a committed allow-list mapped to §3.1 | Every route maps to a screen of §3.1 and every screen has a route; no route offers badges, purchases, sharing, notifications, statistics or a "change steps" action |
| AC-PR-57 | The committed open-source notices file | CI check | Fails when the file differs from a fresh generation; it lists the JavaScript packages, the ML Kit document scanner and Google Play services Gradle dependencies, and the landmark model's notice; S-23 shows it |
| AC-PR-58 | Manual: a physical low-end Android 10 (API 29) phone that meets the scanner's 1.7 GB minimum; if only an emulator is available, its timing is recorded as indicative only | time 10 step checks | Times recorded in `verify.md` (emulator times marked indicative); S-16 keeps animating with no timeout; if they exceed R-EV-50's budget, the item says so openly and no text promises a time |
| AC-PR-59 | Manual: the full happy path with real paper: one drawing, N = 3, all three steps passed | — | Home shows the new points, level and streak; the drawing is finished in S-05 with its points |
| AC-PR-60 | S-20 | render | Contains `capture.howItWorks`, `product.rating.howRated`, `evaluation.score.howChecked`, `product.howItWorks.rounding`, `gamification.points.rules` and `product.howItWorks.passMark` with `PASS_MARK` (70) |

## 15. Traceability of requirements placed on this spec

| Source | Requirement on `product.md` | Satisfied by |
|---|---|---|
| capture §14 | Face source choice | R-PR-30, R-PR-31, AC-PR-10, AC-PR-11 |
| capture §14 | Rejection with "Choose another photo" | R-PR-32, AC-PR-12 |
| capture §14 | Rating and N choice | R-PR-33, R-PR-34, AC-PR-13 |
| capture §14, R-CP-12 | Guidance once, reachable from "Tips" | R-PR-41, R-PR-45, AC-PR-20 |
| capture §14, R-CP-12, R-CP-13 | Paper size before step 1 of every drawing and after every restart; default by region, then last choice; changeable only while `created` | R-PR-17, R-PR-35, R-PR-40, R-PR-58, AC-PR-2, AC-PR-15, AC-PR-38 |
| capture §14 | The scanner | R-PR-46, AC-PR-24 |
| capture §14, R-CP-22, R-CP-18, R-CP-19 | Confirm with "Check this step", "Turn", "Scan again" | R-PR-47, AC-PR-21 |
| capture §14, R-CP-28 | Drawing menu with "Start again on a new sheet" and "Delete" | R-PR-29, R-PR-41, R-PR-58, R-PR-59, AC-PR-32, AC-PR-33 |
| capture §14 | The list of drawings | R-PR-27, AC-PR-37 |
| capture §14, R-CP-42 | Quarantined-drawing state | R-PR-27, R-PR-59, AC-PR-35 |
| capture §14, R-CP-26 | "Checking your last photo…" | R-PR-15, R-PR-27, R-PR-42, AC-PR-31 |
| capture §14, R-CP-15 | `SCANNER_UNSUPPORTED` before a new drawing | R-PR-22, R-PR-23, AC-PR-8 |
| capture R-CP-15 | `SCANNER_DOWNLOAD_NEEDED` with retry; `SCANNER_FAILED`; cancel returns quietly | R-PR-23, R-PR-46, AC-PR-9, AC-PR-24 |
| capture R-CP-26, R-CP-40 | Start sequence; writes disabled; start-error state with retry | R-PR-10, R-PR-16, R-PR-18, R-PR-22, AC-PR-4…AC-PR-7 |
| capture R-CP-17 | Capture rejections with "Scan again"; paper-size and restart pointers for `PAGE_SHAPE` | R-PR-48, AC-PR-22 |
| capture R-CP-21 | Portrait-locked capture screens | R-PR-77, AC-PR-52 |
| capture R-CP-27 | `PENDING_LOST` shown | R-PR-22, R-PR-42, AC-PR-43 |
| capture R-CP-23, R-CP-44 | `STORAGE_FULL` | R-PR-34, R-PR-48, AC-PR-23 |
| capture R-CP-5 | Mirrored-selfie help text | R-PR-30, AC-PR-11 |
| capture R-CP-3 | Picker result recovered after process death | R-PR-20, AC-PR-39 |
| capture R-CP-10, PQ-7 | "Draw this face again"; `REDRAW_REJECTED` with "Choose another photo" | R-PR-60, AC-PR-36 |
| capture R-CP-11 | Closing camera or picker returns quietly; `FACE_CHECK_UNAVAILABLE` | R-PR-30, R-PR-32, AC-PR-11, AC-PR-12 |
| capture R-CP-35, R-CP-54 | Delete with confirmation; honest deletion wording | R-PR-59, AC-PR-35, AC-PR-54 |
| capture R-CP-46, PQ-2, PQ-3 | Drawings kept until deleted; unlimited unfinished drawings | R-PR-61, AC-PR-37 |
| capture R-CP-56…R-CP-58 | Camera permission on first camera use, explanation, denied path | R-PR-19, R-PR-30, AC-PR-2, AC-PR-10 |
| capture R-CP-59 | "How it works" names both ML models | R-PR-17, R-PR-63, AC-PR-2, AC-PR-60 |
| capture R-CP-51 | Delete all data (capture's part) | R-PR-65 (screen owned by `privacy.md`), AC-PR-40 |
| evaluation R-EV-66 | Sketch display: segments, roll kept, not mirrored, uniform scale, no crop, no rotation | R-PR-36, AC-PR-16 |
| evaluation R-EV-67, EQ-8 | Restart path and behaviour, offered with the three reasons and from the menu | R-PR-53, R-PR-54, R-PR-58, AC-PR-28, AC-PR-32 |
| evaluation R-EV-67 | A not-yet result shows the findings and a retake button | R-PR-51, AC-PR-25 |
| evaluation R-EV-67, EQ-14 (R-EV-54 `placement`, amended) | Target overlay on the user's photo | R-PR-52, AC-PR-27, AC-EV-50 |
| evaluation R-EV-41 | Restart offer on `action: 'restartDrawing'` | R-PR-53, R-PR-54, AC-PR-28, AC-PR-29 |
| evaluation R-EV-31, R-EV-43…R-EV-45 | Score "about N %", findings, notes, wording | R-PR-51, R-PR-63, R-PR-69, AC-PR-25, AC-PR-60 |
| evaluation R-EV-39 | Step-1 room warning shown | R-PR-51, AC-PR-25 |
| evaluation R-EV-46 | Never accuse the user | R-PR-53, AC-PR-54 |
| evaluation R-EV-50 | UI responsive with a running progress animation | R-PR-49, AC-PR-49, AC-PR-58 |
| complexity §3 | The rating may be shown before the sketch | R-PR-33, AC-PR-13 |
| complexity R-CX-17 | Tier, base points (before multiplier or final, "as the product spec decides"), reasons | R-PR-33 (base points on S-10), R-PR-34 (final points per N on S-11), AC-PR-13 |
| complexity R-CX-18, CQ-8 | Honest rating wording; no score number | R-PR-33, R-PR-63, AC-PR-13, AC-PR-60 |
| gamification R-GM-37 | Screens: choosing N (locale-formatted multiplier), finishing a drawing, home or profile | R-PR-21, R-PR-26, R-PR-34, R-PR-56, AC-PR-13, AC-PR-34 |
| gamification R-GM-27 | "Today" stays current | R-PR-24, AC-PR-44 |
| gamification R-GM-30 | The day's streak line | R-PR-21, R-PR-26, AC-PR-44 |
| gamification R-GM-38, R-GM-39, R-GM-40 | Honest wording; no dark patterns; no copied branding | R-PR-69, R-PR-70, R-PR-71, AC-PR-54, AC-PR-56 |
| gamification R-GM-8, capture R-CP-31 | N locked; no "change N" | R-PR-7, R-PR-29, R-PR-34, R-PR-58, AC-PR-56 |
| gamification R-GM-16 | Redraw earns full points | R-PR-60, AC-PR-36 |
| gamification GQ-8 | No notifications | R-PR-7, R-PR-70, AC-PR-56 |
| construction R-STEP-3 | Titles and instructions per stage, in order | R-PR-28, R-PR-40, AC-PR-19 |
| construction R-OUT-7 | Stroke weights guide 1 : construction 2; new lines may be highlighted | R-PR-36, R-PR-37, AC-PR-17 |
| construction OQ-11, R-IN-6 | User draws from the non-mirrored photo; rejection messages shown | R-PR-36, R-PR-32, AC-PR-16, AC-PR-12 |
| 02-product §2.2, P-01…P-10 | Core flow; v1 decisions | §2, §3.2, R-PR-1…R-PR-7, AC-PR-1, AC-PR-59 |

## 16. Decisions (user, 2026-12-01)

| ID | Question | Decision | Rationale |
|---|---|---|---|
| PRQ-1 | Minimum Android version | **Android 10 (API 29)**, set with `expo-build-properties` `minSdkVersion` 29 (architect sign-off in the first app item); a manual timing check on a low-end Android 10 device, and an open statement where checks are slower than R-EV-50 (R-PR-2, AC-PR-58) | The lowest version capture tests the picker on (AC-CP-2); Expo's floor (Android 7) would add untested versions; Android 13 would drop many phones in use |
| PRQ-2 | Data for the target overlay (EQ-14) | **Evaluation exposes the placement used (`H_k` as { C, R, φ } and δ, including a provisional δ) as an output-only field; page pixels kept in memory for the live result only.** Applied to `domain-evaluation.md` (R-EV-54, AC-EV-50); not stored with the attempt, so capture is unchanged (R-PR-52) | Shows exactly what was compared; nothing new is stored; no score changes |
| PRQ-3 | Navigation structure | **One stack with Home as hub** (R-PR-8) | The drawing session is full-screen; only three top places; Back stays predictable |
| PRQ-4 | Orientation | **Portrait on phones (smallest width < 600 dp); on large screens a usable scrolling portrait-style layout in landscape** (R-PR-77) | One layout to build; Android 16 ignores orientation locks on large screens for apps targeting API 36 |
| PRQ-5 | Age line on Welcome | **A plain "made for ages 13 and up" line, no age gate**, final wording with `privacy.md` (R-PR-17) | An age question would collect personal data the app otherwise never asks for |
| PRQ-6 | First run length | **Four pages; privacy not skippable** (R-PR-17) | Honest wording and the privacy summary are core promises (C-07, C-08) |
| PRQ-7 | Default view mode on S-13 | **Sketch on a dimmed photo**, remembered after the first change (R-PR-38) | The user sees both the face and the lines to copy |
| PRQ-8 | Keep the screen on in S-13 | **Always while S-13 is in front** (R-PR-43) | Drawing takes minutes without touching the phone; a window flag, released on leaving |
| PRQ-9 | Finish screen for a finishing pass recorded outside the live S-17 | **Live S-18 only if the user is on that drawing's S-13 when it is recorded (outcome kept in memory); otherwise, and always for passes recovered at start, no S-18** (R-PR-57) | Shows the moment when the user is there; no stored "finish seen" state |

## 17. Before implementation

1. **Done:** the evaluation amendment for PRQ-2 (R-EV-54 `placement` and `placeOnPage`, AC-EV-50, 2026-12-01).
2. **First app item (architect sign-off):** `expo-build-properties` `minSdkVersion` 29 (R-PR-2); the single portrait lock and the large-screen landscape behaviour (R-PR-77); predictive back and edge-to-edge checked on Android 15+ (R-PR-78); the keep-screen-on flag needs no permission in the merged manifest (R-PR-43); the image component's memory-only cache policy (R-PR-13).
3. **`design-system.md`:** styles for new versus earlier lines (R-PR-37), stroke-width mapping (R-OUT-7), the Turn control, contrast token pairs and target sizes (R-PR-73), original illustrations (Welcome, Tips).
4. **`privacy.md`:** the privacy summary (S-02 page 3, S-21), the "photo of someone else" note (S-07), the delete-all-data screen (S-22) clearing every R-PR-11 setting, the age line (PRQ-5), and a mention that the result overlay holds the page in memory only.
5. **Storage ADR:** the product settings of R-PR-11 next to capture's, and their clearing on delete-all.
6. **Open-source notices:** the generation method and CI check (R-PR-66), in an ADR or the item.

## Sources

Paraphrased in this spec's own words; no text or figures copied.

- Expo SDK reference, supported Android versions and target SDK per SDK (Android 7+, target API 36 for current SDKs): <https://docs.expo.dev/versions/latest/>
- Android, keep the screen on (window flag `FLAG_KEEP_SCREEN_ON`; the system lets the screen turn off in the background): <https://developer.android.com/develop/background-work/background-tasks/awake/screen-on>
- Android 14 features, non-linear font scaling to 200 %: <https://developer.android.com/about/versions/14/features>
- Android 16 behaviour changes (orientation and resizability restrictions ignored on large screens for apps targeting API 36): <https://developer.android.com/about/versions/16/behavior-changes-16>
- W3C, WCAG 2.1 success criterion 1.4.3 (contrast minimum): <https://www.w3.org/TR/WCAG21/#contrast-minimum>
- Android accessibility, touch target size of at least 48 × 48 dp: <https://support.google.com/accessibility/android/answer/7101858>

The screen inventory, navigation, view modes, overlay design and texts are this spec's own proposals, built on the approved specs and the user's decisions.
