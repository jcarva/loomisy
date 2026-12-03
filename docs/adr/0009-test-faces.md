# ADR-0009: Test faces: source, licence and per-file record

- **Status:** Accepted (user, 2026-12-03); amended after review, 2026-12-03 (re-acceptance at PR). LM-007, issue #49. S item, no plan gate ([LM-007 plan](../cycles/LM-007/plan.md)).
- **Related:** [ADR-0003](0003-on-device-processing.md) (on-device processing; the landmark spike).
- **Answers:** [02-product.md](../02-product.md) P-11; [01-context.md](../01-context.md) C-09; [capture.md](../specs/capture.md) R-CP-61, R-CP-64; [domain-construction.md](../specs/domain-construction.md) §10 (fixtures, AC-19, and the open question on ±45° yaw and ±20° pitch); [privacy.md](../specs/privacy.md) R-PV-27.
- **Used by:** LM-011 (the fixture set), LM-012 (landmark spike), LM-035 (landmark adapter), LM-059 and LM-060 (end-to-end fixtures and release checks), LM-067 (store listing, AC-PV-23). LM-072 (pose sets) needs no images (§1).

## Context

Tests, spikes, calibration and store material need photos of faces. C-09 forbids real people's faces in the repo, so every face must be **generated**, belong to nobody, and come with a licence that allows:

1. **redistribution in this public, MIT-licensed repo** (anyone can download the files);
2. **use in Play Store screenshots, the feature graphic and promotional video** (R-PV-27), which is a public, arguably commercial use;
3. a **per-file record** of source, generator, licence and date, with EXIF and other metadata stripped (P-11, R-CP-61).

The images must also serve two technical purposes:

- **Known pose.** The construction domain accepts |yaw| ≤ 45°, |pitch| ≤ 20°, |roll| ≤ 20° (`YAW_MAX`, `PITCH_MAX`, `ROLL_MAX`). The domain's exact-angle tests (AC-1, AC-12, AC-18) already run on *synthetic landmarks*, not images. Images with **known** angles are still needed where a real landmark model sits in the loop: the sign conventions of R-IN-3, `PITCH_OFFSET` (the pitch the library reports for a face looking straight at the camera, R-IN-3), and AC-19 near the extremes. §10 of the construction spec leaves to this item whether fixtures at ±45° yaw and ±20° pitch exist and how they are made.
- **Realism.** The landmark spike (LM-012) and adapter (LM-035) must find a face and its landmarks in these images with an on-device machine-learning model (ML Kit or MediaPipe, ADR-0003). A source that the model does not detect is useless for those items.

Fixtures must never reach a production build (R-CP-64, AC-CP-40). Adding the files is LM-011, not this ADR.

## Options considered

All licence pages were checked on **2026-12-03**. Terms are paraphrased; follow the links for the text.

