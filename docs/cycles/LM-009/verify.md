# Verification: LM-009

Docs-only ADR item (issue #25): `docs/adr/0007-paper-sizes.md`, one link in `docs/README.md`, the backlog status line. No production code, so no unit tests apply.

## Attempt 1 (2026-12-02)

### Commands

| Command | Result |
|---|---|
| `npm run harness:validate` | pass: 7 agents, 35 rule IDs covered, 134 docs with valid links |
| `npm run harness:check` | pass: 118 tests, 118 pass, 0 fail (includes validate) |
| Own script (Node) recomputing the paper table | all values match the ADR (below) |
| Script extracting every requirement ID in the ADR traceability table (32 IDs) and searching `docs/specs/` and `docs/02-product.md` | all 32 found (PQ-8 is in capture.md lines 98 and 567) |

### Criteria map

| Criterion | Check | Outcome |
|---|---|---|
| The ADR is written | `docs/adr/0007-paper-sizes.md` exists (§1 list, §2 `LETTER_REGIONS`, §3 region and fallback, §4 stored page size and orientation; scope of LM-009 covered) | pass |
| Linked from `docs/README.md` | ADR row now links 0007; `harness:validate` resolves all links | pass |
| Lists the regions with the CLDR release | §2: CLDR 49 (`release-49`), 14 codes: BZ CA CL CO CR GT US MX NI PA PH PR SV VE | pass (count and format checked; the codes themselves come from CLDR and were not re-fetched, no network check made) |
| Requirement IDs in the traceability table exist in the specs | 32 IDs extracted, each found in the specs or product doc; privacy §12 rows 15, 19, 22 exist and match their cited content | pass |
| Every paper-size requirement in the plan is in the table | the 29 IDs in plan Approach step 1 (R-CP-12/13/17-20/24/29/32-34/37/51/62/63, AC-CP-24/36/37/48, R-EV-18/37/53/55, EQ-16, R-PR-17/18/35/54, AC-PR-2, PQ-8) are all in the table; privacy rows are in the table; §17 and §18 item 2 are in the table | pass |
| Aspect ratios and output pixel sizes correct | recomputed below | pass |
| `npm run harness:check` passes | see Commands | pass |
| Honest wording | no "AI", "smart", "intelligent" or "machine learning" in the ADR; region reading is described as an OS locale lookup, the default as pure and rule-based | pass |
| User acceptance is pending, not passed | ADR Status: "Proposed ... The user accepts it at the PR". The user acceptance is **pending — user (accepted at the PR)**. It is not claimed here and is not a verified criterion. | pending (by design) |

### Recomputed paper table (long ÷ short; short px = round(1600 × short / long))

| id | ratio | unrounded short px | output (portrait) | 0.16 × short mm | inches |
|---|---|---|---|---|---|
| a4 | 1.4143 | 1131.31 | 1131 × 1600 | 33.6 | 8.27 × 11.69 |
| a5 | 1.4189 | 1127.62 | 1128 × 1600 | 23.7 | 5.83 × 8.27 |
| letter | 1.2941 | 1236.36 | 1236 × 1600 (landscape 1600 × 1236) | 34.5 | 8.50 × 11.00 |
| sketch9x12 | 1.3333 | 1200.00 | 1200 × 1600 | 36.6 | 9 × 12 |
| sketch55x85 | 1.5455 | 1035.29 | 1035 × 1600 | 22.4 | 5.5 × 8.5 |

All match the ADR §1, and the AC-CP-24 values (1131 × 1600, 1600 × 1131, 1600 × 1236, 1200 × 1600, 1600 × 1035). No short side is near a .5 boundary. The §5 pairwise matrix (`r_scan / r_paper − 1`) was also recomputed and matches all 20 cells to three decimals. A4 vs A5 differ by 0.33 %, as the ADR says.

### Failures

None.

### Only checkable elsewhere

- The CLDR 49 territory list, the ISO/ASME sizes and the `expo-localization` source claims come from external sources; I checked the internal consistency, not the sources themselves. The reviewer or the user can compare §2 with `supplementalData.xml` at tag `release-49`.
- User acceptance of the ADR happens at the PR.
- No CI-only checks (no Android or iOS flows) for this item.

Result: PASS
