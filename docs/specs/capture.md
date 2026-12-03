# Spec: capture (photos in, the drawing record, storage and deletion)

> Status: **approved by the user, 2026-12-01.** All sections approved; open questions decided (§19). Revised twice after the architect's review before approval. Numeric constants are provisional until the real-paper spike (§18). The related change to `gamification.md` was approved and applied (§20). Amended 2026-12-02 (`capture.howItWorks` length exception in R-CP-60 and AC-CP-39, decided by the user with LM-003). Amended 2026-12-02 (R-CP-26 gains the database clean-up after an interrupted delete-all and the gamification reset, with AC-CP-54 and AC-CP-55, from ADR-0006; the §5.1 A4/A5 note, from ADR-0007).

Related: [02-product.md](../02-product.md) (§2.2 steps 1, 4–7, §2.4, P-02, P-03, P-04, P-07, P-08, P-09, P-10, P-11), [domain-construction.md](domain-construction.md) (approved 2026-12-01; R-IN-1…6, R-OUT-1…10, OQ-11), [domain-complexity.md](domain-complexity.md) (approved 2026-12-01; R-CX-1, AC-CX-13, AC-CX-16), [domain-evaluation.md](domain-evaluation.md) (approved 2026-12-01; R-EV-17, R-EV-38, R-EV-41, R-EV-48, R-EV-49, R-EV-53…R-EV-68, §16, EQ-8, EQ-9, EQ-12, EQ-16), [gamification.md](gamification.md) (approved 2026-12-01; R-GM-3, R-GM-7…R-GM-12, R-GM-14, R-GM-15, R-GM-24, R-GM-26, R-GM-29, R-GM-32, §11), [ADR-0002](../adr/0002-expo-managed-workflow.md), [ADR-0003](../adr/0003-on-device-processing.md), constraints C-07, C-08, C-09, C-10, C-12 in [01-context.md](../01-context.md). §15 traces every upstream requirement to the rules here.

## 1. Purpose

Capture is everything between the phone's camera, photo library or page scanner and the pure domain modules, plus the on-device record of each drawing:

- the **face photo**: taking or picking it, making it upright, downscaling it, passing it to the landmark adapter and `construct`, showing rejections, and keeping it on screen while the user draws;
- the **step photos**: scanning the sheet with Google's ML Kit document scanner (decided 2026-12-01, §5.2), checking the scanner's output, turning it upright, resampling it to the chosen paper size, and handing the page to `evaluateStep`;
- the **drawing record**: its fields, its states (created, in progress, finished), restart and deletion, atomic writes and recovery after a crash;
- **retention**: what is stored, where, and for how long; permissions and their texts.

Capture holds no scoring logic. Its own decisions (page size, orientation, output checks, state transitions, record validation, clean-up) are pure functions; the camera, picker, scanner, files, database and clock sit behind adapters (§13).

## 2. Scope

**In scope (v1):** the face-photo flow (in-app camera or system photo picker); the step-photo flow (document scanner, camera only); checks on the scanner's output, orientation and resampling; paper size; the drawing record, its state machine and storage; retention and deletion of capture's data; Android permissions and their texts; capture's failure messages.

**Out of scope (v1):**
- Face landmarks and head pose (the ADR-0003 spike and its adapter); the construction, the rating and evaluation (their specs).
- Points, levels and the streak (`gamification.md`); capture stores the fields it needs and calls it.
- The full "delete all data" screen, store privacy labels, the privacy screen text and the age rating (`privacy.md`; §14 lists what capture hands over).
- Screen layouts and visual style (`product.md`, `design-system.md`).
- Importing step photos from files, the gallery or other apps (R-EV-59); several drawings on one sheet (evaluation EQ-11); exporting or sharing photos or drawings.
- iOS behaviour beyond "keeps building" (P-08). The iOS page-scanning route is part of the scanner ADR (§18).

## 3. Where capture sits

```
face photo                                   step photo
──────────                                   ──────────
in-app camera | system picker                guidance ─► ML Kit document scanner (Google UI,
      │                                                  on-device ML) ─► cropped JPEG page
normalise (R-CP-5): upright, downscale,                                       │
no metadata                                            output checks (R-CP-17)
      │                                                orientation (R-CP-18, R-CP-19)
landmark adapter (ML) ─► construct ─► rateComplexity   resample to paper size (R-CP-20)
      │ rejected: message (R-CP-7)                                            │
      ▼                                                confirm, "Turn" (R-CP-22) ─► pending page (R-CP-23)
draft ─► choose N ─► drawing record created (R-CP-8)  ────────► evaluateStep ─► result + gamification
                                                                 (R-CP-24)       in one transaction (R-CP-25)
```

**R-CP-1. Boundary.** Capture hands the domain only plain data: the normalised face photo's pixels and size to the landmark adapter, whose output is the `construct` input (construction R-IN-1); and, per step attempt, the `evaluateStep` input (evaluation R-EV-53) built from the stored pending page and the stored record. Domain functions never read the camera, files or the clock.

**R-CP-2. Network.** No capture code path makes a network call. Photos, pages, landmarks, constructions, ratings, references, results and drawing records never leave the phone (C-07, R-EV-65). Two exceptions are outside the app's own code and stated honestly:
- the **ML Kit document scanner** runs in Google Play services: its modules are downloaded by Play services, and ML Kit's terms say the APIs send performance and usage **metrics** to Google, while input images and results are not sent. The user accepted this on 2026-12-01; it needs its own ADR (§18) and user disclosure (§14);
- the **system photo picker** may download a photo the user keeps with a cloud provider. That is the operating system fetching the user's own photo.

## 4. Face photo

### 4.1 Source and normalisation

**R-CP-3. Sources.** The user takes a photo with the **in-app camera** (`expo-camera`, back or front, `mirror` off) or picks one image from the **system photo picker** (images only, single selection). Nothing else (files, share intents, URLs) is accepted in v1. If Android ends the app's process while the picker is open, the result is recovered on return (Expo ImagePicker `getPendingResultAsync`).

