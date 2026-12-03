# Verification: LM-007

<!-- tester: commands, results and counts per attempt; the last line is the verdict -->

Tester, 2026-12-03. Worktree `docs/49-adr-test-faces`, uncommitted. Docs-only item: no production code, no tests and no images changed. Nothing here needs CI-only checks (no emulator, no cloud build).

## Attempt 1

### Commands

| Command | Result |
|---|---|
| `npm run harness:validate` | pass: 7 agents, 35 rule IDs covered by tests, 163 docs with valid links (includes the new ADR and the README link) |
| `npm run harness:check` (harness tests + validate) | pass: 119 harness tests, 0 failed, then validate-config as above |
| `npm run verify` | not run: `node_modules` is not installed in the worktree, and the item changes only `docs/` and `*.md`, which Prettier ignores (plan, Test plan). Typecheck, lint, jest and export do not see these files. CI `harness` and `pr-check` cover it. |
| `git status` | only `docs/README.md`, `docs/backlog/LM-007-adr-test-faces.md`, `docs/adr/0009-test-faces.md`, `docs/cycles/LM-007/*`; no non-Markdown file added |

### Criteria map

| Criterion | Check | Result |
|---|---|---|
| ADR has Status / Context / Options considered / Decision / Consequences | Read `docs/adr/0009-test-faces.md`: all five headings present (Status as the first bullet; Traceability and Sources added) | pass |
| Linked from `docs/README.md` | ADR row now lists `[0009](adr/0009-test-faces.md) test faces`; `harness:validate` checks the link | pass |
| Accepted by the user | Status line: "Accepted (user, 2026-12-03)"; plan "Approval" records it | pass (relayed by the lead; the tester cannot confirm it independently) |
| Scope: source and licence | Options table (11 options), Decision §1 tiers A, B, C | pass |
| Scope: per-file record, metadata stripped | Decision §2 (field table, `sources.json`, EXIF/XMP/IPTC/PNG chunk rules, AC-CP-3 exception) | pass |
| Scope: pose coverage at +-45 yaw, +-20 pitch | Decision §1 "Answer to construction §10" (rendered tier A grid), §5 gate and fallback | pass |
| Scope: location and exclusion from production (R-CP-64) | Decision §3 (`test/fixtures/faces/`, no import from `src/` or `app/`, `fixture` profile via adb, AC-CP-40 hash scan) | pass |
| Scope: store use (R-PV-27) | Decision §4 (tier A or C only, no attribution) | pass |
| Licence terms linked and paraphrased, not copied | Sources section links every licence; text is paraphrase, no quoted licence passages | pass |
| No images, no local paths or personal data | No non-Markdown file in the change; grep of the ADR for `/home`, `/Users`, user names and e-mail patterns: no match | pass |
| Out of scope respected (no fixture files) | No fixture files added | pass |

### Spot-check of cited URLs (2026-12-03)

| URL | Result |
|---|---|
| SFHQ-T2I `LICENSE.txt` (github.com) | HTTP 200; raw text is the MIT licence, "Copyright (c) 2024 David Beniaguev": matches the ADR |
| MPFB 2 `LICENSE.ASSETS.md` (github.com) | HTTP 200; raw text is CC0 1.0 Universal: matches the ADR |
| FLUX.1 [schnell] model card (huggingface.co) | HTTP 200 on the page; the raw README is gated (login required), so the Apache-2.0 claim was not re-read by the tester |
| US Copyright Office newsnet 2025/1060 | HTTP 200 (reachable); content not read |

### Notes (not blocking)

- The ADR's own caveats stand: the Blender and MetaHuman pages refused automated access when the author checked them.
- Spot-check of the Apache-2.0 statement for FLUX.1 [schnell] needs a logged-in browser; the GitHub repo link in the same bullet is the other source.

Result: PASS

## Attempt 2 (after fix round 1)

Change checked: the amended ADR-0009 (store material tier A only, measurable §5 gate, manifest per tier, metadata allowlist), the dated status note and §10 text in `docs/specs/domain-construction.md`, backlog items LM-007/011/012/035/059/060/067, and `docs/backlog/README.md`. Docs only; no code, so no app tests apply.

### Commands

| Command | Result |
|---|---|
| `npm run harness:check` | pass: 119 tests, 0 fail |
| `npm run harness:validate` | pass: 7 agents, 35 rule IDs covered, 163 docs with valid links |
| Scratchpad script over the whole backlog table | pass (below) |
| `node` `JSON.parse` of the ADR §2 example block | pass (below) |

### Criteria map

| Check | How | Result |
|---|---|---|
| Doc links | `harness:validate`, 163 docs | pass |
| ADR sections | Headings: Status (first bullet), Context, Options considered, Decision (§1 to §6), Consequences, plus Traceability and Sources | pass |
| §2 JSON examples valid | Extracted the one `json` fence (ADR lines 108 to 165, 3 entries) and parsed with node (`jq` is not installed). The hash is shortened to `3f1c…` inside a string, so still valid JSON | pass |
| Delivery order | Script parsed all 76 rows: numbering is 1..76 without gaps, every dependency in "Depends on" exists and sits above its item, every `LM-*.md` file is in the table, and each row's dependencies equal the "Depends on" line in its item file | pass (0 problems) |
| No copied licence text | grep for MIT, Apache and warranty boilerplate in the ADR and backlog: no match | pass |
| No local paths or personal data | grep for `/home/`, `/Users/`, `C:\`, e-mail patterns, user names in the ADR, verify.md and the changed backlog items: only match is ADR line 176, the rule that lists such paths as forbidden (not a leak) | pass |
| Gate poses agree | ADR §5 table, LM-011 first-slice line 26 and LM-012 line 19 list the same six: (0,0,0), (+45,+20,0), (-45,-20,0), (+45,0,0), (0,-20,0), (0,0,+20). All six belong to LM-011's required 11-render set. Pass thresholds also match (5 degrees after `PITCH_OFFSET`, AC-19 0.05 r) | pass |
| Spec note | `domain-construction.md` status line and §10 (line 410) point to ADR-0009 §1 and §5; no other lines changed | pass |

### Notes

- Only CI can confirm the PR checks; nothing here needs an emulator or cloud build.
- The user's acceptance of the ADR was relayed by the lead; the tester cannot confirm it independently.

Result: PASS
