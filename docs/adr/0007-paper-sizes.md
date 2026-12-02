# ADR-0007: Paper sizes and the default by region

- **Status:** Proposed (architect, 2026-12-02). The user accepts it at the PR. S item, no plan gate ([LM-009 plan](../cycles/LM-009/plan.md)).
- **Answers:** [capture.md](../specs/capture.md) §18 item 2 and [domain-evaluation.md](../specs/domain-evaluation.md) §19 item 3 (EQ-16).
- **Related:** [ADR-0006](0006-on-device-storage.md) (the `settings` table that holds `paperDefault`).

## Context

The user draws on paper and scans it. Capture resamples every scan to the chosen paper size, because the scanner's own aspect estimate is not trusted (R-CP-20). Evaluation then needs a page with a known size, the same at every step of a drawing (R-EV-55), and the paper's size in millimetres for the physical sizes in its messages (`{size}`, R-EV-37).

The approved specs already decide:
- the list is fixed, with no custom size (PQ-8, R-CP-13);
- the default on first use is Letter if the **device region** is in `LETTER_REGIONS`, A4 otherwise; after that, the user's last choice (R-CP-13);
- the paper can change while the drawing is `created` and is locked from the first pass until a restart, together with the page orientation (R-CP-13, R-CP-18, R-CP-32…R-CP-34);
- the device region is read through a `RegionAdapter` (R-CP-62) and is never stored (privacy §12 row 22).

Left to this ADR: exact sizes, the region list and its source, how the region is read and the fallback, and the stored shape.

## Options considered

