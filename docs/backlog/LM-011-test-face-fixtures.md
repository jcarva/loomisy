# LM-011 — Generated test-face fixtures

- **Status:** todo
- **Type:** test-data
- **Size:** L
- **Depends on:** LM-007
- **Specs:** [ADR-0009](../adr/0009-test-faces.md) §1–§3; [02-product.md](../02-product.md) P-11; capture.md R-CP-61, R-CP-64, AC-CP-3, AC-CP-5; domain-construction.md §10 (fixtures), R-MOD-2 and Appendix A (rotation order), AC-19, R-IN-3; privacy.md R-PV-27

## Goal

Add the generated-face fixture set that ADR-0009 allows: tier A renders with known poses and tier B photographic faces, each recorded per file, covering the poses the tests and spikes need.

## Scope

**In:**
- **Layout** (ADR-0009 §3): `test/fixtures/faces/` with `render/` (tier A images, build script, character files), `t2i/` (tier B images), `sources.json` and the licence notice.
- **`sources.json`** in the ADR-0009 §2 format: one entry per image, every field required for its tier present, including the `sha256` of the committed bytes.
- **Manifest and metadata allowlist test** (ADR-0009 §2): every image in scope has exactly one entry; every entry's file exists with the recorded `sha256`; every required field for its tier is present; every file passes the ADR-0009 §2 metadata allowlist (PNG chunks and JPEG markers listed there; anything else fails), except the AC-CP-3 fixture, which may carry only the one `APP1` EXIF segment that §2 allows. Text files under `render/` hold no absolute paths or hostnames, and no `.blend` file exists under the folder.
- **Tier A build script** (Python run by Blender, headless `blender -b -P <script>`) plus the `.mhm` character files (or the MPFB equivalent) for 2–4 heads, CC0 asset packs only (ADR-0009 §1). The script applies yaw, pitch and roll with the construction Appendix A order and signs (`Rot = Rz(−roll) · Rx(−pitch) · Ry(yaw)` about fixed camera axes X right, Y up, Z toward the viewer); it only maps these axes to Blender's and documents the mapping. Long lens and distant camera (weak perspective).
- **Required pose set per head, 11 renders** (yaw, pitch, roll in degrees, ADR-0009 §1): frontal (0, 0, 0); each signed extreme alone, (±45, 0, 0), (0, ±20, 0), (0, 0, ±20); and the four yaw/pitch corners (±45, ±20, 0). Yaw ±20 is optional and may be added within the size budget. The plan fixes the head count (2–4).
- **Special fixtures:** an asymmetric tier A render with a marker for mirror checks (AC-CP-5); a JPEG made from a tier A render with EXIF orientation 6 and invented GPS tags, about 3000 px on the long side (AC-CP-3, ADR-0009 §2).
- **Tier B selection** (ADR-0009 §1): a repeatable pipeline that keeps only SFHQ-T2I images whose CSV row names FLUX.1 [schnell], and the allowlist prompt check: an image is kept only if every term of its prompt is in a committed list of reviewed, generic attribute terms; any other term rejects it until someone reviews the term and adds it. Then the §1 selection rules (one face, no hand on the face, no strong expression) and the human look, recorded in `c09Check`. Pose angles committed as `null` with `known: false` and `estimatedBy: null`.
- **Licence notice** in the folder: CC0-1.0 for the `render/` images and character files, MIT for the build script, and the MIT notice (copyright 2024 David Beniaguev) for `t2i/`.
- **Size budget:** images at most 1024 px on the long side (except the AC-CP-3 fixture); a folder budget set in the plan, checked by a test.

**First slice (delivered first, its own PR; ADR-0009 §5):** the build script, one head's character file, the six gate renders of that head, (0, 0, 0), (+45, +20, 0), (−45, −20, 0), (+45, 0, 0), (0, −20, 0) and (0, 0, +20), plus three tier B images, with their `sources.json` entries, the licence notice and the tests above. LM-012 starts after this slice is merged; the rest of the set follows in a second PR.

**Out:** landmark results and tier B pose estimates (LM-035 fills `estimatedBy`); calibration photos (LM-063); store images (LM-067); tier C generation (ADR-0009 §1, only if needed later).

## Acceptance

- The `sources.json` and metadata allowlist tests pass: no image lacks an entry, a hash match, a source or a licence; no image other than the AC-CP-3 fixture carries metadata.
- Changing one byte of a fixture, adding an unlisted image, or adding a `tEXt` chunk to a render each makes the test fail (shown in `verify.md`).
- Every tier A entry has `pose.known: true` with the angles the script applied; every tier B entry has `known: false`, `null` angles and `estimatedBy: null`.
- Each head has the 11 required poses (test on `sources.json`); the first slice has the six gate renders and three tier B images.
- If LM-012's gate has a partial outcome, image-level tests use known angles only for the poses that passed; the other renders stay as detection-only fixtures and their `notes` say why (ADR-0009 §5).
- Every tier B entry's CSV row names FLUX.1 [schnell] and its prompt passes the allowlist check; a prompt with a term outside the allowlist is rejected (test on the check).
- Running the build script with Blender ≥ 4.2 and MPFB 2 reproduces the committed renders' poses (re-render recorded in `verify.md` once).
- The folder stays within the size budget (test).
- Fixtures are not bundled into production builds (checked by AC-CP-40 in LM-059 and LM-060).

## Notes

- **Needs the user:** Blender ≥ 4.2 and MPFB 2 to render, if the renders must run on their machine (including the first slice). CI does not run Blender; renders are committed once.
- The user's own face source is an optional open slot (ADR-0009 §6), not a blocker. If offered, it is added through an ADR amendment, not in this item.
- No real person's face (C-09). Tier B never goes into store material (ADR-0009 §4).
- Size raised from M to L: build script, 2–4 heads with 11 required poses each, the tier B pipeline and the tests.