| # | Option | Licence: public repo / store use / attribution | Real-person risk (C-09) | Pose ±45° yaw, ±20° pitch with known angles | Realism for the landmark model | Effort | Metadata to strip | Verdict |
|---|---|---|---|---|---|---|---|---|
| 1 | **Rendered 3D heads: MPFB 2 (MakeHuman for Blender), CC0 assets only** | Assets CC0: any use, no attribution. Blender and MPFB code are GPL; the licences cover the software, not what you make with it. Our renders can be dedicated CC0. Yes / yes / none | Very low: parametric, artist-made base mesh and morph targets; we choose every parameter | **Yes, exact.** We set yaw, pitch and roll on the head or camera; any angle, including 0° as the ground truth for `PITCH_OFFSET` | Medium: textured skin, eyes, brows, lit in Cycles; looks like CG. Detection is likely but unproven; LM-012 must confirm | Medium once (scripted headless render), then cheap | PNG text chunks and an `eXIf` chunk Blender may write (date, scene, `.blend` file name, which can contain a home-directory path) | **Chosen (tier A)**; the only source for store material (§4) |
| 2 | **SFHQ-T2I dataset, only images made with FLUX.1 [schnell]** | Dataset listed as MIT on Kaggle and GitHub; the author calls it free for anyone to use. FLUX.1 [schnell] weights are Apache-2.0 and allow commercial use; its card lists only out-of-scope misuse. Yes / yes / MIT copyright notice kept with the copies | Low, not zero (one reason it is not used in store material, §4): a text-to-image model trained on web photos can reproduce training images, including people. Prompts are random attribute lists; a few name real people's styles (filtered out below) | **Partly.** Prompts include "three-quarter view", "looking up", "head tilted"; angles are unknown and unlabelled; ±45° is rare. Use for near-frontal and moderate poses, angle measured, not known | **High:** photographic 1024 × 1024 portraits | Low: download, select by the dataset's CSV (model, prompt, seed), strip | EXIF, XMP, IPTC, comments, any generation parameters in PNG text chunks | **Chosen (tier B)**, tests and spikes only (§4) |
| 3 | FLUX.1 [schnell] run by us (local) | Apache-2.0 weights; purely generated output is not copyrightable in the US (Copyright Office, Part 2, 2025), so no output licence attaches. Yes / yes / none | As option 2 (the same model, so the same memorisation risk); we control the prompt (no names) | Partly, as option 2; pose by prompt only | High | Medium to high: 12-billion-parameter model needs a large GPU; not available on the WSL2 machine as far as we know | As option 2 | **Allowed later (tier C)** under the same rules, for tests only, if tier B lacks a needed image. Not in store material (§4) |
| 4 | Other SFHQ-T2I subsets (FLUX.1 [dev] / [pro], SDXL, DALL-E 3) | Each model has its own terms: [dev] weights are under a non-commercial licence; SDXL's OpenRAIL++-M carries use restrictions; DALL-E 3 output follows OpenAI's terms | As option 2 | As option 2 | High | Low | As option 2 | Not now: [schnell] alone gives 58 034 images; each other model would need its own licence check |
| 5 | SFHQ parts 1–4 (Kaggle, labelled CC0) | Every part passes through a StyleGAN2 generator trained on FFHQ. NVIDIA's StyleGAN2 licence limits the work and its derivatives to non-commercial research or evaluation; FFHQ itself is CC BY-NC-SA 4.0. Whether images inherit this is unsettled; the uploader's CC0 label cannot grant more than the uploader holds. Parts 1–2 also used non-commercial inputs (Microsoft Face Synthetics, artwork datasets) | **Medium:** FFHQ is 70 000 real Flickr photos; studies show identity leakage from FFHQ into StyleGAN2 output | No known angles; mostly frontal | High | Low | EXIF, XMP | **Rejected:** licence chain and real-person derivation |
| 6 | thispersondoesnotexist-style StyleGAN output | No published terms on the site; same NVIDIA and FFHQ chain as option 5 | Medium, as option 5 | No known angles; frontal | High | Low | As option 5 | **Rejected:** no licence, FFHQ chain |
| 7 | Generated Photos (free tier) | Free tier is personal, non-commercial, with a visible link; all tiers forbid uploading images in a downloadable form or redistributing them | Low | No known angles | High | Low | — | **Rejected:** forbids public-repo redistribution |
| 8 | Microsoft DigiFace-1M, Face Synthetics | Both non-commercial research only | Very low (rendered) | Face Synthetics has landmarks, no pose labels | Medium to high | Low | — | **Rejected:** non-commercial |
| 9 | FLAME / Basel Face Model renders | BFM 2019 and FLAME up to 2023: non-commercial research. FLAME 2023 Open is CC-BY-4.0, but its texture models are under separate, restricted terms, so an open render would be an untextured grey head | Low; both are statistical models built from 3D scans of real people | Yes, exact | Low without texture: detection doubtful | High | As option 1 | **Rejected:** restricted, or untextured when open |
| 10 | MetaHuman (Unreal Engine) | Since UE 5.6 under the Unreal Engine EULA, a proprietary licence; whether still renders may be redistributed as standalone files in a public repo is not stated clearly | Low for Creator presets; high for "Mesh to MetaHuman" from scans | Yes, exact | High | High: Unreal Engine, a GPU workstation, no fit with WSL2 | As option 1 | **Rejected:** proprietary terms, heavy toolchain |
| 11 | **A source the user provides** | To be checked | To be checked | To be checked | To be checked | — | — | **Open slot** (Decision §6) |