**R-CP-4. No broad storage access.** The gallery path uses the system photo picker, which needs no runtime permission ([Android photo picker](https://developer.android.com/training/data-storage/shared/photo-picker); Expo ImagePicker: "No permissions request is necessary for launching the image library"). Google Play's photo and video permissions policy steers apps with one-time or infrequent photo needs to the system picker and bars them from `READ_MEDIA_IMAGES`. So:
- the merged Android manifest has exactly the permissions of R-CP-55. Expo ImagePicker's manifest adds `CAMERA`, `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`, and `RECORD_AUDIO` unless disabled; they are removed with the plugin flags (`microphonePermission: false`) and `android.blockedPermissions`. Its `cameraPermission: false` flag is **not** used, because it would block the `CAMERA` permission that `expo-camera` needs;
- the picker's legacy mode is not used and no persistable URI grant is taken: the picked image is read once, then only the normalised copy is kept;
- the picker works without permission on Android 10 (API 29, backported picker or the document-open fallback) and on Android 13+ (API 33+), checked on emulators (AC-CP-2).

**R-CP-5. Normalisation.** Before landmarks run, the photo becomes the **working photo**:
1. decoded, subsampled at decode time when the original is much larger than needed (to save memory); JPEG, PNG, WebP and HEIC/HEIF where the platform decodes them, anything else is `PHOTO_CANNOT_OPEN`;
2. the EXIF orientation applied, so the pixels are upright as the photo was taken;
3. **not mirrored where the app controls it**: in-app front-camera photos are taken with `mirror` off, so they show the scene as it is (construction OQ-11). The live front-camera preview may be mirrored for comfort; the confirm screen shows the working photo. A mirrored selfie picked from the gallery (saved mirrored by another camera app) **cannot be detected** and is used as stored; the help text says so ("Some camera apps save selfies mirrored; the sketch follows the photo as saved.");
4. downscaled, never upscaled, so the long side is ≤ `FACE_LONG_PX`, with no visible aliasing (area averaging or an equivalent filter);
5. converted to sRGB and encoded as JPEG at `FACE_JPEG_Q`, **with no metadata** (no EXIF, GPS, XMP or maker notes).

**R-CP-6. One pixel frame.** The landmark adapter runs on the **encoded working file** (decoded again), so the pixels it sees are the ones shown on screen. The `construct` input's image width and height are the working photo's (R-IN-1). The stored construction's `segments` are therefore in the working photo's pixels, and the sketch overlay and the photo always line up.

### 4.2 Check, rate, confirm

**R-CP-7. Checking the photo.** The working photo goes through the landmark adapter, then `construct`:
- **rejected** (`ok: false`, R-IN-4): the screen shows the reason's message (§6.1) and "Choose another photo". The working photo and every temporary file are deleted; nothing is stored;
- **accepted**: `rateComplexity(model)` runs **once**; the screen shows the tier, base points and reasons (AC-CX-16). When the user confirms the photo, that rating is the drawing's rating (R-CX-1). It is never recomputed for this drawing.

**R-CP-8. Draft, then record.** From pick to the choice of N, the photo, construct input, construction and rating form a **draft** held in memory, with the working photo in the cache directory. Backing out deletes the draft. When the user confirms N:
1. the working photo is moved into the drawing's private folder (`drawings/<drawingId>/`);
2. then the record is created in **one transaction** (R-CP-39), holding everything of R-CP-29, including `N`, `multPct`, `points` and `gamificationVersion` (R-GM-7).

A crash between 1 and 2 leaves only an orphan folder, removed at the next start (R-CP-49). A draft is never persisted.

**R-CP-9. What is kept of the face.** Per drawing: the working photo (shown while drawing, R-CP-46); the **construct input** as normalised by the adapter (landmarks, pose, image size, face count and sizes, R-IN-1), with the adapter's version and the landmark model's version; the `construct` result (`model`, `stages`, `lines`); the step plan from `planSteps(stages, N)`; and the rating. **Not kept:** the original file, the picker URI, EXIF data, the landmark library's raw output. The construct input is face-derived data like the rest and is deleted with the drawing.

**R-CP-10. Computed once.** The construction, the step plan and the rating are stored at creation and read from the record ever after. `construct`, `planSteps` and `rateComplexity` never re-run for an existing drawing (R-CX-1 and its note), so an update or a different landmark run cannot change a drawing's sketch, targets or points mid-way. The stored construct input serves only a **new** drawing of the same face (§19, PQ-7): "Draw this face again" copies the working photo and construct input into a new record and runs `construct`, `planSteps` and `rateComplexity` on that input with the **current** rules (no landmark model run). The new drawing is computed once, at its own creation. Its sketch and points may differ from the earlier drawing's if the rules changed in between; the app never promises an identical sketch. If the current rules reject the stored input, nothing is created and the user sees `REDRAW_REJECTED` with "Choose another photo".

**R-CP-11. Other face-flow outcomes.** The user closing the camera or picker returns quietly. A decode failure is `PHOTO_CANNOT_OPEN`. The landmark model failing to load or run is `FACE_CHECK_UNAVAILABLE` (§6.1); the draft is dropped and the user can retry.

## 5. Step photos

### 5.1 Guidance and paper size

**R-CP-12. Guidance.** Before the user's **first** step photo ever, a guidance screen shows the evaluation text (R-EV-63: "Use plain white paper and a graphite pencil or dark pen; coloured pencils may not be seen. Avoid glare and keep the whole sheet in view.") and capture's own lines: "Lay the sheet flat on a darker surface, so its edges stand out." and "Keep the whole sheet in the scan; don't crop it." It is shown once (a stored flag) and stays reachable from a "Tips" link next to the step-photo button. The paper-size choice (R-CP-13) is shown before step 1 of every drawing and after every restart.

**R-CP-13. Paper size (EQ-16).**
- The list (decided, PQ-8): A4 (210 × 297 mm), A5 (148 × 210 mm), US Letter (215.9 × 279.4 mm), 9 × 12 in sketch pad (228.6 × 304.8 mm), 5.5 × 8.5 in sketch pad (139.7 × 215.9 mm). Each is `{ id, shortMm, longMm }` (R-EV-53).
- **Default on first use:** Letter if the device region is in `LETTER_REGIONS`, A4 otherwise. `LETTER_REGIONS` is derived in the paper-size ADR from the Unicode CLDR paper-size data and committed as a constant. After that, the **user's last choice** is the default for new drawings.
- Stored on the drawing record. It can be changed while the drawing is `created`. From the first pass it is **locked** (and stored in the reference, R-EV-55) until a restart (R-CP-34).
- Every step photo of a drawing is resampled to the drawing's stored paper size, never to the current default.

*Note:* A4 and A5 differ in aspect ratio by 0.33 % (1.4143 against 1.4189, because ISO 216 rounds each size to whole millimetres), so their resampled pages differ by 3 px on the short side (1131 and 1128 px, [ADR-0007](../adr/0007-paper-sizes.md) §1) and look almost the same; the size also matters for physical sizes in messages (evaluation `{size}` in R-EV-37).

### 5.2 Finding and straightening the sheet: decision

| Approach | How it works (own words) | Outcome |
|---|---|---|
| **A. Google ML Kit document scanner** (Android, Google Play services) | The app starts a scanning flow supplied by Play services: viewfinder with automatic edge detection, then crop and rotate screens; it returns the cropped, straightened page as a JPEG (optionally a PDF). Options include gallery import on or off, a page limit and a mode (basic editing, basic plus filters, or "full" with machine-learning clean-up). | **Chosen (user, 2026-12-01).** Tested edge detection and UX, no camera permission for the app, about 300 KB app size. Accepted costs: usage metrics sent to Google (no images), an ML component (C-08 wording), Android only, Play services required, no corner coordinates, the raw camera photo stays inside Play services. |
| B. Own rule-based quad detection on a still photo | Contours on a downscaled photo, simplified to a convex four-sided polygon (Douglas–Peucker), corners refined, perspective removed with a homography | Rejected for v1: to be built and tuned from scratch; fails on light or busy surfaces. Kept as the basis of a possible fallback (PQ-9). |
| C. B run live on camera frames | B on preview frames with a live outline | Rejected: needs a frame-processor camera library and native per-frame code. |
| D. Manual corners | The user drags four handles onto the sheet's corners | Rejected as the main path (slow on every photo); a fallback option in PQ-9. |

**R-CP-14. Scanner configuration.** The scanner is started with: **basic mode without filters** (no enhancement, no ML clean-up, which could alter pencil lines); **gallery import disabled** (EQ-9, R-EV-59); **page limit 1**; result format **JPEG** only. The native module and its Expo config plugin are chosen in the scanner ADR (§18). Capture treats the JPEG as the scanner's output; it never asks for or keeps a PDF.

**R-CP-15. Availability.** The scanner needs Google Play services and, per ML Kit's guide, Android API 21+ and at least 1.7 GB of RAM (otherwise it fails with an "unsupported" error). Its modules are downloaded by Play services on first use. Capture checks availability through the scanner adapter **before a new drawing is created**, so no one starts a drawing they cannot check. The probe tells three cases apart (the method, for example Play services' module install client, is confirmed in the ADR):
- **available**: the drawing flow starts;
- **not yet downloaded**: `SCANNER_DOWNLOAD_NEEDED`; the adapter asks Play services to download the modules, and the user can retry once it is done (this needs a connection, made by Play services, not the app);
- **unsupported** (no Play services, too little memory): `SCANNER_UNSUPPORTED`; new drawings are not offered (PQ-9, decided). Existing data stays viewable and deletable.

A scanner start failure on a supported phone is `SCANNER_FAILED`; the user cancelling the scanner returns quietly to the step screen.

**R-CP-16. What the scanner owns.** The scanner's own camera and review screens replace capture's own live guidance (the former PQ-6 is superseded) and these checks, which capture no longer runs: sheet not found, several sheets, sheet cut off, steep angle, corner placement. Capture keeps the checks it can apply to the scanner's output (R-CP-17) and evaluation's checks (R-EV-37).
- *Manual crop and rotate:* basic mode still lets the user crop and rotate in the scanner's review screen. Whether cropping can be turned off is checked in the ADR. Capture's guidance says not to crop (R-CP-12), `PAGE_SHAPE` catches gross crops (R-CP-17) and "Turn" fixes rotation (R-CP-18).
- *Accepted exceptions (user, 2026-12-01):* **R-EV-64**: the raw camera photo taken inside the scanner stays in Google Play services, outside the app's control; capture deletes every file it receives. **R-EV-55**: the perspective is removed from the sheet's edges by the scanner, not by capture; capture only turns the page and re-scales it to the chosen paper size (R-CP-20). The scanner's aspect estimate is not trusted. Both are recorded in the scanner ADR (§18) and noted in `domain-evaluation.md`.

### 5.3 Checks on the scanner's output

**R-CP-17. Output checks in order** (R-EV-36, R-EV-58). They run on the decoded scanner JPEG, scaled so the long side is 1600 px, before anything is stored. The first that fails gives the code; the user sees the message with "Scan again". A capture rejection is **not an attempt**: nothing is recorded (EQ-12). Thresholds are provisional (§17).

| Order | Check | Code |
|---|---|---|
| 1 | The scanner page's short side, in its own pixels, < `PAGE_MIN_SRC_PX` | `PAGE_TOO_SMALL` |
| 2 | With r = long side / short side: \|r_scan / r_paper − 1\| > `ASPECT_TOL` | `PAGE_SHAPE` |
| 3 | Median luma of the page < `PAGE_DARK` | `TOO_DARK` |
| 4 | Glare: the total area of connected regions with luma ≥ `CLIP_LUMA`, counting only regions each ≥ `GLARE_BLOB_MIN` of the page, > `GLARE_MAX` of the page | `GLARE` |
| 5 | Blur: over pixels with a strong luma gradient, the median 10–90 % rise width across the edge is measured separately along x and along y; the larger of the two medians > `EDGE_BLUR_MAX` px. Skipped when there are fewer than `EDGE_MIN_COUNT` such pixels | `BLURRY` |

*`PAGE_SHAPE` trusts the paper choice.* The chosen paper size is taken as true; the check only catches gross errors: a far-off paper size, a cropped scan, or a near-square result whose portrait or landscape orientation cannot be told. While the drawing is `created`, the message points to the paper size and a rescan (`capture.page.shape`). Once the paper is locked, it points to a rescan or to starting again on a new sheet (`capture.page.shapeLocked`, with the restart action, R-CP-28).

*Blur on sparse pages.* Below `EDGE_MIN_COUNT` the blur check is skipped. A blank page is then evaluation's `NO_DRAWING`, and a blurred page with few lines is caught by evaluation's `UNCLEAR_LINES` or scores low (R-EV-37).

*Alignment with evaluation:* `CLIP_LUMA` equals evaluation's `CLIP_LEVEL` (250), and `GLARE_MAX` (blobs only) is well below evaluation's `CLIP_MAX` (0.2 of all clipped pixels), so capture asks for a rescan before evaluation's `LOW_CONTRAST` fallback would trigger. Taking the larger of the two directions catches motion blur, which smears in one direction only.

### 5.4 Orientation and resampling

**R-CP-18. Orientation at step 1.** While the drawing is `created`, the confirm screen (R-CP-22) shows the resampled page as the scanner returned it, with a **"Turn"** control that rotates it by 90° clockwise per tap (re-sampling to the paper size in the new orientation) and the line "Turn the page until your drawing is upright." (`capture.confirm.turnHint`). Submitting confirms the page as **upright** (R-EV-56). The attempt stores its orientation (`portrait` or `landscape`). At the first pass, the record's `pageOrientation` is locked with the paper size, until a restart.

*Why a user control:* with the phone held flat over the sheet, the phone's own orientation sensor cannot tell which way is up, so the scanner's output may come back turned by a quarter or half turn.

**R-CP-19. Orientation at step k ≥ 2.** Capture compares the scanner page's orientation (landscape when wider than tall) with the stored `pageOrientation`. If they match, the page is used as returned; if not, it is turned by 90° clockwise. The result always has the stored page size, so only a 0° or 180° doubt remains, which evaluation's registration seeds resolve (R-EV-17). The confirm screen's "Turn" then rotates by 180°, so the user can fix an upside-down page by eye; this matters for the early steps whose reference looks the same both ways round (R-EV-38).

**R-CP-20. Resampling to the paper size.** The scanner's aspect estimate is **not trusted**: a wrong aspect would stretch the drawing and hide or invent proportion errors. After the 90° turns (exact, lossless), the page is resized **independently in x and y** to the output size: long side 1600 px, short side `round(1600 × shortMm / longMm)`, in the page's orientation (R-EV-55; for example A4 portrait 1131 × 1600, Letter landscape 1600 × 1236). Shrinking averages the covered area, so thin pencil lines are not dropped; enlarging uses bilinear sampling. Output: RGBA 8-bit sRGB, row-major, no padding (R-EV-55); no colour, contrast, sharpening or clean-up filters.

**R-CP-21. Portrait-locked screens.** Capture's own step-flow screens (guidance, paper size, confirm) are locked to portrait, so turning the phone over the sheet does not rotate them. The scanner's screens are Google's.

### 5.5 Confirm

**R-CP-22. Confirm screen (PQ-5, decided).** After the scanner returns and the checks pass, the screen shows the straightened, resampled page with **"Check this step"** (primary), **"Turn"** (R-CP-18, R-CP-19) and **"Scan again"**. The scanner JPEG is kept until the user submits, scans again or leaves the screen (R-CP-45).

### 5.6 Submitting and recording an attempt

**R-CP-23. Submit.** Tapping "Check this step" is the **submit moment** (R-GM-26). In this order, inside the write queue (R-CP-40):
1. the clock adapter gives `submittedAt` (epoch ms) and the UTC offset; `submittedOn = localDateOf(submittedAt, offset)` (R-GM-24);
2. the page is written in capture's own **lossless raw format**: a header (format version, width, height, CRC-32 of the pixels) followed by the RGBA pixels, to `pending/<attemptId>.rgba` in the app-private files directory, through a temporary name and a rename;
3. one transaction adds the **pending attempt** `{ attemptId, stepIndex, orientation, submittedAt, submittedOn, pageFile }` to the record;
4. the scanner JPEG is deleted (R-EV-64). Step photos are never written to the gallery or shared storage: the app includes no media-library module and no write permission.

If any write fails for lack of space, the user sees `STORAGE_FULL`, the partial pending file is removed and no attempt exists. A drawing has at most one pending attempt; the scan button is not offered while one exists.

**R-CP-24. Running the check.** `evaluateStep` receives the page **decoded from the stored pending file** (header and CRC checked), so a first run and a recovery run see the same pixels; with the drawing's stored paper size, construction (`frame`, `lines`), step plan, `stepIndex` and current reference (`null` at step 1) (R-EV-53). Determinism starts at this file (R-CP-65).

**R-CP-25. Recording the result.** One **exclusive transaction** in the shared database (R-CP-36) applies:
- the `recordResult` transition (R-CP-33): the attempt `{ attemptId, sheet, stepIndex, orientation, submittedAt, submittedOn, appVersion, status, reason?, score?, displayScore?, passed?, version }` is appended (R-EV-61), the pending attempt cleared and, on a pass, the step marked passed with `passedOn = submittedOn`;
- on a pass that does not finish the drawing: the record's reference points to the **new reference file** `ref-s<sheet>-k<stepIndex>.bin`, written through a temporary name and a rename **before** the transaction; and `recordStepPass(state, submittedOn)` updates the gamification state;
- on the finishing pass: the reference becomes `null` (no reference file is written; the result's updated reference is discarded), the drawing is finished, and `awardDrawing(state, { drawingId, points, N, gamificationVersion, finishedOn })` adds the award (R-GM-9, R-GM-11). The finishing pass never also goes through `recordStepPass`.

After the commit: the pending page file is deleted (R-EV-62) and the superseded reference file, if any, is deleted. The result screen follows evaluation R-EV-43; the restart button appears when the result carries `action: 'restartDrawing'` (R-EV-41, R-CP-28).

**R-CP-26. App start sequence.**
1. **Open the store.** On failure: `STORE_UNAVAILABLE` with "Try again"; no file is touched.
   - **Database clean-up after an interrupted delete-all.** Right after the store opened, if the internal setting `dbCleanupPending` is present, the store runs the database clean-up of delete-all ([ADR-0006](../adr/0006-on-device-storage.md) §10, privacy R-PV-16) before step 2. A failure there is logged as a code only (privacy R-PV-12) and the start continues; the next start tries again.
2. **Load and validate** every record (R-CP-42) and the gamification state (`loadState`, R-GM-32; handling an `'invalid'` gamification state is defined in [ADR-0006](../adr/0006-on-device-storage.md) §7). Quarantined records count as present.
3. **Clean up** files (R-CP-49), only after steps 1–2 succeeded.
4. **Show the home screen.** Every write stays disabled until step 6 succeeds (R-CP-40): new drawing (including the face-flow draft), scan, restart, delete, paper change and "delete all data". A drawing with a pending attempt shows "Checking your last photo…".
   - **Gamification reset, only if step 2 found the state `'invalid'`.** Before step 5, one exclusive transaction through the write queue keeps a copy of the invalid state and resets the state to the initial one ([ADR-0006](../adr/0006-on-device-storage.md) §7). Step 6 then rebuilds the awards from the finished drawings still on the phone and restarts the streak at 0 (gamification R-GM-29 note).
5. **Recover pending attempts** (R-CP-27), in the background.
6. **`reconcileAwards(state, finishedDrawings)`** with `{ drawingId, points, N, gamificationVersion, finishedOn }` of every finished record (R-GM-12), in one transaction.

If the gamification reset, step 6 or a recovery transaction fails, for example with `STORAGE_FULL` or a database error, the app enters a **start-error state**: the home screen shows `capture.start.retry` with "Try again", which re-runs the gamification reset only if it has not committed, then steps 5–6. Writes stay disabled until the retry succeeds, and the user is never left with writes disabled and no message. Reading and viewing still work.

**R-CP-27. Recovery of a pending attempt.** Pending attempts are recovered one at a time, in `submittedAt` order (oldest first, ties by `attemptId`), so streak dates are applied in the order the user submitted them. For each: decode the page file (R-CP-24), run `evaluateStep`, then one exclusive transaction applies `recordResult` and:
- for a non-finishing pass, the streak update with **reconciliation semantics**, `recordStepPass(state, submittedOn, { reconciling: true })` (an earlier date is ignored, never re-anchored; gamification R-GM-29);
- for a finishing pass, **no** gamification call: step 6 of R-CP-26 awards it through `reconcileAwards` (`awardDrawing` is never called directly from recovery).

Any failure (file missing, header or CRC mismatch, decode error, `evaluateStep` throwing) applies `dropPending` instead: no attempt is recorded and the user sees `PENDING_LOST`. The page file is deleted in every case.

**R-CP-28. Restart offer.** "Start this drawing again on a new sheet" is offered on results with `action: 'restartDrawing'` (`OFF_PAGE`, `PREVIOUS_LINES_NOT_FOUND`, `LINES_HIDDEN`) and in every unfinished drawing's menu (R-EV-67). It asks for confirmation ("Your passed steps on this sheet will be cleared. Points and streak days you already have stay."), then applies `restart` (R-CP-34).

## 6. Failure messages

Every text is a translation key (P-09), ≤ 120 characters in English, draft wording, matching none of the R-CP-60 words.

### 6.1 Face photo

Construction rejection keys come from `construct` (R-IN-6); the construction spec gives one example text, so these drafts complete the set.

| Code | Key | Draft (English) |
|---|---|---|
| `NO_FACE` | `construction.reject.NO_FACE` | No face found in this photo. Try a photo where the face is clear and well lit. |
| `MULTIPLE_FACES` | `construction.reject.MULTIPLE_FACES` | This photo has more than one face. Pick a photo with one main face. |
| `FACE_UNCLEAR` | `construction.reject.FACE_UNCLEAR` | The face isn't clear enough. Try a sharper photo with even light. |
| `FACE_CUT_OFF` | `construction.reject.FACE_CUT_OFF` | Part of the face is outside the photo. Pick one that shows the whole face, chin included. |
| `FACE_TOO_SMALL` | `construction.reject.FACE_TOO_SMALL` | The face is too small in this photo. Try a closer photo. |
| `TURNED_TOO_FAR` | `construction.reject.TURNED_TOO_FAR` | This face is turned too far to the side. Try a photo where you can see both eyes clearly. |
| `TILTED_TOO_FAR` | `construction.reject.TILTED_TOO_FAR` | The head is tilted too far up or down. Try a photo closer to eye level. |
| `ROLLED_TOO_FAR` | `construction.reject.ROLLED_TOO_FAR` | The head leans too far to one side. Try a photo where the head is more upright. |
| `FIT_FAILED` | `construction.reject.FIT_FAILED` | Couldn't fit the head construction to this face. Try another photo. |
| `PHOTO_CANNOT_OPEN` | `capture.face.cannotOpen` | This file can't be opened as a photo. Try another one. |
| `FACE_CHECK_UNAVAILABLE` | `capture.face.checkUnavailable` | The face check couldn't run right now. Close the app and try again. |

### 6.2 Step photo, storage and start

| Code | Key | Draft (English) |
|---|---|---|
| `PAGE_TOO_SMALL` | `capture.page.tooSmall` | The scan came out too small to check. Hold the phone closer so the sheet fills the view. |
| `PAGE_SHAPE` (paper not locked) | `capture.page.shape` | The scan doesn't match {paper}. Check the paper size and scan the whole sheet. |
| `PAGE_SHAPE` (paper locked) | `capture.page.shapeLocked` | The scan doesn't match {paper}. Scan the whole sheet again, or start this drawing again on a new sheet. |
| `TOO_DARK` | `capture.page.tooDark` | The scan is too dark. Turn on a light or move somewhere brighter. |
| `GLARE` | `capture.page.glare` | There's glare on the paper. Move the light or tilt the sheet, then scan again. |
| `BLURRY` | `capture.page.blurry` | The scan is blurry. Hold the phone still, then scan again. |
| `SCANNER_FAILED` | `capture.scan.failed` | The page scanner couldn't start. Please try again in a moment. |
| `SCANNER_DOWNLOAD_NEEDED` | `capture.scan.downloadNeeded` | The page scanner is still being set up by Google Play services. Connect to the internet, then try again. |
| `SCANNER_UNSUPPORTED` | `capture.scan.unsupported` | This phone can't run the page scanner Loomisy needs, so drawings can't be checked here. |
| (step 1 confirm screen) | `capture.confirm.turnHint` | Turn the page until your drawing is upright. |
| `REDRAW_REJECTED` | `capture.redraw.rejected` | This face can't be drawn again with the current rules. Pick the photo again. |
| (start-error state) | `capture.start.retry` | Loomisy couldn't finish loading your progress. Try again. |
| `PENDING_LOST` | `capture.page.pendingLost` | Your last step photo wasn't checked. Please scan it again. |
| `STORAGE_FULL` | `capture.storage.full` | Your phone is out of storage space. Free some space, then try again. |
| `STORE_UNAVAILABLE` | `capture.storage.unavailable` | Loomisy couldn't open its saved drawings. Close the app and try again. |
| `CAMERA_UNAVAILABLE` | `capture.camera.unavailable` | The camera can't be opened right now. Close other camera apps and try again. |
| (record quarantined) | `capture.record.invalid` | This drawing can't be opened. You can delete it. |

## 7. The drawing record

**R-CP-29. Fields.** One record per drawing; files are referenced by path:

```
DrawingRecord {
  schemaVersion,                    // integer, starts at 1 (R-CP-43)
  drawingId,                        // R-CP-30
  appVersion,                       // app build version at creation
  state,                            // 'created' | 'inProgress' | 'finished' (§8)
  createdAt,                        // epoch ms
  face: { file, width, height, source: 'camera' | 'gallery' },     // working photo (R-CP-5)
  constructInput,                   // normalised landmarks, pose, image size, faces; adapter and model versions (R-CP-9)
  construction: { model, stages, lines },                          // stored once (R-CP-10)
  steps,                            // planSteps(stages, N), stored once
  rating: { version, score, tier, basePoints, reasons },           // R-CX-1
  N, multPct, points, gamificationVersion,                         // R-GM-7, locked (R-CP-31)
  paper: { id, shortMm, longMm },   // R-CP-13
  pageOrientation,                  // null | 'portrait' | 'landscape' (R-CP-18)
  sheet,                            // 1 + number of restarts
  progress: [ { stepIndex, passed, passedOn /* YYYY-MM-DD | null */ } ],   // current sheet
  reference,                        // file path; non-null iff state = 'inProgress' (R-CP-32)
  pending,                          // null | { attemptId, stepIndex, orientation, submittedAt, submittedOn, pageFile }
  attempts: [ { attemptId, sheet, stepIndex, orientation, submittedAt, submittedOn, appVersion,
                status, reason?, score?, displayScore?, passed?, version } ],   // all sheets (R-EV-61)
  restarts: [ { at, on, sheetBefore, stepsPassedBefore } ],
  finishedOn,                       // YYYY-MM-DD | null: submittedOn of the final pass (R-GM-9)
  finishedAt                        // epoch ms | null
}
```

Derived, not stored: the current step (the first step not passed); **retry counts per step** = the number of `scored`, not-passed attempts for that step over all sheets (P-03; rejected attempts are not retries, EQ-12); "finished" = `state === 'finished'`.

**R-CP-30. IDs.** `drawingId` and `attemptId` are random UUID v4 values from a cryptographic source, made by the ID adapter (R-GM-3). A new drawing always gets a new ID, including one for a face drawn again (PQ-7), so IDs are never reused, even after deletion.

**R-CP-31. Locked fields.** After creation no transition changes `drawingId`, `appVersion`, `createdAt`, `face`, `constructInput`, `construction`, `steps`, `rating`, `N`, `multPct`, `points` or `gamificationVersion` (R-GM-7, R-GM-8, R-CX-1). There is no "change N" action.

## 8. States and transitions

**R-CP-32. States and invariants.**

| State | Meaning | `reference` | `paper`, `pageOrientation` |
|---|---|---|---|
| `created` | No step passed on the current sheet | `null` | paper changeable; orientation `null` |
| `inProgress` | At least one step passed on the current sheet, not all | non-null | locked |
| `finished` | Every step passed on one sheet. Terminal (only deletion follows) | `null` | locked |

```
            recordResult(pass, not last)           recordResult(pass, last step)
create ─► created ───────────────────► inProgress ───────────────────────────► finished
            ▲                               │
            │           restart             │
            └───────────────────────────────┘   (restart from created is also allowed)
delete: from any state (R-CP-35). created ─► finished cannot happen: N ≥ 3.
```

**R-CP-33. Transitions (pure).** `applyDrawingEvent(record, event)` returns a new record or throws on an event that is not allowed (a programming error; the UI never offers it). Dates, IDs and paths come in the event.

| Event | Allowed when | Effect |
|---|---|---|
| `setPaper(paper)` | `created`, no pending | `paper` replaced |
| `submit({ attemptId, stepIndex, orientation, submittedAt, submittedOn, pageFile })` | `created` or `inProgress`; no pending; `stepIndex` = the current step; in `inProgress`, `orientation` = `pageOrientation` | `pending` set |
| `recordResult({ attemptId, result, referenceFile? })` | `pending.attemptId` = `attemptId` | Attempt appended with `sheet` and the pending fields; `pending` cleared. If `scored` and `passed`: the step's `passed` = true, `passedOn` = `pending.submittedOn`; from `created`, `pageOrientation` = the attempt's orientation; if steps remain, state `inProgress` and `reference` = `referenceFile` (required); if it was the last step, state `finished`, `reference` = `null`, `finishedOn` = `pending.submittedOn`, `finishedAt` = `pending.submittedAt`. Otherwise only the attempt is added. |
| `dropPending()` | a pending attempt exists | `pending` cleared; no attempt added |
| `restart({ at, on })` | `created` or `inProgress`; no pending | R-CP-34 |

Every event keeps the locked fields (R-CP-31) and the invariants of R-CP-32. A step's `passedOn` never changes once set, except by `restart`.

**R-CP-34. Restart (EQ-8, R-EV-67).** `restart` keeps `drawingId`, the face data, construction, steps, rating, `N`, `multPct`, `points`, `gamificationVersion`, `paper` (as the pre-selected choice) and every attempt. It appends `{ at, on, sheetBefore, stepsPassedBefore }` to `restarts`, increments `sheet`, sets every step to `passed = false`, `passedOn = null`, sets `reference = null` and `pageOrientation = null`, and the state to `created`. The old reference file is deleted after the transaction. Restart is not offered for a finished drawing: its award is final (R-GM-10); drawing the same face again is a new drawing (R-GM-16, PQ-7). Effects on gamification: none on the state; points are awarded when every step passes on the new sheet (gamification R-GM-8, R-GM-9, R-GM-28).

**R-CP-35. Delete.** Deleting a drawing (from its menu, with confirmation), inside the write queue:
1. one transaction removes the record, including any pending attempt;
2. the drawing's folder and any pending page file are deleted;
3. anything left (after a crash) is removed at the next start (R-CP-49).

A check still running for it finishes into a no-op (R-CP-41). The gamification award, if any, stays (R-GM-15); deleting an unfinished drawing has no gamification effect.

## 9. Storage

### 9.1 The store (requirements on the storage ADR)

**R-CP-36. One database.** Drawing records, their attempts and the gamification state live in **one SQLite database** in app-private storage (for example `expo-sqlite`). Every write that touches more than one row or both records and the gamification state is one **exclusive transaction** (`withExclusiveTransactionAsync` in `expo-sqlite`; its plain `withTransactionAsync` can interleave other queries). This is what makes R-CP-25 and R-GM-10 one atomic write (the user's decision B1, 2026-12-01; gamification R-GM-10). The storage ADR confirms the library, schema and migrations, and settles ADR-0002's MMKV proposal for this data.

*Rejected alternatives:* key-value stores (AsyncStorage: about 6 MB total and about 2 MB per value on Android by default; MMKV: no transaction across keys), which would need a per-pass "streak applied" flag and a repair pass at start; and JSON files with write-then-rename, which are atomic per file only.

Images and references are **files** in every case, never database blobs. The reference is a compact binary file (for example 16-bit grid indices, about 4 bytes per point).

*Size estimates (this spec's own, to confirm in the item):* working photo 0.6–1.5 MB (JPEG); construct input about 2 kB; construction and steps 50–150 kB; reference 20–80 kB; an attempt about 150 bytes; a pending page about 7.2 MB (raw RGBA, A4 at 1131 × 1600), transient.

### 9.2 Rules

**R-CP-37. Where things live.**

| Data | Location | Lifetime |
|---|---|---|
| Face camera photo (`expo-camera`), picker copy (`expo-image-picker`), resize outputs (image manipulator), scanner JPEG | The libraries' own cache sub-folders (folder names to verify in the item, for example `Camera/`, `ImagePicker/`, `ImageManipulator/`; the scanner's result location to verify) | R-CP-45 |
| Draft working photo | Cache directory | Until N is confirmed (moved) or the draft is dropped |
| Pending page | `pending/` in the app-private files directory | Until its result is recorded (R-CP-48) |
| Working photo, reference file | `drawings/<drawingId>/` in the app-private files directory | R-CP-46, R-CP-47 |
| Records, attempts, gamification state, settings (paper default, "guidance seen") | The SQLite database (R-CP-36) | Until deleted |

**R-CP-38. Adapters.** All reads and writes go through a `DrawingStore` adapter (database) and a `FileStore` adapter (files). Domain and state-machine functions never touch storage.

**R-CP-39. Atomic writes and file order.** Creating a record, `submit`, `recordResult` (with its gamification update), `dropPending`, `restart`, `setPaper`, deleting a record and `reconcileAwards` are each one transaction. A file the record points to is complete (temporary name, then rename) **before** the transaction that references it; a file the record stops referencing is deleted only **after** that transaction. A crash therefore leaves at most an orphan file, never a record pointing at a missing or half-written file; orphans are removed at the next start.

**R-CP-40. One write queue.** All writes to records, the gamification state and their files go through **one app-wide serial queue**, so a check finishing while the user deletes or restarts a drawing cannot interleave. User actions that write are disabled until the start sequence (R-CP-26) has finished.

**R-CP-41. Stale writes are no-ops.** When a queued write targets a record that no longer exists, or a `recordResult` whose `attemptId` no longer matches the pending attempt, the store does nothing (and logs it in development builds). The pure `applyDrawingEvent` still throws on such events; the store checks first. A result for a deleted drawing never reaches the gamification state.

**R-CP-42. Loading (pure).** `loadRecord(raw)` returns a valid record or `'invalid'`. Valid means: known `schemaVersion` (older ones migrated, R-CP-43); `drawingId` a non-empty string; `N` in 3–10, `steps.length` = N, `progress` has N entries; the state matches `progress` (`created` iff none passed, `finished` iff all passed); the invariants of R-CP-32 (in particular `reference` non-null iff `inProgress`); every `passedOn` and `finishedOn` a valid date and `finishedOn` = the last step's `passedOn`; at most one pending, whose `stepIndex` is the current step. An `'invalid'` record is **quarantined**: kept untouched, with its folder, and shown with `capture.record.invalid` and a delete option. It is never silently dropped.

**R-CP-43. Versions.** The record has `schemaVersion` and `appVersion`. A stored reference keeps its own schema and `EVALUATION_VERSION` (R-EV-18); older references with a known schema are accepted and re-stored at the next pass (R-EV-49). Each attempt keeps the `version` it was checked with and the app version. Recorded passes are never re-evaluated.

**R-CP-44. Storage full.** A write failing for lack of space is reported as `STORAGE_FULL`. The transaction rolls back, partial files are removed, and the record stays in its previous state.

## 10. Retention and deletion

**R-CP-45. Transient files.** Face-flow camera photos, picker copies and resize outputs are deleted once the working photo is written, or when the draft is dropped. The scanner JPEG is kept through the confirm screen and deleted on submit, "Scan again", leaving the screen, or at the next start (R-EV-64). Nothing from capture is written to the gallery or shared storage.

**R-CP-46. Face data (PQ-1, decided).** The working photo, construct input, construction, steps and rating are kept **until the user deletes the drawing**, finished or not; the user draws from the photo on screen while drawing, and keeps it for history and for drawing the same face again. Unfinished drawings never expire (PQ-2, decided; consistent with R-GM-14, GQ-11). *ADR-0003 says photos are kept "only as long as a drawing needs them"; that wording must be amended to match (§18).*

**R-CP-47. Reference.** The reference is face-derived data (R-EV-68). It exists only while the drawing is `inProgress`: it is never written for the finishing pass, it is deleted on restart and with the drawing, and each pass replaces it with a new file (R-CP-25).

**R-CP-48. Pending pages.** Deleted right after their result is recorded, on `dropPending`, and with the drawing. None can exist at a restart.

**R-CP-49. Clean-up at start (pure plan).** Only after the store opened and every record was loaded or quarantined (R-CP-26), `cleanupPlan(files, records)` lists what to delete: every file in capture's and the libraries' cache sub-folders; every file in `pending/` not referenced by a pending attempt; every folder in `drawings/` with no record (loaded or quarantined); every file in a drawing folder not referenced by its record. A quarantined record's folder is never deleted. If the store did not open, nothing is deleted.

**R-CP-50. Delete one drawing.** R-CP-35. Afterwards no file under its folder or in `pending/` remains for it, and no record with its ID loads.

**R-CP-51. Delete all data (capture's part).** When `privacy.md`'s "delete all data" runs, capture deletes every record, every drawing folder, `pending/`, its cache sub-folders and its settings. The gamification reset belongs to `privacy.md` and `gamification.md`.

**R-CP-52. Uninstall.** On Android, uninstalling removes the app's private storage (files, database, cache). The manifest does not set `hasFragileUserData`, so Android does not offer to keep the data on uninstall.

**R-CP-53. OS backups off.** ADR-0003 says there is no cloud backup in v1. The whole app sets `android:allowBackup="false"` (Expo `android.allowBackup: false`; the Android default is `true`, and Auto Backup would otherwise upload the files and database directories to the user's Google Drive). On Android 12+ some manufacturers still allow **device-to-device** transfer when `allowBackup` is false; excluding it needs `dataExtractionRules` added through a config plugin, to verify in the item. `privacy.md` states this to users and may revisit it only through an ADR.

**R-CP-54. Honest deletion wording.** Texts say "deleted from this app" or "removed from this phone", never "permanently erased" or "unrecoverable": flash storage makes stronger claims untrue.

## 11. Permissions

**R-CP-55. Android permissions.** The merged manifest of a production build has `CAMERA` (in-app face photos), plus whatever the scanner's native module and the base app need, as confirmed in the scanner ADR, and none of: `READ_MEDIA_IMAGES`, `READ_MEDIA_VIDEO`, `READ_MEDIA_VISUAL_USER_SELECTED`, `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`, `RECORD_AUDIO`. `expo-camera` has `recordAudioAndroid: false`. The scanner needs no camera permission from the app (it uses Play services' own). Each added permission needs a security review (01-context §1.4 item 7).

**R-CP-56. When asked.** The camera permission is requested the first time the user chooses the camera for a face photo, never at app start, after a short in-app explanation (`capture.permission.cameraWhy`). Gallery picking and scanning never ask for an app permission.

**R-CP-57. Denied.** If the camera is denied, the face flow offers the photo picker and an "Open Settings" button. Step photos are not affected. The explanation reappears only when the user taps the camera again.

**R-CP-58. Texts.**

| Key | Draft (English) |
|---|---|
| `capture.permission.cameraWhy` | Loomisy uses the camera to take a photo of the face you'll draw. Photos stay on this phone. |
| `capture.permission.cameraDenied` | Camera access is off. You can pick a photo instead, or allow the camera in Settings. |
| `capture.permission.openSettings` | Open Settings |
| iOS `NSCameraUsageDescription` | Loomisy uses the camera to photograph a face to draw from. Photos stay on this phone. |

An iOS photo-library text only if the chosen picker needs one, and the iOS scanning route's texts, are part of the scanner ADR.

## 12. Wording and public-safe content

**R-CP-59. Honest wording (C-08).** The "how it works" text (`capture.howItWorks`) names **two on-device machine-learning models**: one finds points on the face, and Google's document scanner finds and straightens the sheet. It says the sketch, the complexity rating and the step check use fixed rules. Draft: "Two on-device machine-learning models help: one finds points on the face, and Google's scanner finds and straightens your sheet. The sketch and the step check use fixed rules." No text calls any part "AI", "smart" or "intelligent". "Photos stay on this phone" stays exact only with R-CP-2 and R-CP-53; `privacy.md` owns the final privacy wording, including the scanner's metrics.

**R-CP-60. Texts.** Every capture text is a translation key, ≤ 120 characters in English, with no match for `/\b(ai|smart|intelligen\w*|accura\w*|perfect\w*|permanent\w*|unrecoverable)\b/i`. Exception: `capture.howItWorks` may be up to 180 characters (user, 2026-12-02); every other capture text stays ≤ 120.

**R-CP-61. Public-safe fixtures (C-09, C-10).** Capture tests use generated faces (P-11) and synthetic or user-made photos of paper only (no hands, faces or personal items), EXIF stripped, source and licence recorded per file. No other scanner app's screens, names or texts are copied.

## 13. Determinism and testability

**R-CP-62. Adapters.** Every device or OS dependency is a small adapter with a fake for tests: `CameraAdapter`, `PhotoPickerAdapter`, `DocumentScannerAdapter` (availability, scan, cancel, errors), `ImageAdapter` (decode, orient, rotate, resize, encode, read pixels), `FaceLandmarkAdapter` (ADR-0003), `DrawingStore`, `FileStore`, `ClockAdapter` (epoch ms and UTC offset, as gamification R-GM-24), `IdAdapter`, `RegionAdapter`.

**R-CP-63. Pure functions** (TypeScript; no I/O, clock or randomness): `pageSizeFor(paper, orientation)`, `orientationFor(scanWidth, scanHeight, storedOrientation)` (returns the turn), `outputChecks(stats, paper)` given measured statistics (the measuring is image code), `defaultPaperFor(region, LETTER_REGIONS)`, `applyDrawingEvent`, `loadRecord`, `retryCounts(record)`, `finishedForReconcile(records)`, `cleanupPlan(files, records)`, and the pending-page header encode and check.

**R-CP-64. Test images in end-to-end runs.** CI end-to-end tests on the emulator (C-12; evaluation §16: one flow with an injected test page that checks a result is shown) need fixed inputs. A **separate debug build profile** includes fixture adapters for the camera, picker and scanner; the test pushes generated faces and synthetic pages with `adb` into a debug-only app folder that the fixture adapters read. Fixture images are not bundled. The production profile includes neither the fixture adapters nor any fixture image.

**R-CP-65. Where determinism starts.** The scanner, JPEG decoding, turning and resampling are device code and need not be bit-exact across phones. Determinism starts at the stored pending page: the same page file and record give the same result (R-EV-48).

## 14. Requirements on other specs

| To | Requirement |
|---|---|
| `privacy.md` | Disclose ML Kit's usage metrics to Google (never images), as ML Kit's terms require, on the privacy screen and in the store data-safety form; state that backups are off (R-CP-53) and what device-to-device transfer does; state that the system picker may fetch a user's own cloud photo (R-CP-2); a short note that the user should have permission to use a photo of someone else; the final wording of "Photos stay on this phone"; consider removing the `INTERNET` permission from production builds as a hard guarantee of C-07, after checking what the app and its libraries need; list the stored construct input (face landmarks and pose) as face-derived data kept with each drawing until it is deleted (R-CP-9, R-CP-46). |
| `product.md` | Screens: face source choice, rejection with "Choose another photo", rating and N choice; guidance (once) and paper size; the scanner; confirm with "Check this step", "Turn", "Scan again"; the drawing menu with "Start again on a new sheet" and "Delete"; the list of drawings; the quarantined-drawing state; "Checking your last photo…"; `SCANNER_UNSUPPORTED` before a new drawing. |
| `design-system.md` | The confirm screen and its Turn control; the face photo with the sketch overlay at one uniform scale (R-EV-66). |
| `gamification.md` | Restart, one transaction and the reconciling streak option: applied 2026-12-01 (§20). |

## 15. Traceability of upstream requirements

| Upstream | Satisfied by |
|---|---|
| R-EV-53 (page, paper inputs) | R-CP-24 |
| R-EV-55 (rectified page, snapped to paper size, 1600 px, size fixed at step 1, corner order, RGBA) | R-CP-13, R-CP-18…R-CP-20. **Accepted exception (user, 2026-12-01):** the scanner removes the perspective from the sheet's edges and hides its corners; capture only turns the page and re-scales it to the chosen paper size (R-CP-16, R-CP-19, R-CP-20), which gives evaluation the same TL, TR, BR, BL layout up to a 0°/180° turn. Noted in evaluation R-EV-55 |
| R-EV-56 (upright, not mirrored) | R-CP-18, R-CP-19, R-CP-21; the scanner uses the back camera and does not mirror (to verify, AC-CP-23) |
| R-EV-57 (same sheet edges) | The scanner's edge detection (R-CP-16) and R-CP-17 check 2 |
| R-EV-58, R-EV-36 (page not found, several pages, cut off, blur, exposure) | Scanner-owned (R-CP-16) and R-CP-17 |
| R-EV-59, EQ-9 (camera only) | R-CP-14 (gallery import off) |
| R-EV-60 (store and replace the reference) | R-CP-25, R-CP-32, R-CP-47 |
| R-EV-61, EQ-12 (each attempt with submit date; retries from scored only) | R-CP-25, R-CP-29 |
| R-EV-62 (pending page until the result is recorded) | R-CP-23, R-CP-25, R-CP-27, R-CP-48 |
| R-EV-63 (guidance) | R-CP-12 |
| R-EV-64 (raw deleted; never to the gallery) | R-CP-23, R-CP-45. **Accepted exception (user, 2026-12-01):** the scanner's raw camera photo stays in Google Play services, outside the app's control; capture deletes every file it receives (R-CP-16). Noted in evaluation R-EV-64 |
| R-EV-65 (no network) | R-CP-2, with the ADR-recorded scanner metrics exception |
| R-EV-41, R-EV-67, EQ-8 (restart) | R-CP-28, R-CP-34; adopted in gamification R-GM-8, R-GM-9, R-GM-14, R-GM-28, GQ-13 |
| R-EV-68 (reference is face-derived) | R-CP-47, R-CP-50, R-CP-53 |
| R-EV-49 (older references) | R-CP-43 |
| R-EV-17, R-EV-38 (0°/180° seeds; upright page protects early steps) | R-CP-19 |
| Evaluation §16 (CI flow with an injected page) | R-CP-64, AC-CP-45 |
| EQ-16 (paper size picked once, region default, per drawing) | R-CP-13, R-CP-20; paper-size ADR |
| Gamification §11: `drawingId` (R-GM-3) | R-CP-30 |
| §11: rating fields | R-CP-29 |
| §11: `N`, `multPct`, `points`, `gamificationVersion` at start (R-GM-7) | R-CP-8, R-CP-29, R-CP-31 |
| §11: per-step passed flag and pass date (R-GM-26, R-GM-28) | R-CP-29 `progress`, R-CP-33 |
| §11: pending attempt submit date (R-GM-26) | R-CP-23 |
| §11: retry counts per step (P-03) | R-CP-29 (derived) |
| §11: finished flag and `finishedOn` (R-GM-9) | R-CP-29, R-CP-33 |
| §11: `reconcileAwards` at start (R-GM-12) | R-CP-26 step 6 |
| §11: N fixed after start (R-GM-8) | R-CP-31 |
| §11, GQ-11: are unfinished drawings kept | R-CP-46 (PQ-2) |
| R-GM-10 (atomic award) | R-CP-25, R-CP-36, R-CP-39 |
| R-GM-11 (finishing pass only through `awardDrawing`) | R-CP-25, R-CP-27 |
| R-GM-15 (awards stay after deletion) | R-CP-35, AC-CP-34 |
| R-GM-32 (invalid gamification state) | R-CP-26 step 2; storage ADR |
| R-CX-1, CQ-10 (rating once, stored) | R-CP-7, R-CP-10, R-CP-29; AC-CP-12 covers AC-CX-13 |
| R-CX-1 note (construction stored once) | R-CP-9, R-CP-10 |
| R-IN-1 (image size, landmarks) | R-CP-6, R-CP-9 |
| R-IN-3, OQ-11 (upright, non-mirrored input) | R-CP-5 (gallery limit stated) |
| R-IN-4, R-IN-6 (rejections shown) | R-CP-7, §6.1 |
| R-OUT-10 (construction stays on the phone) | R-CP-2, R-CP-9 |
| ADR-0003 (no cloud backup in v1) | R-CP-53 |
| C-07 | R-CP-2, R-CP-4, R-CP-45, R-CP-53; scanner ADR |
| C-08 | R-CP-54, R-CP-59, R-CP-60 |
| C-09, C-10 | R-CP-61 |
| C-12 | R-CP-64 |
| P-07, P-08, P-09, P-10 | R-CP-2; Android rules (R-CP-4, R-CP-55) with the iOS route in the scanner ADR; translation keys (§6, R-CP-58); plain permission texts |

## 16. Acceptance criteria

"Synthetic page" = a test image rendered in code as the scanner would return it: a light page of a given aspect and size, optionally with a drawing, a gradient, glare blobs, blur, a wrong aspect or a turn. "Manual" = checked by hand on a phone or emulator and recorded in the item's `verify.md`.

| ID | Given | When | Then |
|---|---|---|---|
| AC-CP-1 | The merged Android manifest of a production build | static check | Has `CAMERA`; none of `READ_MEDIA_IMAGES`, `READ_MEDIA_VIDEO`, `READ_MEDIA_VISUAL_USER_SELECTED`, `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`, `RECORD_AUDIO` |
| AC-CP-2 | Manual: emulators at API 29 and API 33+, camera permission never asked | the user picks a face from the gallery | No permission dialog; the picker opens with images only and the photo is accepted |
| AC-CP-3 | A JPEG with EXIF orientation 6 and GPS tags | normalised | The working photo is upright (fixture with a known up direction), long side ≤ `FACE_LONG_PX`, and its bytes have no EXIF/APP1 or XMP segment |
| AC-CP-4 | A 1000 × 800 image | normalised | Size unchanged (no upscaling) |
| AC-CP-5 | Manual: an asymmetric generated-face fixture shown to the front camera | taken in the app | The working photo shows the marker on the scene's side (not mirrored) |
| AC-CP-6 | Fake landmark output for each R-IN-4 rejection | the face flow runs | The matching §6.1 message; no record; no file in `drawings/`; cache temporary files deleted |
| AC-CP-7 | An accepted photo; the user backs out at the N choice | then the next app start | No record; no file left in caches or `drawings/` |
| AC-CP-8 | An accepted photo, N = 6 confirmed | record created | One `created` record with `N` 6, `multPct` 140, stored `points`, rating, construct input, construction, 6 steps and `appVersion`; the working photo is in its folder; with a fake crash after the move and before the transaction, the next start leaves no record and no folder |
| AC-CP-9 | Property test: random event sequences on a record | `applyDrawingEvent` | Locked fields (R-CP-31) deep-equal the created record's after every event; R-CP-32 invariants hold after every event; events not allowed throw |
| AC-CP-10 | A `created` record; `setPaper` | then a pass at step 1, then `setPaper` | The first is allowed; the second throws |
| AC-CP-11 | `submit` then `recordResult` with a pass at step 1 of 3 submitted on 2026-12-01, orientation portrait | — | Step 1 `passedOn` 2026-12-01; state `inProgress`; `pageOrientation` portrait; `reference` non-null; `pending` null; one attempt with `sheet` 1 |
| AC-CP-12 | A drawing created under `COMPLEXITY_VERSION` 1 and a fixture construction; the rating and construction code then changed | the drawing is continued and finished | Stored rating, construction and steps unchanged; evaluation used the stored construction; the award used the stored `points` (covers AC-CX-13) |
| AC-CP-13 | N = 3; passes submitted on 2026-12-01, 12-02, 12-03 (the last result arrives 12-04 00:00:05) | — | `finished`, `finishedOn` 2026-12-03, `reference` null, no reference file written for step 3; in the same transaction `awardDrawing` received `{ drawingId, points, N, gamificationVersion, finishedOn: 2026-12-03 }`; `recordStepPass` was not called for step 3 |
| AC-CP-14 | Attempts at step 2: rejected, scored-fail, scored-fail, scored-pass; a restart; then at step 2 one scored-fail | `retryCounts` | Step 2 count 3 |
| AC-CP-15 | An `inProgress` record at step 3 of 6, sheet 1, paper A4 | `restart` | State `created`, `sheet` 2, all steps not passed with `passedOn` null, `reference` null, `pageOrientation` null, `paper` A4 pre-selected and changeable, attempts kept, locked fields unchanged; the old reference file deleted after the transaction; gamification state unchanged |
| AC-CP-16 | A `finished` record; a record with a pending attempt | `restart` | Throws in both cases; the UI offers no restart for them |
| AC-CP-17 | Fakes for both the database and the file store that stop the app at each crash point: each file write (pending page, reference temp, rename), each transaction (create, submit, recordResult with gamification, restart, delete, reconcile), each file delete | the next app start | Each record loads in its before or after state; the gamification state matches it (an award exists iff the record is `finished`; a streak update exists iff the pass was recorded); no record points at a missing file; orphan files are gone; a pending page lost mid-write leads to `PENDING_LOST` |
| AC-CP-18 | Pending attempts whose fake evaluation returns (a) a non-finishing pass dated 2026-11-28 while `lastActiveDate` is 2026-12-01; (b) the finishing pass; (c) two drawings with non-finishing passes submitted at 2026-12-02 20:00 and 2026-12-03 09:00, starting from streak (1, 1, 2026-12-01), stored in reverse order | app start | (a) Recorded with `submittedOn` 2026-11-28; the streak is unchanged (`reconciling` option, not re-anchored). (b) Recorded; `awardDrawing` not called by recovery; `reconcileAwards` then awards it once. (c) Recovered oldest first; streak (3, 3, 2026-12-03) |
| AC-CP-19 | A pending attempt whose page file is (a) missing, (b) failing the CRC, (c) making `evaluateStep` throw | app start | In each case `dropPending`, no attempt recorded, `PENDING_LOST` shown, no file left in `pending/` |
| AC-CP-20 | `loadRecord` on: a valid `created`, `inProgress` and `finished` record (the finished one with `reference` null); unknown `schemaVersion`; `finished` with a step not passed; `finished` with a reference; `inProgress` without a reference; `finishedOn` ≠ the last `passedOn`; N 11 | — | The three valid ones are returned; `'invalid'` for each of the rest; an invalid record is quarantined and shown with a delete option |
| AC-CP-21 | (a) The store fails to open; (b) a quarantined record with a folder and files; (c) an orphan folder with no record | app start | (a) `STORE_UNAVAILABLE`, no file deleted; (b) its folder and files untouched; (c) the orphan folder deleted |
| AC-CP-22 | Records "a" finished with an award and "b" finished without one | app start | `reconcileAwards` receives both with `drawingId`, `points`, `N`, `gamificationVersion`, `finishedOn`; only "b" is awarded |
| AC-CP-23 | The fake scanner adapter; and manual on a phone | a scan starts | The adapter receives basic mode, no filters, gallery import off, page limit 1, JPEG only. Manual: no gallery-import control in the scanner; the page is not mirrored |
| AC-CP-24 | Paper and orientation: A4 portrait, A4 landscape, Letter landscape, 9 × 12 in portrait, 5.5 × 8.5 in landscape | `pageSizeFor` | 1131 × 1600, 1600 × 1131, 1600 × 1236, 1200 × 1600, 1600 × 1035 |
| AC-CP-25 | A synthetic A4 page with a drawn circle, returned with its aspect off by 8 % | resample | Output exactly 1131 × 1600; the circle's width / height ratio within 1 % of 1 |
| AC-CP-26 | A synthetic page 3 × the output size with lines 1.5 px wide at darkness 0.5 | resample | Along each line, every output row or column crossing it has darkness ≥ 0.1 (no gaps) |
| AC-CP-27 | Synthetic pages for each R-CP-17 check (small page; aspect off by 25 %; near-square page; dark page; glare blobs over 10 %; one small bright speck only; Gaussian blur; horizontal motion blur; a sharp blank page) and a clean one | `outputChecks` | `PAGE_TOO_SMALL`; `PAGE_SHAPE`; `PAGE_SHAPE`; `TOO_DARK`; `GLARE`; passes; `BLURRY`; `BLURRY`; passes (blur skipped); the clean one passes; in table order when several fail |
| AC-CP-28 | Step 1, phone held flat: the fake scanner returns the portrait page turned 90° clockwise (landscape) | the user taps "Turn" three times (270° clockwise, back to upright), then submits | The submitted page is portrait 1131 × 1600 and upright; the attempt stores `portrait`; after a pass `pageOrientation` is portrait |
| AC-CP-29 | Step k ≥ 2 of a portrait drawing; the sheet lies turned 60°, and the fake scanner returns a landscape page | `orientationFor` and resample | The page is turned 90° clockwise to 1131 × 1600; evaluation receives a page within 0° or 180° of upright; "Turn" offers 180° only |
| AC-CP-30 | A capture rejection at step 2 | — | No attempt recorded; retry counts unchanged; the scanner JPEG deleted |
| AC-CP-31 | Manual on a phone: a step scanned and checked; and a scan followed by "Scan again", and one followed by Back | after each | The gallery has no new image; no scanner JPEG remains in the app's storage; no pending page remains after the result |
| AC-CP-32 | The app's source tree | static check | No media-library module; no `fetch`, `XMLHttpRequest` or WebSocket use in capture modules |
| AC-CP-33 | Manual: a phone with the scanner modules already installed, network off for the whole session | face photo, drawing creation, a step check | All work |
| AC-CP-34 | A finished drawing with an award, and an unfinished one, each with photo, construct input and files | delete each | No file remains in its folder or in `pending/`; the record does not load; the award of the finished one stays; the gamification state is otherwise unchanged |
| AC-CP-35 | A check running for a drawing (fake slow evaluation) | the user deletes the drawing, then the check ends | No error; no record reappears; no award or streak change; no file left |
| AC-CP-36 | Fake region adapter: US, CA, DE, BR; then the user picks A5 for one drawing | `defaultPaperFor`; the next new drawing | Letter for regions in `LETTER_REGIONS`, A4 otherwise; then A5 is the default |
| AC-CP-37 | Step k ≥ 2 of a drawing stored with Letter while the default is now A4 | a page is resampled | Letter size (1236 × 1600 or 1600 × 1236) |
| AC-CP-38 | Manual: camera permission denied | the face flow | The picker and "Open Settings" are offered; scanning a step still works |
| AC-CP-39 | The English translation file | scanned | Every key of §6, R-CP-58 and R-CP-59 exists, ≤ 120 characters (except `capture.howItWorks`: ≤ 180, R-CP-60), none matches the R-CP-60 pattern; `capture.howItWorks` mentions "machine-learning" and "fixed rules" |
| AC-CP-40 | A production build (JS bundle and APK) | static check | No fixture adapter code, no fixture flag on, no fixture image |
| AC-CP-41 | Every pure function of R-CP-63 | static check and two runs on the same input | No `Date`, `Math.random` or I/O imports; identical output |
| AC-CP-42 | A drawing finished | after the transaction | No reference file exists for it; the working photo and construct input are kept |
| AC-CP-43 | A fake file store that fails with "no space" at the pending-page write, and a fake database that fails at the submit transaction | submit | `STORAGE_FULL`; no attempt and no pending; no partial file left |
| AC-CP-44 | A fresh install | the first and the second drawing's step 1 | The guidance screen shows before the first scan only; "Tips" opens it any time |
| AC-CP-45 | CI, debug build profile, a generated face and a synthetic page pushed with `adb` | the end-to-end flow creates a drawing and checks step 1 | A result screen is shown (the score is not asserted, evaluation §16) |
| AC-CP-46 | The merged manifest of a production build | static check | `android:allowBackup="false"`; no `hasFragileUserData="true"` |
| AC-CP-47 | Fake landmark adapter that fails to load | the face flow | `FACE_CHECK_UNAVAILABLE`; no record; draft files deleted |
| AC-CP-48 | Synthetic sketch-pad pages (9 × 12 in, 5.5 × 8.5 in) with a spiral-binding edge of punched holes | `outputChecks` and resample | Passes; output size per AC-CP-24 |
| AC-CP-49 | The start sequence with a slow fake recovery | during it | The home screen shows; writing actions are disabled until `reconcileAwards` has run; a "Check this step" and a delete queued together run one after the other |
| AC-CP-50 | The fake scanner adapter reports "unsupported" | the user starts a new drawing | `SCANNER_UNSUPPORTED` before the face photo; no draft or record created |
| AC-CP-51 | The fake scanner adapter reports "not yet downloaded", then "available" after the download | the user starts a new drawing, then retries | First `SCANNER_DOWNLOAD_NEEDED` and a download request to the adapter, no draft created; on retry the flow starts |
| AC-CP-52 | A finished drawing whose stored construct input the current `construct` rejects (fixture with the yaw limit lowered in a test build) | "Draw this face again" | `REDRAW_REJECTED`; no new record; the landmark adapter is not called. With an accepted input: a new record with a new `drawingId`, construction and rating computed from the stored input, landmark adapter not called |
| AC-CP-53 | A fake database that fails the `reconcileAwards` transaction once, then succeeds | app start, then "Try again" | The start-error state with `capture.start.retry`; writes disabled; after the retry succeeds, writes are enabled |
| AC-CP-54 | A database with the setting `dbCleanupPending`; (a) a fake clean-up that succeeds; (b) one that fails | app start | (a) The clean-up runs before any record is loaded, then `dbCleanupPending` is gone. (b) A code is logged, the start continues to the home screen, `dbCleanupPending` stays and the next start runs the clean-up again |
| AC-CP-55 | A stored gamification state that `loadState` rejects; (a) a fake database that fails the reset transaction once; (b) one that commits the reset, then fails the `reconcileAwards` transaction once | app start, then "Try again" | The start-error state both times. (a) The retry runs the reset, then steps 5–6. (b) The retry does not run the reset again (one row in `gamification_invalid`), only steps 5–6 |

## 17. Constants (provisional)

Set by the real-paper spike (evaluation §19 item 2, extended to capture, §18 item 5) and recorded in an ADR. Luma is 0–255; pixel values refer to the page scaled to 1600 px on the long side unless stated.

| Constant | Value | Constant | Value |
|---|---|---|---|
| `FACE_LONG_PX` | 2048 px | `FACE_JPEG_Q` | 0.9 |
| `PAGE_MIN_SRC_PX` | 900 px (scanner page short side, its own pixels) | `ASPECT_TOL` | 0.15 |
| `PAGE_DARK` | 70 | `CLIP_LUMA` | 250 (= evaluation `CLIP_LEVEL`) |
| `GLARE_BLOB_MIN` / `GLARE_MAX` | 0.002 / 0.05 of the page | `EDGE_BLUR_MAX` / `EDGE_MIN_COUNT` | 6 px / 2 000 px |
| `LETTER_REGIONS` | From CLDR, in the paper-size ADR | | |

## 18. Before implementation: ADRs and spikes

1. **ADR: ML Kit document scanner.** Records the C-07 exception (an SDK that sends usage metrics to Google; what is sent; that no image, page, face or result data leaves the phone; the disclosure ML Kit's terms require, with `privacy.md`); the C-08 wording (R-CP-59); the configuration (R-CP-14); the Google Play services dependency, the three-way probe (available, not yet downloaded, unsupported; for example through Play services' module install client, to verify) and unsupported phones (R-CP-15, PQ-9); whether manual cropping in basic mode can be turned off (R-CP-16); the two **accepted exceptions** of 2026-12-01 (R-EV-64: the raw camera photo stays in Play services; R-EV-55: perspective removed by the scanner, capture only re-scales) and what Play services does with the raw photo, as far as documented (R-CP-16); the native module and Expo config plugin (New Architecture, licence, maintenance); the **iOS route** (likely Apple VisionKit's document camera, to confirm) so iOS keeps building (P-08). It also amends ADR-0003's consequence that store labels can say "no data collected".
2. **ADR: paper size** (evaluation §19 item 3, EQ-16): the list, `LETTER_REGIONS` from CLDR and the device region, the stored page size and orientation.
3. **ADR: on-device storage** (R-CP-36): one SQLite database for records and the gamification state with exclusive transactions; schema and migrations; reference encoding; handling of an invalid gamification state (R-GM-32); settles ADR-0002's MMKV proposal.
4. **ADR-0003 amendment** (in the storage or the privacy ADR): its "photos kept only as long as a drawing needs them" becomes "kept until the user deletes the drawing" (PQ-1), and the store-label consequence changes with item 1.
5. **Spike additions:** on the reference phone, 20 scans under the evaluation spike's light conditions, including sketch-pad pages: scanner aspect error (sets `ASPECT_TOL`), orientation with the phone held flat, a user cropping part of the sheet in the scanner's review screen (does `PAGE_SHAPE` catch it), output check thresholds (§17), time from shutter to confirm screen (target to be set by the ADR); plus the library cache folder names (R-CP-37) and the device-to-device transfer behaviour (R-CP-53).

## 19. Decisions and open questions

### 19.1 Decisions (user, 2026-12-01)

| ID | Question | Decision |
|---|---|---|
| PQ-1 | A finished drawing's face data | **Kept until the user deletes the drawing** (R-CP-46); ADR-0003's wording is amended (§18 item 4) |
| PQ-2 | Are unfinished drawings kept (GQ-11)? | **Until the user deletes them** (R-CP-46) |
| PQ-3 | How many unfinished drawings at once? | **No limit** |
| PQ-4 | How is the sheet found? | **Google ML Kit document scanner**, accepting its usage metrics to Google (no images); ADR needed (R-CP-14…R-CP-16, §18 item 1) |
| PQ-5 | Confirm screen for each step photo | **Always**, after the scanner (R-CP-22) |
| PQ-6 | Live guidance on the step camera | **Superseded** by the scanner's own UI (R-CP-16) |
| PQ-7 | Drawing the same face again (R-GM-8, R-GM-16) | **Copy the working photo and the stored construct input to a new drawing, and re-run `construct`, `planSteps` and `rateComplexity` on that input with the current rules, without running the landmark model again.** A new `drawingId`, new N, new promised points; each drawing is computed once, at its own creation; no identical sketch is promised; `REDRAW_REJECTED` if the current rules reject the input (R-CP-10) |
| PQ-8 | Paper sizes | **The fixed list** of R-CP-13 |
| PQ-9 | Android phones where the scanner is unavailable (no Google Play services, or under 1.7 GB of RAM) | **Unsupported in v1**: checked before a new drawing, `SCANNER_UNSUPPORTED`, the rest of the app usable (R-CP-15). A fallback with manual corners on an in-app camera photo is a later backlog item |

### 19.2 Open

None.

## 20. Change to gamification.md (applied)

The user approved the proposed change on 2026-12-01, and it is applied in [gamification.md](gamification.md):
- **Restart:** R-GM-8, R-GM-9 ("on the drawing's current sheet"), R-GM-14, R-GM-28, the §11 table, GQ-13, AC-GM-32.
- **One transaction (B1):** R-GM-10, R-GM-12; the `recordStepPass(state, date, { reconciling: true })` option in R-GM-29 and R-GM-36; AC-GM-33.


## Sources

Paraphrased in this spec's own words; no text or figures copied.

- Google ML Kit document scanner, overview and Android guide (Play services flow, modes, gallery import, page limit, JPEG/PDF results, no camera permission, API 21+, 1.7 GB RAM, model download): <https://developers.google.com/ml-kit/vision/doc-scanner>, <https://developers.google.com/ml-kit/vision/doc-scanner/android>
- ML Kit terms (input data and results not sent; usage metrics sent to Google; the developer informs users): <https://developers.google.com/ml-kit/terms>
- Apple VisionKit document camera (candidate iOS route, to confirm in the ADR): <https://developer.apple.com/documentation/visionkit/vndocumentcameraviewcontroller>
- Android photo picker (no permission; availability and backport; temporary access): <https://developer.android.com/training/data-storage/shared/photo-picker>
- Google Play, photo and video permissions policy: <https://support.google.com/googleplay/android-developer/answer/14115180>
- Expo ImagePicker (no permission to launch the library; added permissions; `microphonePermission`, `cameraPermission`; `legacy`; `getPendingResultAsync`): <https://docs.expo.dev/versions/latest/sdk/imagepicker/>
- Expo Camera (`CAMERA`, `recordAudioAndroid`, `mirror`, orientation processing, cache directory): <https://docs.expo.dev/versions/latest/sdk/camera/>
- Expo permissions guide and app config (`android.blockedPermissions`, `android.allowBackup`): <https://docs.expo.dev/guides/permissions/>, <https://docs.expo.dev/versions/latest/config/app/>
- Expo SQLite (`withTransactionAsync` can interleave other queries; `withExclusiveTransactionAsync` does not): <https://docs.expo.dev/versions/latest/sdk/sqlite/>
- Android Auto Backup (included and excluded directories, 25 MB, `allowBackup`, device-to-device transfer on Android 12+, data extraction rules): <https://developer.android.com/identity/data/autobackup>
- AsyncStorage limits (6 MB default total on Android; about 2 MB per value): <https://react-native-async-storage.github.io/2.0/advanced/Limits>
- Unicode CLDR supplemental data (paper size by region), for the paper-size ADR: <https://cldr.unicode.org/>
- D. Douglas, T. Peucker, "Algorithms for the reduction of the number of points required to represent a digitized line or its caricature", *Cartographica* 10(2), 1973 (approach B, rejected).
- ISO 216 (A4, A5) and US Letter dimensions.

The checks, thresholds, orientation rules, record schema, state machine and size estimates are this spec's own proposals, to be confirmed by the spike, the ADRs and the user.
