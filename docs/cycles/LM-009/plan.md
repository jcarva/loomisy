# Plan: LM-009 Decide paper sizes and Letter regions

- Issue: #25 · Branch: `docs/25-adr-paper-size` · Size: S
- Written 2026-12-02 by the architect, against `main` 48fc61c. S item, so no plan gate: the ADR is written in the same pass.

## Scope

Restated from [LM-009](../../backlog/LM-009-adr-paper-size.md). A docs-only item:

- **New** [`docs/adr/0007-paper-sizes.md`](../../adr/0007-paper-sizes.md) (next free number; 0006 is the last one). It records the fixed list of five sizes (PQ-8) with exact millimetres and aspect ratios, `LETTER_REGIONS` from CLDR with the release used, how the device region is read and the fallback, and what is stored per drawing (paper id, short and long mm, orientation) and when it locks. It ends with a traceability table over every paper-size requirement in the specs.
- **`docs/README.md`:** add 0007 to the ADR row. The architect cannot edit it; the lead adds the text given in the summary.

**Not done:** the `defaultPaperFor`, `pageSizeFor` and paper-list code (LM-021); the `RegionAdapter` (LM-047, on `expo-localization` installed by LM-003); `ASPECT_TOL` (LM-058, LM-071); the reference format (LM-026); the unit (cm or in) of evaluation's `{size}` (LM-003's number formatting).

## Approach

1. Read every paper-size requirement: capture R-CP-12, R-CP-13, R-CP-17…R-CP-20, R-CP-24, R-CP-29, R-CP-32…R-CP-34, R-CP-37, R-CP-51, R-CP-62, R-CP-63, §17, §18 item 2, PQ-8, AC-CP-24, AC-CP-36, AC-CP-37, AC-CP-48; evaluation R-EV-18, R-EV-37 (`{size}`), R-EV-53, R-EV-55, §19 item 3, EQ-16; privacy §12 rows 15, 19, 22; product R-PR-17, R-PR-18, R-PR-35, R-PR-54, AC-PR-2.
2. Facts from sources, not memory: the Letter territories from CLDR 49's `supplementalData.xml` (release tag `release-49`, 2026-10-21), cross-checked with `cldr-json` 49.0.0 `measurementData.json`; sizes from ISO 216 and ASME Y14.1 (size A), with the exact inch (25.4 mm); how `expo-localization` computes `regionCode` on Android from its SDK 58 source.
3. Compute the output sizes (R-CP-20) and the pairwise aspect distances (input to `ASPECT_TOL`), and check them against AC-CP-24.

**Rejected in one line each** (details in the ADR): always A4 (wrong default for the US and its neighbours); `measurementSystem` as a proxy (CLDR says Canada, Mexico and others are metric yet use Letter); paper size read from ICU at run time (own native module, differs by OS version, not testable in Node); the language's region (on iOS it differs from the Region setting the user chose).

## Dependencies

None new. The `RegionAdapter` uses `expo-localization` `~58.0.5` (SDK 58 `bundledNativeModules.json`, checked 2026-12-02), MIT, an Expo module (New Architecture). LM-003 installs it for translations. Development build: already the route (ADR-0002).

## Native changes

None. Reading the locale needs no permission and no config plugin entry.

## Files

| File | Change |
|---|---|
| `docs/adr/0007-paper-sizes.md` | New |
| `docs/cycles/LM-009/plan.md` | This plan |
| `docs/README.md` | Lead adds 0007 to the ADR row |

## Risks

- **Wrong paper choice passes `PAGE_SHAPE`.** At `ASPECT_TOL` = 0.15, scanning A4 with Letter chosen (aspect off by 9.3 %) passes and evaluation sees a 9 % one-axis stretch. The spec accepts this ("trusts the paper choice"). The ADR gives LM-058 the pairwise table so it can judge a tighter tolerance.
- **CLDR is coarse.** In Canada and Mexico both sizes are used; one tap fixes it, and the choice is then remembered.
- **Android has no separate region setting.** The region is the country of the first system locale (or MIUI's own region). A user with "English (United Kingdom)" in the US gets A4.
- **CLDR changes:** the constant is updated by hand, with an ADR amendment.

## CI concurrency and ordering

Not applicable (no workflow change).

## Test plan

This item is docs only:
- `npm run harness:validate` passes (internal links resolve).
- By hand: every output size in the ADR matches AC-CP-24 (A4 portrait 1131 × 1600, Letter landscape 1600 × 1236, 9 × 12 in 1200 × 1600, 5.5 × 8.5 in 1600 × 1035), and every requirement in the traceability table exists in the specs as cited.

What the ADR asks of the code items:
- **LM-021 (unit):** the paper list equals the ADR table (ids, mm); `LETTER_REGIONS` equals the 14 CLDR 49 codes; `defaultPaperFor` gives Letter for `US`, `CA`, `PR`, `PH` and lowercase `us`, and A4 for `DE`, `BR`, `GB`, `null`, `''`, `'419'` and `'ZZ'` (AC-CP-36); `pageSizeFor` for all five papers in both orientations (AC-CP-24 plus A5 1128 × 1600).
- **LM-020 (unit):** `loadRecord` rejects a `paper` whose id is unknown or whose mm differ from the table; `setPaper` is refused outside `created` or with a pending attempt; restart keeps `paper` and clears `pageOrientation`.
- **LM-047 (component, E2E):** AC-PR-2 with a fake `RegionAdapter` (US → Letter, DE → A4, `null` → A4); the region is not written to storage.