**Why both tier A and tier B.** No single source gives exact angles and photographic realism under a licence we can redistribute. Renders give ground-truth poses but may look too synthetic for the landmark model; the T2I images look real but have no known angles. Using both lets each test use the source whose property it needs. Store material is a separate, public use: there only tier A qualifies (§4).

## Decision

### 1. Sources

**Tier A: rendered heads (posed fixtures).** Heads built with **MPFB 2** (2.0.18 on the releases page on 2026-12-03; needs Blender 4.2 or later) in **Blender**, rendered headless (`blender -b -P <script>`) on Linux.

- **Only CC0 assets:** MakeHuman system assets, Skins 01 and 02, Eyebrows 01, Eyelashes 01, Hair 01, and CC0 target packs. **No CC-BY pack** (for example Hair 02 and 03), so no attribution is ever owed. Each render's record lists the packs used.
- **Neutral expression,** no glasses, no hands; plain background.
- **Pose by construction:** the head (or camera) is rotated by exact yaw, pitch and roll, using the rotation order and signs of the construction spec's [Appendix A](../specs/domain-construction.md#appendix-a-rotation-matrices) (`Rot = Rz(−roll) · Rx(−pitch) · Ry(yaw)` about fixed camera axes, X right, Y up, Z toward the viewer), which match R-IN-3 (yaw > 0: nose toward the image's right; pitch > 0: chin up; roll > 0: clockwise in the image). LM-011 only maps these camera axes to Blender's axes and documents the mapping; it does not choose its own order or signs.
- **Weak perspective:** a long lens and a distant camera, to match the construction model (§11: no close-selfie distortion).
- **Required poses per head** (yaw, pitch, roll in degrees), 11 renders:
  - frontal: (0, 0, 0);
  - each signed extreme alone: (±45, 0, 0), (0, ±20, 0), (0, 0, ±20);
  - the four yaw/pitch corners: (±45, ±20, 0).
  
  LM-011 renders this set for 2–4 different heads and may add more poses within its size budget.
- **Format:** PNG, or JPEG at quality about 90 to keep the folder small.
- The project dedicates the renders and the character files to the public domain under **CC0-1.0**.
- The build script and the character files (`.mhm` or the MPFB equivalent) are committed with the renders, so anyone can rebuild them. No `.blend` file is committed. CI does not run Blender; the renders are committed once.
- **Licence notice (LM-011):** a notice file in `test/fixtures/faces/` states CC0-1.0 for `render/` images and the character files, MIT for the build script, and the MIT notice (copyright 2024 David Beniaguev) for `t2i/`. The build script imports MPFB and `bpy` and never copies their code; MIT is compatible with the GPL that covers them.

**Answer to construction §10:** fixtures at ±45° yaw and ±20° pitch **exist and are made by rendering** (tier A, the required poses above), subject to the LM-012 gate (§5): if the landmark model fails on some of them, those poses are covered by the fallback in §5. LM-072 needs no images: its pose sets run `construct` on synthetic landmarks.

**Tier B: photographic faces (realism).** Images from **SFHQ-T2I** whose CSV row names **FLUX.1 [schnell]** as the model.