**How the default is chosen**
1. **Device region checked against a committed list derived from CLDR.** *Chosen* (R-CP-13).
2. Always A4: simplest, but wrong for the US and its neighbours on the first drawing.
3. The locale's measurement system as a proxy: Canada, Mexico and most Letter countries are metric in CLDR.
4. Ask the operating system at run time (Android ICU's paper-size API): needs our own native module, has no iOS counterpart we rely on, gives answers that differ with the OS's CLDR version, and cannot be tested in Node.

**Where the region comes from**
1. **`expo-localization` `getLocales()[0].regionCode`.** *Chosen.* LM-003 installs the module anyway, for translations.
2. `languageRegionCode` (the region in the language tag): on iOS it can differ from the Region setting the user chose. Expo's docs recommend `regionCode`.
3. The default locale from Hermes `Intl`: misses the iOS Region setting and MIUI's own region picker.

**What a drawing stores**
1. **`{ id, shortMm, longMm }` copied from the table.** *Chosen.* R-CP-13 defines the stored paper in this shape, and `evaluateStep` takes the same shape (R-EV-53), so the stored value is passed on unchanged.
2. The id only, looked up at load: a later change to the table would silently change old drawings.

## Decision

### 1. The list

The five sizes of PQ-8, in this order on S-12 (R-PR-35). Millimetres are exact. A and inch sizes use 1 in = 25.4 mm exactly. Ratios are long ÷ short. The output size follows R-CP-20: long side 1600 px, short side `round(1600 × shortMm / longMm)`.

| `id` | Name key (`product.paper.*`) | Short × long (mm) | Inches | Source | Long ÷ short | Output, portrait (px) | `{size}` = 0.16 × short (mm) |
|---|---|---|---|---|---|---|---|
| `a4` | `.a4` (A4) | 210 × 297 | 8.27 × 11.69 | ISO 216 | 1.4143 | 1131 × 1600 | 33.6 |
| `a5` | `.a5` (A5) | 148 × 210 | 5.83 × 8.27 | ISO 216 | 1.4189 | 1128 × 1600 | 23.7 |
| `letter` | `.letter` (US Letter) | 215.9 × 279.4 | 8.5 × 11 | ASME Y14.1 size A | 1.2941 (22/17) | 1236 × 1600 | 34.5 |
| `sketch9x12` | `.sketch9x12` (9 × 12 in sketch pad) | 228.6 × 304.8 | 9 × 12 | Common US sketch-pad size (nominal, no standard) | 1.3333 (4/3) | 1200 × 1600 | 36.6 |
| `sketch55x85` | `.sketch55x85` (5.5 × 8.5 in sketch pad) | 139.7 × 215.9 | 5.5 × 8.5 | Common US sketch-pad size, half of Letter (nominal, no standard) | 1.5455 (17/11) | 1035 × 1600 | 22.4 |

- Landscape output swaps the two numbers (for example Letter 1600 × 1236). These match AC-CP-24.
- Unrounded short sides: 1131.31, 1127.62, 1236.36, 1200.00, 1035.29. None is near a .5 boundary, so floating-point error cannot change the rounding.
- **A4 and A5 differ by 3 px** (1131 against 1128), because ISO 216 rounds each size to whole millimetres. Capture §5.1's note that they "share one aspect ratio" holds to 0.33 %. `pageSizeFor` uses the stored millimetres, so the pages differ.
- `{size}` is evaluation's smallest ball diameter, 2 × `R_MIN_FRAC` (0.08, provisional) × the short side. The unit and number format (cm or in) belong to the translation layer (LM-003).
- The list is closed in v1 (PQ-8). Any new, changed or removed size needs an amendment to this ADR. Changing or removing a size also needs a record schema bump and a migration; adding one does not (§4).

### 2. `LETTER_REGIONS` (CLDR 49)

Source: Unicode CLDR **release 49** (tag `release-49`, published 2026-10-21; listed by Unicode as 2026-10-22), file `common/supplemental/supplementalData.xml`, element `measurementData/paperSize`. CLDR 49 gives A4 for the world (`001`) and US-Letter for these 14 territories. The JSON edition (`cldr-json` 49.0.0, `cldr-core/supplemental/measurementData.json`) gives the same list.

CLDR's exact `territories` value: `BZ CA CL CO CR GT MX NI PA PH PR SV US VE`. Sorted down the columns:

| Code | Territory | Code | Territory |
|---|---|---|---|
| `BZ` | Belize | `NI` | Nicaragua |
| `CA` | Canada | `PA` | Panama |
| `CL` | Chile | `PH` | Philippines |
| `CO` | Colombia | `PR` | Puerto Rico |
| `CR` | Costa Rica | `SV` | El Salvador |
| `GT` | Guatemala | `US` | United States |
| `MX` | Mexico | `VE` | Venezuela |

- The constant lives in the pure domain with the paper list (LM-021). A comment names "CLDR 49, supplementalData.xml, measurementData/paperSize", and a unit test pins the 14 codes.
- No CLDR data is loaded at run time.
- **Updating:** when a later CLDR release changes the list, one PR amends this table and the constant together. Nobody needs to check every release; the default only matters once per install.

### 3. Device region and the default

- **`RegionAdapter.getRegion(): string | null`** returns `getLocales()[0]?.regionCode ?? null` from `expo-localization` (`~58.0.5`, MIT, Expo module, installed by LM-003). It needs no permission and no config plugin entry.
  - **Android:** the country of the first system locale (`LocaleListCompat.getDefault()`), or MIUI's own region setting (`ro.miui.region`) when the phone has one (`expo-localization` SDK 58 source). Android has no separate region setting, so this is the device region.
  - **iOS:** the Region setting under Language & Region (Expo docs). It is checked in the iOS build item (LM-062).
  - It is the **device** region, not the app's language: the app is English only, and `languageRegionCode` is not used.
- **`defaultPaperFor(region, LETTER_REGIONS)`** (pure, R-CP-63) upper-cases the region. It returns `letter` if the result is a two-letter code in the list, and **`a4` for anything else**: `null`, empty, `ZZ`, numeric UN M.49 codes such as `419`, or codes CLDR does not list. A4 is CLDR's world default (`001`).
- **When the region is read:** on demand, whenever a default is needed and no valid `paperDefault` is stored. The places that need one:
  - S-02 page 4 (R-PR-17), on first run and when S-02 returns as the root after "Delete all data" (R-PR-65, R-CP-51);
  - creating a drawing, whose `paper` starts as the default (§4);
  - S-12 in Settings mode, which shows the current default (R-PR-62).

  Normally "Get started" has already stored a default (R-PR-18), so the last two read the region only if the stored value is missing or invalid. The app does not listen for region changes and never stores the region (privacy row 22).
- **Stored default:** `settings.paperDefault` holds the paper **id** only ([ADR-0006](0006-on-device-storage.md) §4). It is written when the user taps "Get started" (R-PR-18) and by every "Continue" on S-12 (R-PR-35). An unknown or unreadable id is ignored, and the region default applies.

### 4. Per drawing: what is stored and when it locks

| Field (R-CP-29) | Value | Set | Locked |
|---|---|---|---|
| `paper` | `{ id, shortMm, longMm }`, copied from §1 | At creation, from the default; replaced by `setPaper` | From the first pass until `restart` (`setPaper` only in `created` with no pending attempt, R-CP-33); for good once `finished` |
| `pageOrientation` | `null` \| `'portrait'` \| `'landscape'` | `null` at creation; the passing attempt's orientation at the first pass (R-CP-18) | With `paper`; `restart` sets it back to `null` and keeps `paper` as the pre-selected choice (R-CP-34) |
| Each attempt's `orientation` | `'portrait'` \| `'landscape'` | At submit (R-CP-18, R-CP-19); in `inProgress` it must equal `pageOrientation` (R-CP-33) | Never changed: `recordResult` appends attempts (R-CP-33, R-EV-61) |

- **The page size is not stored in the record.** It is `pageSizeFor(paper, orientation)` (R-CP-63). Evaluation also writes the page size and the paper into each reference (R-EV-18); that format belongs to LM-026.
- **Record schema v1, an addition to R-CP-42 (for LM-020):** `loadRecord` accepts `paper` only if its `id` is one of the five and its millimetres equal the table's. Otherwise it returns `'invalid'`, and the record is quarantined (R-CP-42). Changing or removing a size raises `schemaVersion` and comes with a migration (R-CP-43). Adding a size needs neither, because existing records stay valid.
- Every step photo is resampled to the drawing's stored paper, never to the current default (R-CP-13, AC-CP-37), and `evaluateStep` receives that `paper` (R-CP-24, R-EV-53). With the size and orientation locked, a later page can differ from the reference only by a width and height swap, which R-EV-53 allows and R-CP-19 removes.

### 5. Aspect distances (input to `ASPECT_TOL`)

`PAGE_SHAPE` trusts the paper choice (R-CP-17). This table shows `r_scan / r_paper − 1` when one size is scanned with another chosen, so LM-058 can judge `ASPECT_TOL`. This ADR does not set the value.

| Scanned ↓ / chosen → | A4 | A5 | Letter | 9 × 12 | 5.5 × 8.5 |
|---|---|---|---|---|---|
| A4 | — | −0.003 | +0.093 | +0.061 | −0.085 |
| A5 | +0.003 | — | +0.096 | +0.064 | −0.082 |
| Letter | −0.085 | −0.088 | — | −0.029 | −0.163 |
| 9 × 12 | −0.057 | −0.060 | +0.030 | — | −0.137 |
| 5.5 × 8.5 | +0.093 | +0.089 | +0.194 | +0.159 | — |

At the provisional 0.15, only three confusions are caught (5.5 × 8.5 against Letter both ways, and 5.5 × 8.5 scanned as 9 × 12). A4 scanned as Letter passes with a 9 % one-axis stretch.

## Consequences

- The default is pure and deterministic. It is tested in Node with a fake `RegionAdapter`. No new dependency, no permission and no native change.
- CLDR's data is coarse. In Canada, Mexico and the Philippines, for example, both sizes are common. An Android user whose first locale names another country (for example "English (United Kingdom)" in the US) gets A4. In both cases, one tap on S-12 changes it, and the choice is then remembered.
- **A wrong choice between A4, A5, Letter and 9 × 12 is not caught** at `ASPECT_TOL` = 0.15. The page is stretched along one axis by up to 9.6 %, and proportion errors may be added or hidden. Registration allows only uniform scale (R-EV-55), so this cannot be corrected later. Mitigations: the region default, the paper line on S-13 (R-PR-40), the S-12 hint, and the pre-selection after a restart. If the spike (LM-058) shows the scanner's own aspect error is small, a tolerance near 0.05 would catch every confusion in §5 except Letter with 9 × 12 (3 %) and A4 with A5 (0.3 %), including A4 with Letter.
- Sketch-pad sizes are nominal. A sheet torn from a perforated or spiral pad can be a few millimetres short. Resampling to the nominal size then stretches it slightly; LM-058 measures this (AC-CP-48 covers the holes).
- On Android 13 and later, if the app ever declares its own languages, the first locale may follow the app's language rather than the system's. Revisit the adapter then. v1 declares none.
- The read-only result rebuilds `{size}` from the drawing's **current** paper (R-PR-54). The paper can differ from the one used at attempt time only on step 1 of the current sheet, after a paper change. There the current paper's value is the useful advice, so no field is added to attempts.

## Traceability

| Requirement | Answer |
|---|---|
| PQ-8, R-CP-13 (the list) | §1. The five ids, mm and order are listed there |
| R-CP-13 (default on first use, then last choice) | §2, §3 |
| R-CP-13 (stored on the record, changeable while `created`, locked from the first pass until restart, stored in the reference) | §4; the reference format is deferred to LM-026 (evaluation owns it, R-EV-18) |
| R-CP-13 (resample to the stored size, never the default) | §4 |
| R-CP-13 note (A4 and A5 share one aspect) | §1: true to 0.33 %; the outputs are 1131 and 1128 px |
| R-CP-12, R-PR-35 (paper chosen before step 1 and after every restart) | §4 (`restart` keeps `paper` as the pre-selected choice) |
| R-CP-17 check 2 (`PAGE_SHAPE`, `r_paper`) | `r_paper` = long ÷ short from §1; pairwise distances in §5 |
| §17 `ASPECT_TOL` | Deferred to LM-058 and LM-071 (it needs scans from the reference phone); §5 is their input |
| R-CP-18, R-CP-19 (orientation at step 1 and at k ≥ 2) | §4 (`pageOrientation`, the attempt's `orientation`) |
| R-CP-20 (resampling, output size) | §1 output column; matches AC-CP-24 |
| R-CP-24, R-EV-53 (`paper: { id, shortMm, longMm }` passed to `evaluateStep`) | §4 |
| R-CP-29 (`paper`, `pageOrientation` fields) | §4 |
| R-CP-32, R-CP-33 (`setPaper` only in `created`, no pending) | §4 |
| R-CP-34 (restart keeps the paper, clears the orientation) | §4 |
| R-CP-37, ADR-0006 §4 (`paperDefault` setting) | §3 (the id only) |
| R-CP-51, R-PV-16 (delete all removes the default) | §3 (the region is read again when S-02 returns as the root, R-PR-65) |
| R-CP-39 (`setPaper` and `restart` are each one transaction) | §4; unchanged by this ADR, built in LM-073 |
| R-CP-17 table, `capture.page.shape` and `capture.page.shapeLocked` (`{paper}`) | `{paper}` is the drawing's stored paper, shown by its `product.paper.*` name (§1, §4); which message applies follows the lock of §4 (`created` or not) |
| §18 item 5 (spike: scanner aspect error, sketch-pad pages) | §5 gives LM-058 the pairwise distances; sketch-pad sizes in §1 |
| AC-CP-10 (`setPaper` allowed in `created`, refused after the first pass) | §4 |
| AC-CP-15 (restart: `pageOrientation` null, `paper` kept and changeable) | §4 |
| AC-CP-27 (`PAGE_SHAPE` for a page whose aspect is off by 25 %, and for a near-square page) | `r_paper` from §1; the threshold is still provisional (§5) |
| R-CP-62 (`RegionAdapter`) | §3 |
| R-CP-63 (`pageSizeFor`, `defaultPaperFor`) | §1, §3; the code is deferred to LM-021 |
| §17 `LETTER_REGIONS` | §2 (CLDR 49, 14 codes) |
| §18 item 2 (the paper-size ADR) | This ADR |
| AC-CP-24 | §1 (all five values match) |
| AC-CP-36 (US, CA → Letter; DE, BR → A4; then the last choice) | §2, §3 |
| AC-CP-37 (the stored Letter wins over an A4 default) | §4 |
| AC-CP-48 (sketch-pad pages) | §1 sizes; spiral edge in Consequences; measured by LM-058 |
| EQ-16 ("picked once, default by locale, changeable per drawing") | §3: "locale" is narrowed to the device region, as capture R-CP-13 says |
| R-EV-55 (snapped to the known paper size; 1600 px; fixed at step 1; stored in the reference) | §1, §4 |
| R-EV-55 ("or from camera intrinsics if capture can use them") | Not used: the scanner returns neither corners nor intrinsics (R-CP-16); the size always comes from the user's choice |
| R-EV-55 ("a sketchbook size the user picks") | §1: the two sketch-pad sizes of PQ-8 |
| R-EV-18 (the reference stores the page size and paper size) | §4; the format is deferred to LM-026 |
| R-EV-37 `{size}` ("about 3.5 cm on A4 or Letter") | §1 last column (33.6 and 34.5 mm); the unit and format are deferred to LM-003 (translation layer) |
| R-EV-53 (a page size other than the reference's, apart from a swap, throws) | §4 (size and orientation locked) |
| Evaluation §19 item 3 | This ADR |
| Privacy §12 row 15 (paper in the record) | §4 |
| Privacy §12 row 19 (paper default setting) | §3 |
| Privacy §12 row 22 (device region read when needed, not stored) | §3 |
| R-PR-17, R-PR-18, AC-PR-2 (S-02 page 4 shows the region default; US → Letter, DE → A4) | §3 |
| R-PR-54, AC-PR-29 (read-only `{size}` from the stored paper; `DRAWING_TOO_SMALL` on Letter) | Consequences (current paper; no attempt field added); Letter's `{size}` is 34.5 mm (§1) |
| R-PR-10 (the paper change and S-12 "Continue" disabled until start step 6) | Unchanged; the region read (§3) is not a write. UI in LM-047 and LM-050 |
| R-PR-40, AC-PR-38 (paper line on S-13; "Change" only while `created` with no pending attempt) | §4 lock rule; UI in LM-051 |
| R-PR-48, AC-PR-22 ("Change paper size" only for `capture.page.shape`) | §4 lock rule; UI in LM-052 |
| R-PR-58, AC-PR-32 (restart opens S-12 with the drawing's paper) | §4 (`restart` keeps `paper`); UI in LM-050 and LM-051 |
| R-PR-61, AC-PR-37 (each unfinished drawing opens with its own paper) | §4 (paper per record, never the current default) |
| R-PR-62 (Settings → S-12 in default mode) | §3 (shows the stored default, or the region default if none is valid); UI in LM-056 |
| AC-PR-40 (delete all clears the paper default) | §3 (the region default applies again on S-02) |

## Sources

Facts checked on 2026-12-02. Paraphrased; the territory codes are data.

- Unicode CLDR 49, `supplementalData.xml`, `measurementData/paperSize` (Unicode licence): <https://github.com/unicode-org/cldr/blob/release-49/common/supplemental/supplementalData.xml>; release list: <https://cldr.unicode.org/index/downloads>; JSON edition: <https://github.com/unicode-org/cldr-json/blob/49.0.0/cldr-json/cldr-core/supplemental/measurementData.json>
- ISO 216:2007, *Writing paper and certain classes of printed matter — Trimmed sizes — A and B series*: <https://www.iso.org/standard/36631.html>
- ASME Y14.1-2020, *Drawing Sheet Size and Format* (size A, 8.5 × 11 in): <https://webstore.ansi.org/standards/asme/asmey142020>
- The international inch, 25.4 mm exactly: NIST SP 811, Appendix B: <https://www.nist.gov/pml/special-publication-811>
- Sketch-pad sizes 9 × 12 in and 5.5 × 8.5 in as sold, for example Strathmore 400 Series: <https://www.dickblick.com/products/strathmore-400-series-heavyweight-drawing-pads/>, <https://www.jerrysartarama.com/strathmore-400-drawing-and-sketch-pads>
- Expo Localization, `regionCode` and `languageRegionCode` (SDK 58): <https://docs.expo.dev/versions/latest/sdk/localization/>; Android source (`LocalizationUtils.kt`, `getRegionCode`): <https://github.com/expo/expo/blob/sdk-58/packages/expo-localization/android/src/main/java/expo/modules/localization/LocalizationUtils.kt>; SDK 58 version: <https://github.com/expo/expo/blob/sdk-58/packages/expo/bundledNativeModules.json>
