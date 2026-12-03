# Review: LM-024

`reviewer` and `security-reviewer` reviewed the first implementation.
- **Blocking finding:** the reviewer raised one, R1. It sat in the AC-EV-25 (c) test and the amended spec text, not in the pipeline. The user decided the fix on 2026-12-02: narrow the joint zone.
- **Fix round 1:** fixed R1 and every non-blocking finding except R10. R10 is tracked to LM-058.
- **Verification:** attempt 2 passed.

## Findings

| ID | Severity | Category | Location | Scenario | Lead verification | Outcome |
|---|---|---|---|---|---|---|
| R1 | blocking | dod | `fixtures.stage.test.ts` patch-join-a4 (c); spec AC-EV-25 (c) | The joint zone included the joining stroke's whole footprint. The test skipped those pixels and then counted removed joining-stroke pixels only among them, so the count was always 0: removing the whole joining stroke would still pass | Confirmed in the test: `inZone` covers the stroke footprint, and `joinRemoved` counts only within the same distance | fixed. User decision: the joint zone is only the disc of `WIDE_FLOOR_FRAC` × short side px at the attachment point, in both the spec and the test. The test also checks that the joining stroke has ink outside the disc (42 px). The tester confirmed it fails when the joining stroke is removed |
| R2 | non-blocking | dod | `wide.test.ts` | The "BigInt reference" repeated `isWide`'s algebra; the equality ties were skipped | — | fixed: independent tie checks for j = 1..70 and an isqrt check; mutating `>` to `>=` fails 3 tests |
| R3 | non-blocking | convention | `fixtures.golden.test.ts` | A pipeline change could regenerate the goldens with only a renderer version bump | — | fixed: if the ink hashes change while the page hash doesn't, `EVALUATION_VERSION` must be bumped (tester confirmed) |
| R4 / S-1 | non-blocking | correctness / security | `sizes.ts` | There was no maximum page size: memory grew with the page, and integer arithmetic overflowed without error on very large pages | — | fixed: a shared `checkSize` (long side ≤ 1600 px per R-EV-55, short side ≥ 100, integers), with a safe-integer assertion; spec §5.2 "Input size" added |
| R5 | non-blocking | correctness | `hysteresis.ts`, `sizes.ts` | The flood fill relies on `border ≥ 1` | — | fixed: `inkSizes` asserts it. The throw path can't be reached through `checkSize`; kept as a defensive check |
| R6 | non-blocking | performance | `wide.ts` | An array was allocated per disc row | — | fixed: a two-pass index loop |
| R7 | non-blocking | performance | `distance.ts`, `extract.ts` | Column-stride pass; extra `notInk` allocation | — | partly fixed: an `invert` option replaces `notInk`. The column-stride rewrite is deferred to LM-030 (Hermes timing) |
| R8 | non-blocking | simplification | `sizes.ts`, `thin.ts` | Size validation was duplicated; a `subarray` line was dead | — | fixed |
| R9 | non-blocking | convention | `ink-scenes.ts` | The border was hard-coded to 23; the hash format was duplicated | — | fixed: the border comes from `inkSizes`; a comment ties the hash format to `pageHash` |
| R10 | non-blocking | dod | `fixtures.stage.test.ts` | The shadow pages had no line-coverage check | The added check failed: line coverage within 3 px is 0.69–1.00 on `lighting-a4` and `hard-shadow-a4`. Shadow plateaus are removed as wide marks and take line pixels with them | tracked to LM-058 (the calibration item). No current criterion covers these pages; the goldens pin today's output |
| S-2 | non-blocking | content | spec references | The Meijster–Roerdink–Hesselink distance transform was not cited | — | fixed: added to the spec's sources |

Checked and fine:
- **Integer pipeline:** checked stage by stage against plan readings 1–18. This covers background, noise, hysteresis, Zhang–Suen, spur pruning, the distance fields (nearest-index tie rule), wide marks and the output order.
- **Goldens:** hashes and stats of synthetic pages only (C-09). They are byte-identical through the fix round.
- **Purity and privacy:** the domain is pure, with no network, storage or logging (C-07).
- **Hygiene:** no new dependencies, no copied code, no paths or personal data. The wording is rule-based (C-08).

## Summary
Blocking found: 1
Blocking fixed: 1
Blocking waived: 0
Blocking open: 0
Non-blocking: 10