- Selection rules: one face, no hand on the face, no strong expression (§11 of the construction spec), and a prompt that names **no real person or a style named after one**.
- **Prompt check is an allowlist, not a denylist:** an image is kept only if every term of its prompt is in a list of reviewed, generic attribute terms that LM-011 commits. Any other term rejects the image until someone reviews the term and adds it. A denylist of names would miss names nobody listed; the prompt generator names at least Twiggy, Dalí, Zappa, Verdi, ZZ Top and Balbo, which shows why.
- **Whole pipeline is [schnell]:** LM-011 verifies, from the dataset's CSV and README, that each kept image was produced by FLUX.1 [schnell] alone, with no refiner, upscaler model or face restorer from another model, and records this in `generator`. It also records the Kaggle listing's licence field as found, with the date (`licenceAsFound`).
- The person who adds an image looks at it and confirms it does not resemble anyone they recognise. This is recorded in the manifest (§2). It is a best-effort check, not proof. **The look comes before the commit:** removing a file later does not purge it from git history, so a doubtful image is not committed.
- The record keeps the dataset file name, so the CSV row (prompt, seed, model) can be found again.
- Licence: **MIT** (copyright 2024 David Beniaguev). The notice is in the folder's licence notice (above).
- Pose: recorded as **estimated**, never as known. LM-011 commits the angles as `null`; LM-035 fills them with the adapter's normalised output (after `PITCH_OFFSET`) and sets `estimatedBy`. These images are used for detection, landmark quality and AC-19 at |yaw| ≤ 5°, never for sign tests or `PITCH_OFFSET`.
- Tests and spikes only; never store or marketing material (§4).

**Tier C (allowed later): our own FLUX.1 [schnell] output.** Same rules as tier B, including the allowlist prompt check and the look before commit. The record holds the model version, prompt and seed; the licence field is `CC0-1.0` (no copyright attaches in the US to purely generated output; the project waives any rights elsewhere). Used only in tests and spikes, and only if tiers A and B lack an image. Tier C carries the same real-person risk as tier B, so it is not used in store or marketing material (§4).

### 2. The per-file record

One manifest, **`test/fixtures/faces/sources.json`**, next to the images: a JSON array with one entry per image file. **Image files in scope:** every file under `test/fixtures/faces/` with the extension `.png`, `.jpg` or `.jpeg` (any case). Any other image extension there (for example `.webp`, `.heic`, `.gif`) fails the test.

R = required, O = optional, — = absent (or `null`).

| Field | Meaning | A | B | C |
|---|---|---|---|---|
| `file` | Path relative to the manifest | R | R | R |
| `sha256` | Hex SHA-256 of the committed bytes; ties the record to the file and lets AC-CP-40 search a build | R | R | R |
| `tier` | `A`, `B`, `C`, or `user` | R | R | R |
| `source` | Where it came from, with a URL | R | R | R |
| `sourceId` | The character file (A), the dataset file name (B), or the run id (C) | R | R | R |
| `generator` | Tool or model and version; for B and C, a statement that no other model touched the image | R | R | R |
| `assets` | The asset packs used, each with its licence | R | — | — |
| `prompt`, `seed` | The generation prompt and seed | — | O (in the dataset CSV, found by `sourceId`) | R |
| `licence` | SPDX id of the file's licence | R | R | R |
| `licenceUrl` | Link to the licence or source page | R | R | R |
| `licenceAsFound` | The source's licence label as found, with the date | O | R | O |
| `attribution` | The notice owed, or `null` | R (`null`) | R | R (`null`) |
| `pose` | `{ yaw, pitch, roll, known }` in degrees, Appendix A and R-IN-3 signs. `known: true` only for exact render angles | R (`known: true`) | R (`known: false`; angles `null` until estimated) | R (`known: false`) |
| `estimatedBy` | For an estimated pose: the item and library that filled it, for example `LM-035, <library> <version>`; `null` until then | — | R | R |
| `added` | Date added, `YYYY-MM-DD` | R | R | R |
| `metadataStripped` | `true`; `false` only for the AC-CP-3 fixture, with the reason in `notes` | R | R | R |
| `c09Check` | `{ "by": <GitHub handle or role>, "date": "YYYY-MM-DD" }`: who looked and when. Never an e-mail address or a real name | R | R | R |
| `notes` | Purpose, for example `AC-CP-5 marker`, or `null` | O | O | O |

Example entries (hash shortened here; the file holds all 64 hex digits):

