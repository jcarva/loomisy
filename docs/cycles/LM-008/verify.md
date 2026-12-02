# Verification: LM-008

Docs-only item. No code and no tests were added; checks are greps and the harness scripts.

## Attempt 1 (2026-12-02)

### Commands

| Command | Result |
|---|---|
| `npm run harness:validate` | pass: 7 agents, 33 rule IDs covered, 127 docs with valid links (V7) |
| `npm run harness:check` | pass: 112 tests, 112 pass, 0 fail; validate-config pass |
| `grep -cF` of the full privacy §12 row 1 sentence in `privacy.md` and in ADR-0006 | 1 and 1 |
| `grep -cF` of the full privacy §12 row 3 sentence in `privacy.md` and in ADR-0006 | 1 and 1 |
| every `R-XX-NN` ID in `plan.md` searched in ADR-0006 | none missing |
| grep ADR-0006 for AI, smart, intelligent, encrypted, permanently (whole word, case-insensitive) | no hits |
| grep ADR-0006 for "encrypt" | 5 hits, all negations or the Android file-based encryption statement (lines 14, 47-48, 194, 196, 225); none claims the app encrypts |

### Criteria map

| Criterion | Check | Result |
|---|---|---|
| ADR is written | `docs/adr/0006-on-device-storage.md` exists with Status, Context, Options considered, Decision, Consequences, plus a Traceability table | pass |
| Linked from `docs/README.md` | ADR row now lists `0006-on-device-storage.md`; `harness:validate` resolves all links | pass |
| ADR-0002 carries a superseded note | status line "Superseded in part" and a struck-through marker on the Storage row, both linking ADR-0006 | pass |
| ADR-0003 carries an amended note | status line "Amended" and markers on Decision bullet 2 and Consequence bullet 2, both linking ADR-0006 | pass |
| Accepted by the user | ADR status is "Proposed" | pending: user (accepted at the PR) |
| Capture §18 item 3 answered or deferred with a reason | Items: library (§1), schema (§4), migrations (§5), invalid gamification state (§7), MMKV settled (§2, §11); reference encoding deferred to LM-026 with a reason (evaluation owns the format; storage keeps opaque bytes). Traceability row 11 | pass |
| Privacy §13 storage row answered | delete-all transaction and clean-up (§10), library-file allow-list (§10; exact names deferred to LM-010, must be read on a device), no app-level encryption and the `expo-secure-store` supersession (§11), §12 rows 1 and 3 applied (§12). Traceability rows 16-19 | pass |
| Every requirement ID of the plan has a traceability row | R-CP-36…44, R-CP-46, §18 item 3, §18 item 4, R-GM-10/31/32, R-PV-11/16/17, §12 rows 1 and 3, §13, R-PR-11, §17 item 5, R-EV-18, R-EV-49: 22 rows, each with a section or a deferral reason | pass |
| ADR-0003 amendment text matches privacy §12 rows 1 and 3 | full-sentence `grep -F` matches in both files (see above) | pass |
| `npm run harness:check` passes | see above | pass |
| Honest wording (C-08) | greps above | pass |

### Notes

- Only the ADR-0003 text in ADR-0006 §12 was compared word for word, as asked. The ADR-0003 inline markers are short pointers to §12, not copies of the replacement text.
- Nothing here needs CI-only checks (no emulator flow, no iOS build).
- Open for the user at the PR: accept ADR-0006 and its markers on ADR-0002 and ADR-0003. The follow-up spec changes listed in ADR-0006 Consequences go to the analyst after acceptance.

Result: PASS
