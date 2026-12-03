# Review: LM-007

`reviewer` and `security-reviewer` reviewed the first draft of ADR-0009. Each raised one blocking finding:
- **S-1:** the store rule. The user decided it on 2026-12-03: store material uses tier A only.
- **R1:** the LM-012 gate had no measurable criterion.

One fix round applied both, plus the non-blocking findings and the backlog and spec follow-ups. Verify attempt 2 passed. The amended ADR and the construction-spec amendment go to the user for re-acceptance at the PR.

## Findings

| ID | Severity | Category | Location | Scenario | Lead verification | Outcome |
|---|---|---|---|---|---|---|
| S-1 | blocking | content | ADR §4, Consequences | Tier C comes from the same model as tier B and carries the same real-person risk. Yet §4 allowed tier C in public store material, while Consequences said that risk never reaches store material. | Confirmed: the options table gave tier C "as option 2" risk | fixed. User decision: tier A renders only in store material. Tier C needs a later amendment with stronger checks. Both reasons for excluding tier B are stated. |
| R1 | blocking | correctness | ADR §5 (LM-012 gate) | "Detected with usable landmarks" had no measure and no partial outcome, so LM-012 couldn't decide | Confirmed in §5 | fixed: six named gate poses. Pass criterion: face found, L1–L18 derivable, yaw/pitch/roll within 5° after PITCH_OFFSET, AC-19 at 0.05 r (and 0.1 r on c when \|yaw\| ≤ 5°). Three outcomes; the user accepts any fallback. |
| R2 | non-blocking | planning | §5, LM-011, LM-012 | The gate renders come from LM-011, but LM-012 didn't depend on it | — | fixed: LM-012 depends on LM-011's first slice. Blender and MPFB are a "Needs the user" step |
| R3 / R4 | non-blocking | simplification | §1 | The "at least LM-072 grid" meant 90–180 renders in git history; LM-072 needs no images | — | fixed: 11 required renders per head; LM-072 needs no images; JPEG allowed for tier A |
| R5 / R6 | non-blocking | correctness | §2 manifest | Ambiguous pose shape and fields; `c09Check` could hold a real name | — | fixed: JSON example per tier, required/optional column, `estimatedBy`, `c09Check` = GitHub handle or role |
| R7 / S-4 | non-blocking | privacy | §2 metadata | A denylist misses ICC, tIME, APPn, and paths in Blender files | — | fixed: an allowlist of PNG chunks and JPEG markers; no absolute paths or hostnames in render/ text files; no .blend files |
| R8 | non-blocking | correctness | §2 size cap | No fixture tested the downscale path | — | fixed: the AC-CP-3 fixture is about 3000 px |
| R9 / S-5 | non-blocking | security | §3, AC-CP-40 | APK resources are recompressed and renamed, so the hash and path scans miss them | — | fixed: LM-059 scans the JS bundle; LM-060 also scans APK resource names |
| R10 | non-blocking | correctness | §1 tier A | Rotation order was left to LM-011 | — | fixed: construction Appendix A order and signs |
| R11 / S-7 | non-blocking | licence | §1, repo LICENSE | CC0 renders and MIT tier B images sit in an MIT repo without a notice | — | fixed: LM-011 adds a folder licence notice; the script imports MPFB and never copies it |
| R12 | non-blocking | convention | docs/README.md | Same line as ADR-0008 (LM-042) | — | accepted: the lead resolves it at rebase |
| R13 / R14 | non-blocking | convention | plan, ADR header | Files list incomplete; no Related line | — | fixed |
| S-2 | non-blocking | licence | §1 tier B | A refiner or face restorer could bring in other terms | — | fixed: LM-011 checks that the whole pipeline is [schnell] and records the Kaggle licence field |
| S-3 | non-blocking | licence | verify, Sources | Two licences were not re-read | Lead checked the primary pages on 2026-12-03: FLUX.1 [schnell] is Apache-2.0 (GitHub README model table and Hugging Face card, commercial use allowed); MakeHuman Skins 01/02, Eyebrows 01, Eyelashes 01 and Hair 01 are CC0 (asset-packs page, release 2026-02-07); CC-BY packs such as Hair 02/03 are excluded | resolved |
| S-6 | non-blocking | content | Consequences, §2 | Removing a file doesn't purge git history; `c09Check` could hold personal data | — | fixed |
| S-8 | non-blocking | content | §1 prompt filter | A denylist of names misses unlisted people | — | fixed: an allowlist of reviewed terms |
| S-9 / D1–D8 | non-blocking | dod | spec and backlog | Lines left dangling by the decision | — | fixed: domain-construction §10 (amended, user approves at PR), LM-007/011/012/035/059/060/067 and README |

Checked and fine:
- **Exclusions:** StyleGAN/FFHQ, Generated Photos, DigiFace-1M and Face Synthetics, FLAME/BFM, and MetaHuman are all correctly ruled out.
- **Licence text:** no copied text; licences are given by link and paraphrase.
- **Wording:** no C-08 problems.
- **Privacy:** no network path. Fixtures reach devices through adb (R-CP-64).
- **Lint zone:** the existing zone also catches `require()`.

## Summary
Blocking found: 2
Blocking fixed: 2
Blocking waived: 0
Blocking open: 0
Non-blocking: 16