```json
[
  {
    "file": "render/head1-y45-p20-r0.png",
    "sha256": "3f1c…",
    "tier": "A",
    "source": "MPFB 2 render, this repo (render/build_heads.py)",
    "sourceId": "render/heads/head1.mhm",
    "generator": "Blender 4.2, MPFB 2.0.18, Cycles",
    "assets": ["MakeHuman system assets (CC0)", "Skins 01 (CC0)", "Eyebrows 01 (CC0)", "Eyelashes 01 (CC0)"],
    "licence": "CC0-1.0",
    "licenceUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
    "attribution": null,
    "pose": { "yaw": 45, "pitch": 20, "roll": 0, "known": true },
    "added": "2026-12-10",
    "metadataStripped": true,
    "c09Check": { "by": "implementer", "date": "2026-12-10" },
    "notes": "LM-012 gate pose"
  },
  {
    "file": "t2i/0012345.jpg",
    "sha256": "a07e…",
    "tier": "B",
    "source": "SFHQ-T2I, https://www.kaggle.com/datasets/selfishgene/sfhq-t2i-synthetic-faces-from-text-2-image-models",
    "sourceId": "<dataset file name>",
    "generator": "FLUX.1 [schnell] per dataset CSV; no refiner or face restorer",
    "licence": "MIT",
    "licenceUrl": "https://github.com/SelfishGene/SFHQ-T2I-dataset/blob/main/LICENSE.txt",
    "licenceAsFound": "Kaggle licence field: MIT (2026-12-10)",
    "attribution": "Copyright (c) 2024 David Beniaguev, MIT",
    "pose": { "yaw": null, "pitch": null, "roll": null, "known": false },
    "estimatedBy": null,
    "added": "2026-12-10",
    "metadataStripped": true,
    "c09Check": { "by": "<GitHub handle>", "date": "2026-12-10" },
    "notes": null
  },
  {
    "file": "t2i-own/run01-0007.png",
    "sha256": "5bd2…",
    "tier": "C",
    "source": "FLUX.1 [schnell] run by the project",
    "sourceId": "run01-0007",
    "generator": "FLUX.1 [schnell] <weights revision>; no refiner or face restorer",
    "prompt": "<reviewed allowlist terms only>",
    "seed": 7,
    "licence": "CC0-1.0",
    "licenceUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
    "attribution": null,
    "pose": { "yaw": null, "pitch": null, "roll": null, "known": false },
    "estimatedBy": null,
    "added": "2027-01-15",
    "metadataStripped": true,
    "c09Check": { "by": "<GitHub handle>", "date": "2027-01-15" },
    "notes": null
  }
]
```

The tier C path (`t2i-own/`) is illustrative; the amendment or item that first adds tier C fixes it.

LM-011 adds a test that every image in scope has exactly one entry, every entry's file exists with the given hash, every required field for its tier is present, and every file passes the metadata allowlist below unless its entry is the AC-CP-3 fixture.

**Metadata: an allowlist.** Anything not listed fails the test.

- **PNG:** only the chunks `IHDR`, `PLTE`, `tRNS`, `sRGB`, `gAMA`, `pHYs`, `IDAT`, `IEND`. (So no `tEXt`, `iTXt`, `zTXt`, `eXIf`, `iCCP` or `tIME`.)
- **JPEG:** only the markers `SOI`, `APP0` with the `JFIF` identifier, `DQT`, `SOFn`, `DHT`, `DRI`, `SOS`, `RSTn`, `EOI`. (So no `APP1` EXIF or XMP, no `APP2` ICC profile, no `APP13` IPTC, no `COM`.)
- Colour is treated as sRGB with no embedded profile.
- **Text files under `render/`** (the build script, character files, any notes) contain no absolute paths (for example `/home/`, `/Users/`, `C:\`, `file://`) and no hostnames. **No `.blend` file** is committed anywhere under the folder.
- **The one exception, the AC-CP-3 fixture:** a JPEG made from a tier A render that may also carry one `APP1` EXIF segment holding **only** the Orientation tag (value 6) and GPS tags (with the pointer to the GPS directory that they need). No thumbnail, no maker notes, no date, no software tag. Its GPS values are invented (for example 0° N, 0° E).

**Size.** Images are at most 1024 px on the long side, except the AC-CP-3 fixture, which is about 3000 px on the long side so that the downscale path is tested. LM-011 sets a size budget for the folder and tests it.

### 3. Where fixtures live and how they stay out of production (R-CP-64)

- **Location:** `test/fixtures/faces/`, with `render/` (tier A images, build script, character files), `t2i/` (tier B), `sources.json` and the licence notice (§1). Spikes (`spikes/LM-012/`) read from here and do not keep copies.
- **Not imported:** nothing under `src/` or `app/` may import from `test/`. The existing ESLint zone (LM-023) enforces this, so Metro never bundles a fixture.
- **Not bundled for end-to-end runs:** the `fixture` EAS profile's adapters read images that the test pushes with `adb` into the debug-only folder (R-CP-64). No fixture is listed in `app.json`, in assets or in a config plugin.
- **Checked:** AC-CP-40 scans the production output for any hash in `sources.json` and for the `test/fixtures` path. LM-059 scans the JS bundle and the raw assets that ship with it. LM-060 scans the APK the same way and also scans its resource names for `test_fixtures` and `fixtures_faces` (Android flattens asset paths into resource names, so the path search alone would miss them).

### 4. Store material (R-PV-27, AC-PV-23)

- Store screenshots, the feature graphic, promotional video and any other marketing use **only tier A renders** (user, 2026-12-03). They are CC0 and made from artist-built parametric heads, so **no attribution is needed in the listing** and the real-person risk is the lowest of all sources.
- **Tier B is never used in store or marketing material,** for two reasons: **attribution** (its MIT licence would require the copyright notice with the images) and **real-person risk** (a text-to-image model can reproduce a person from its training data, §1). Tier B stays in tests and spikes.
- **Tier C is not used in store or marketing material either.** It is CC0, but it comes from the same model as tier B and carries the same real-person risk. Using it in public material would need a later amendment to this ADR that adds stronger checks than the prompt allowlist and the human look.
- A face from the user's own source (§6) may be used in store material only if its licence needs no attribution, its real-person risk is as low as tier A's, and the amendment that adds it says so.
- Each store image is recorded in the same format as §2, in a manifest kept with the store assets (the store item picks the path), and AC-PV-23 checks that manifest.

### 5. Gate in LM-012

**Order.** LM-012 depends on a **first slice of LM-011**: the build script, one head's character file, the gate renders below, three tier B images and their `sources.json` entries. LM-011 delivers that slice first; LM-012 starts after it. If Blender and MPFB must run on the user's machine (they are not in CI), rendering the slice is a **"Needs the user"** step of LM-011.

**Gate renders** (yaw, pitch, roll in degrees, all on the first-slice head, all from the required set in §1):

| Pose | Why |
|---|---|
| (0, 0, 0) | Detection at rest; ground truth for `PITCH_OFFSET` |
| (+45, +20, 0) | Both extremes together, one diagonal |
| (−45, −20, 0) | The opposite diagonal; fixes both signs |
| (+45, 0, 0) | Yaw extreme alone |
| (0, −20, 0) | Pitch extreme alone |
| (0, 0, +20) | Roll extreme alone; fixes the roll sign (R-IN-3) |

Plus three tier B images (detection and landmarks only; no pose check).

**Pass criterion,** for the candidate LM-012 chooses. A render passes when all of these hold:

1. the library finds a face in it;
2. every landmark L1–L18 (R-IN-2) can be derived from the library's output;
3. after subtracting `PITCH_OFFSET`, measured on the (0, 0, 0) render, the reported yaw, pitch and roll, normalised to R-IN-3, are each within **5°** of the rendered pose;
4. AC-19's 0.05 r checks pass: running `construct` on the adapter's output, `browLine.ball`, `noseLine.face` and `chin.line` pass within 0.05 r of L1, L2 and L3 (and, for renders with |yaw| ≤ 5°, AC-19's 0.1 r check on c).

**Outcomes.** The LM-012 ADR records the result per render, and the user accepts any fallback.

- **All gate renders pass:** this decision stands.
- **Partial:** tier A is kept for the poses that pass. Image-level tests treat a render's angles as known only where the library agrees: the passing poses, and later every tier A render that LM-035 checks against the same criterion. The other renders stay as detection-only fixtures, and their manifest `notes` say why.
- **No gate render passes** (not detected, or landmarks or pose out of tolerance): tier B carries the realism tests, and pose tests on images use only angles the library reports (`known: false`). Exact-angle coverage stays with the synthetic-landmark tests (AC-1, AC-12, AC-18), and `PITCH_OFFSET` is measured on tier B images the user judges to look straight at the camera. This fallback amends this ADR.

### 6. Open slot: the user's own source

The backlog notes that the user may have a source of their own. If they do, it is checked against the same criteria as the table above: redistribution in a public repo, store use, attribution, real-person risk, pose coverage, realism and metadata. If it passes, it is added as tier `user` with the same record format, in an amendment to this ADR. Nothing here assumes such a source exists.

## Consequences

- **C-09 holds** with a record that a machine can check. The hash in each record ties licence to bytes and gives AC-CP-40 a way to find leaked fixtures.
- **Exact poses** come from renders, not from labels guessed on photos. Sign tests and `PITCH_OFFSET` have a true zero.
- **New tools, outside the app.** Blender and MPFB are needed only to rebuild tier A, by hand, on a machine that has them. They are not npm dependencies and are not in CI. The build script is Python run by Blender. It lives in `test/fixtures/faces/render/` and is not part of the harness (which stays dependency-free Node).
- **Residual risk in tiers B and C:** a text-to-image model could reproduce a real person it was trained on. The allowlist prompt check and the human look reduce this but cannot remove it. If anyone reports a resemblance, the file is removed in a new PR. **Removing a file cannot purge it from git history** (the repo is public and may be cloned), so caution comes before the commit: a doubtful image is never committed. This risk stays inside the repo's tests: tiers B and C never appear in public store material.
- **Store material owes no attribution and carries the least real-person risk:** it uses only tier A (CC0), so the listing carries no credits line. The cost is that store faces look like renders. Photographic store faces would need a later amendment with stronger checks (§4).
- **Realism risk in tier A:** CG skin may not be detected well. The §5 gate measures this with fixed poses and tolerances; the partial and full fallbacks keep every acceptance criterion testable, with weaker image-level pose checks, and the user accepts any fallback.
- **Ordering:** LM-012 waits for LM-011's first slice, and rendering it may need the user's machine (§5).
- **Licence drift:** the Kaggle and GitHub pages can change. The record keeps the date and the licence as found, and a later change does not withdraw the MIT grant already given.
- **Repo size** grows by the fixture folder. LM-011 sets a budget; the long side is capped at 1024 px (one named exception, the AC-CP-3 fixture), and tier A may use JPEG at quality about 90.
- **Wording (C-08):** docs call FLUX.1 an image-generation model and the landmark model a machine-learning model. Nothing about the scoring changes.

## Traceability

| Requirement | Answer |
|---|---|
| P-11 (generated faces, redistributable licence, recorded per file) | §1, §2 |
| C-09 (no real people's faces; compatible licences) | §1 selection rules, options 5–7 rejected, §2 `c09Check` |
| R-CP-61 (EXIF stripped, source and licence per file) | §2 metadata |
| R-CP-64, AC-CP-40 (fixtures not bundled; production has none) | §3 |
| AC-CP-3 (JPEG with EXIF orientation 6 and GPS) | §2 metadata exception |
| AC-CP-5 (asymmetric face with a marker) | §1 tier A (a render with a marker); listed by LM-011 |
| R-IN-3 (pose signs), `PITCH_OFFSET` | §1 tier A, §5 |
| Construction §10 (fixtures at ±45° yaw and ±20° pitch: whether and how) | §1 "Answer to construction §10" |
| AC-19 (fixtures from generated faces) | Tiers A and B |
| R-PV-27, AC-PV-23 (store material) | §4 |
| LM-012 (spike on generated faces); R-IN-2 and AC-19 on renders | §5 (gate poses, pass criterion, outcomes) |

## Sources

All checked on 2026-12-03. Paraphrased; no licence text is copied here.

- MakeHuman licence (assets CC0, code GPL/AGPL): <https://static.makehumancommunity.org/about/license.html>
- MakeHuman asset packs and their licences (CC0 or CC-BY per pack): <https://static.makehumancommunity.org/assets/assetpacks.html>
- MPFB 2 repository (`LICENSE.ASSETS.md` is CC0 1.0; needs Blender 4.2+): <https://github.com/makehumancommunity/mpfb2>, releases: <https://github.com/makehumancommunity/mpfb2/releases>, assets licence: <https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.ASSETS.md>
- Blender licence (GPL; covers the software, not the user's output): <https://www.blender.org/about/license/> (page refused automated access on 2026-12-03; statement as widely published)
- Blender PNG `eXIf` chunk written even with metadata off: <https://projects.blender.org/blender/blender/issues/123620>
- SFHQ-T2I repository (MIT, 2024; CSV with prompt, model and seed per image): <https://github.com/SelfishGene/SFHQ-T2I-dataset>; licence: <https://github.com/SelfishGene/SFHQ-T2I-dataset/blob/main/LICENSE.txt>; prompt generator: <https://github.com/SelfishGene/SFHQ-T2I-dataset/blob/main/face_prompt_utils.py>; Kaggle listing (licence field MIT, 122 726 images): <https://www.kaggle.com/datasets/selfishgene/sfhq-t2i-synthetic-faces-from-text-2-image-models>
- FLUX model licences (schnell Apache-2.0; dev non-commercial): <https://github.com/black-forest-labs/flux>; model card: <https://huggingface.co/black-forest-labs/FLUX.1-schnell>
- US Copyright Office, *Copyright and Artificial Intelligence, Part 2: Copyrightability* (2025-01-29): <https://www.copyright.gov/newsnet/2025/1060.html>
- Carlini et al., *Extracting Training Data from Diffusion Models* (2023): <https://arxiv.org/abs/2301.13188>
- SFHQ parts 1–4 (repository MIT for code; Kaggle labels CC0; all StyleGAN2-based): <https://github.com/SelfishGene/SFHQ-dataset>; part 3 on Kaggle: <https://www.kaggle.com/datasets/selfishgene/synthetic-faces-high-quality-sfhq-part-3>
- NVIDIA Source Code License for StyleGAN2-ADA (non-commercial research or evaluation): <https://github.com/NVlabs/stylegan2-ada-pytorch/blob/main/LICENSE.txt>; StyleGAN3 model card (non-commercial): <https://catalog.ngc.nvidia.com/orgs/nvidia/research/models/stylegan3>
- FFHQ (Flickr images, dataset CC BY-NC-SA 4.0): <https://github.com/NVlabs/ffhq-dataset>
- Tinsley et al., *This Face Does Not Exist… But It Might Be Yours!* (WACV 2021): <https://openaccess.thecvf.com/content/WACV2021/papers/Tinsley_This_Face_Does_Not_Exist..._But_It_Might_Be_Yours_WACV_2021_paper.pdf>; Webster et al., *This Person (Probably) Exists* (2021): <https://arxiv.org/abs/2107.06018>
- Generated Photos terms: <https://intercom.help/generated-photos/en/articles/7872726-generated-photos-terms-and-conditions>
- Microsoft DigiFace-1M (non-commercial research): <https://github.com/microsoft/DigiFace1M>; Face Synthetics (non-commercial research): <https://github.com/microsoft/FaceSynthetics>
- FLAME (2023 Open under CC-BY-4.0; earlier versions and texture under separate terms): <https://flame.is.tue.mpg.de/>, <https://flame.is.tue.mpg.de/modellicense.html>; Basel Face Model 2019 (non-commercial): <https://faces.dmi.unibas.ch/bfm/bfm2019.html>
- MetaHuman licence (Unreal Engine EULA from UE 5.6): <https://www.unrealengine.com/en-US/eula/mhc> (page refused automated access; status from Epic's announcement <https://www.unrealengine.com/ue-devs-can-now-choose-to-train-ai-models-on-their-projects>)
