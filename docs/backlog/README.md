# Backlog: v1

One file per item, `LM-NNN-<slug>.md` ([ADR-0004](../adr/0004-evidence-in-each-pr.md)). The table lists items in **delivery order**; an item depends only on items above it. IDs are stable, so they are not in numeric order: items split or added on 2026-12-02 got new IDs from LM-070 up. All eight specs are approved (2026-12-01), so no item carries a `Spec gate` line.

## Legend

| Field | Values |
|---|---|
| **Type** | `feature`: app code and its tests (branch `feat/…`). `spike`: a time-boxed experiment on the user's phone, usually ending in an ADR (branch `docs/…`; throwaway code under `spikes/LM-NNN/`, outside the app bundle, or deleted). `adr`: a decision written by the architect, accepted by the user (branch `docs/…`). `chore`: tooling, CI, verification passes, store and user tasks (branch `chore/…`; items marked **lead** change protected paths and go in a `harness/…` harness-only PR; items marked **user** are done by the user). `test-data`: fixtures and test generators (branch `test/…`). |
| **Size** | S ≤ ½ day, M ≈ 1 day, L ≈ 2–3 days. Nothing larger than L. |
| **Status** | `todo` → `in-progress` → `done` (set by `cycle.mjs`); `blocked` when waiting on the user or after two review fix rounds. |
| **Depends on** | Items that must be merged first. "—" means none. |

## Before the first items

- **Text-draft spec PR (not a backlog item; the lead runs it after this backlog, the user approves it).** It adds wording no spec has yet: stage titles (R-ST-4), line names (`nameKey`), `product.a11y.back`, the camera-explanation continue key and `product.a11y.onboardingPage`. It must be merged **before LM-003, LM-014 and LM-016**. After it, LM-003 adds only spec-defined keys and LM-043 adds no wording.
- **Device route (user decision, 2026-12-02):** EAS development builds installed on the user's phone, with JavaScript served from this machine; no Android SDK on WSL2. Agents never run outward-facing EAS commands, so **the user runs `eas build`** for every device item. Merged-manifest and Gradle checks run in CI builds (LM-060). The reference phone is named in LM-010.

## Items in delivery order

| # | ID | Title | Type | Size | Depends on |
|---|---|---|---|---|---|
| 1 | [LM-001](LM-001-app-scaffold.md) | App scaffold and local verify | feature | L | — |
| 2 | [LM-070](LM-070-user-trademark-check.md) | User: store and trademark check for the name Loomisy (**user**) | chore | S | — |
| 3 | [LM-008](LM-008-adr-storage.md) | ADR: on-device storage, with the ADR-0003 retention and backup amendment | adr | M | — |
| 4 | [LM-009](LM-009-adr-paper-size.md) | ADR: paper sizes and Letter regions | adr | S | — |
| 5 | [LM-007](LM-007-adr-test-faces.md) | ADR: test faces source and licence | adr | S | — |
| 6 | [LM-003](LM-003-translations.md) | Translations: setup, approved English texts and text checks | feature | M | LM-001 |
| 7 | [LM-013](LM-013-construction-model-fit.md) | Construction: input checks and model fit | feature | L | LM-001 |
| 8 | [LM-023](LM-023-synthetic-page-renderer.md) | Synthetic page renderer: core | test-data | L | LM-001 |
| 9 | [LM-005](LM-005-ci-app-verify.md) | CI: app verify job and dependency denylist (**lead**) | chore | S | LM-001 |
| 10 | [LM-004](LM-004-design-tokens.md) | Design tokens module | feature | M | LM-001 |
| 11 | [LM-022](LM-022-evaluation-score-core.md) | Evaluation: result types, constants, score and placeOnPage | feature | M | LM-001 |
| 12 | [LM-002](LM-002-spec-lint-rules.md) | Lint rules required by the specs | chore | M | LM-001 |
| 13 | [LM-006](LM-006-ci-native-builds.md) | CI: Android build and iOS cloud build (**lead**) | chore | M | LM-005 |
| 14 | [LM-010](LM-010-spike-scanner.md) | Spike and ADR: ML Kit document scanner (names the reference phone) | spike | L | LM-001 |
| 15 | [LM-011](LM-011-test-face-fixtures.md) | Generated test-face fixtures (first slice: build script and gate images) | test-data | L | LM-007 |
| 16 | [LM-014](LM-014-construction-stages-lines.md) | Construction: stages, lines and output | feature | L | LM-013, LM-003 |
| 17 | [LM-012](LM-012-spike-landmarks.md) | Spike and ADR: face landmark library, with the ADR-0009 §5 gate | spike | L | LM-001, LM-007, LM-011 (first slice), LM-014 |
| 18 | [LM-015](LM-015-construction-step-plan.md) | Construction: step plan | feature | S | LM-014 |
| 19 | [LM-016](LM-016-complexity-rating.md) | Complexity rating | feature | M | LM-013, LM-003 |
| 20 | [LM-017](LM-017-points-and-levels.md) | Points, step multiplier and levels | feature | M | LM-016 |
| 21 | [LM-018](LM-018-streak-and-dates.md) | Streak, local dates and the clock adapter | feature | M | LM-001 |
| 22 | [LM-019](LM-019-gamification-state.md) | Gamification state, awards and reconciliation | feature | M | LM-017, LM-018 |
| 23 | [LM-024](LM-024-evaluation-ink-extraction.md) | Evaluation: ink extraction | feature | L | LM-022, LM-023 |
| 24 | [LM-072](LM-072-renderer-pose-sets.md) | Synthetic page renderer: construct-based pose sets | test-data | M | LM-015, LM-023 |
| 25 | [LM-058](LM-058-spike-real-paper.md) | Spike: early real-paper measurement | spike | M | LM-010, LM-024 |
| 26 | [LM-030](LM-030-spike-image-pipeline.md) | Spike and ADR: image pipeline | spike | L | LM-001, LM-024 |
| 27 | [LM-039](LM-039-native-ink-port.md) | Native ink-extraction port (**conditional**) | feature | L | LM-024, LM-030 |
| 28 | [LM-025](LM-025-evaluation-ball-and-lean.md) | Evaluation: step-1 ball fit and head lean | feature | L | LM-024, LM-072 |
| 29 | [LM-026](LM-026-evaluation-registration.md) | Evaluation: registration and the reference | feature | L | LM-025, LM-058 |
| 30 | [LM-027](LM-027-evaluation-matching.md) | Evaluation: new lines, attribution and coverage | feature | L | LM-026, LM-058 |
| 31 | [LM-028](LM-028-evaluation-evaluate-step.md) | Evaluation: rejections and evaluateStep | feature | L | LM-027 |
| 32 | [LM-029](LM-029-evaluation-findings-robustness.md) | Evaluation: findings, notes and robustness suite | feature | L | LM-028 |
| 33 | [LM-020](LM-020-drawing-record.md) | Drawing record and its state machine | feature | M | LM-015, LM-016, LM-017, LM-022 |
| 34 | [LM-021](LM-021-capture-pure-functions.md) | Capture pure functions: paper, orientation, page checks, pending file, clean-up plan | feature | L | LM-009, LM-020 |
| 35 | [LM-031](LM-031-storage-foundation.md) | Storage foundation: database, file store, write queue and settings | feature | L | LM-001, LM-008 |
| 36 | [LM-040](LM-040-android-privacy-hardening.md) | Android privacy hardening: backups, recents, logs and prebuild checks | feature | M | LM-002, LM-010 |
| 37 | [LM-032](LM-032-drawing-transactions.md) | Drawing and gamification tables: create, submit, record result | feature | L | LM-019, LM-020, LM-031, LM-040 |
| 38 | [LM-073](LM-073-drawing-transactions-restart.md) | Drawing transactions: drop pending, restart, paper | feature | M | LM-032 |
| 39 | [LM-033](LM-033-start-sequence-recovery.md) | Start sequence, recovery and the check queue | feature | L | LM-021, LM-073 |
| 40 | [LM-034](LM-034-delete-and-delete-all.md) | Delete a drawing and delete all data | feature | M | LM-033 |
| 41 | [LM-035](LM-035-landmark-adapter.md) | Landmark adapter | feature | L | LM-011, LM-012, LM-014 |
| 42 | [LM-036](LM-036-face-photo-flow.md) | Face photo flow and drawing creation | feature | L | LM-016, LM-017, LM-030, LM-032, LM-035, LM-040 |
| 43 | [LM-074](LM-074-redraw-service.md) | Draw the same face again (service) | feature | S | LM-036 |
| 44 | [LM-037](LM-037-scanner-and-step-photos.md) | Page scanner adapter and availability probe | feature | M | LM-010, LM-033 |
| 45 | [LM-075](LM-075-step-photo-processing.md) | Step-photo processing: checks, orientation, resampling, submit | feature | L | LM-021, LM-030, LM-037 |
| 46 | [LM-038](LM-038-checks-on-the-phone.md) | Running step checks on the phone | feature | M | LM-028, LM-030, LM-075 (+ LM-039 if pulled in) |
| 47 | [LM-042](LM-042-design-system-foundation.md) | Design-system foundation: theme, fonts, icons, system bars, motion and catalogue | feature | L | LM-003, LM-004 |
| 48 | [LM-043](LM-043-components-controls.md) | Components: controls, containers and messages | feature | L | LM-042 |
| 49 | [LM-044](LM-044-components-displays.md) | Components: progress, results and game displays | feature | M | LM-042 |
| 50 | [LM-045](LM-045-sketch-canvas.md) | Sketch canvas, legend and memory-only face image | feature | L | LM-015, LM-042 |
| 51 | [LM-041](LM-041-adr-construction-constants.md) | ADR: construction and complexity constants tuned on reference faces | adr | M | LM-016, LM-035, LM-045 |
| 52 | [LM-046](LM-046-illustrations-and-icon.md) | Original illustrations, app icon and name lockup | feature | M | LM-015, LM-042, LM-070 |
| 53 | [LM-047](LM-047-app-shell-and-first-run.md) | App shell, start screen and first run | feature | L | LM-033, LM-043, LM-046 |
| 54 | [LM-048](LM-048-home-and-progress.md) | Home and progress screens | feature | M | LM-019, LM-044, LM-047 |
| 55 | [LM-049](LM-049-drawings-and-detail.md) | Drawings list, drawing detail and delete | feature | M | LM-034, LM-045, LM-048 |
| 56 | [LM-050](LM-050-new-drawing-flow.md) | New drawing flow: face source to paper size | feature | L | LM-036, LM-037, LM-045, LM-048 |
| 57 | [LM-051](LM-051-step-view-and-tips.md) | Step view and tips | feature | M | LM-049, LM-050 |
| 58 | [LM-052](LM-052-scan-confirm-checking.md) | Scan, confirm and checking screens | feature | M | LM-038, LM-051 |
| 59 | [LM-053](LM-053-result-screen.md) | Result screen, live and read-only | feature | M | LM-029, LM-052 |
| 60 | [LM-054](LM-054-target-overlay.md) | Target overlay on the scanned page | feature | M | LM-045, LM-053 |
| 61 | [LM-055](LM-055-finish-restart-redraw.md) | Finish, restart, redraw and late results | feature | M | LM-049, LM-050, LM-053, LM-074 |
| 62 | [LM-056](LM-056-settings-and-info.md) | Settings and information screens | feature | M | LM-022, LM-034, LM-047, LM-050, LM-051 |
| 63 | [LM-057](LM-057-open-source-notices.md) | Open-source notices | feature | M | LM-035, LM-037, LM-056 |
| 64 | [LM-071](LM-071-spike-real-paper-final.md) | Spike and ADR: real-paper constants on the device | spike | L | LM-038, LM-075 |
| 65 | [LM-063](LM-063-calibration-adr.md) | Calibration drawings and pass-mark ADR | adr | L | LM-041, LM-052, LM-071 |
| 66 | [LM-059](LM-059-e2e-fixture-profile.md) | E2E: fixture build profile and Maestro flows | feature | L | LM-055, LM-056 |
| 67 | [LM-060](LM-060-ci-e2e-and-release-checks.md) | CI: E2E on the emulator, merged-manifest and Gradle checks (**lead**) | chore | M | LM-006, LM-040, LM-057, LM-059 |
| 68 | [LM-061](LM-061-accessibility-pass.md) | Accessibility and large-screen verification pass | chore | M | LM-054, LM-055, LM-056 |
| 69 | [LM-062](LM-062-ios-build-route.md) | iOS build route: VisionKit scanning and landmarks on iOS | feature | M | LM-006, LM-035, LM-037 |
| 70 | [LM-064](LM-064-privacy-policy-page.md) | Privacy policy page | chore | S | LM-001 |
| 71 | [LM-076](LM-076-ci-policy-link-check.md) | CI: privacy-policy link check (**lead**) | chore | S | LM-005, LM-064 |
| 72 | [LM-065](LM-065-adr-age-laws.md) | ADR: US state app-store age laws | adr | S | — |
| 73 | [LM-066](LM-066-gated-eas-script.md) | Harness: gated production build and store submission (**lead**) | chore | S | LM-006 |
| 74 | [LM-067](LM-067-store-listing.md) | Store listing and Play Console declarations | chore | M | LM-046, LM-061, LM-064, LM-065, LM-070 |
| 75 | [LM-068](LM-068-release-candidate.md) | Release candidate: device QA and first store submission | chore | M | LM-060, LM-061, LM-063, LM-066, LM-067, LM-076 |
| 76 | [LM-069](LM-069-ios-privacy-items.md) | iOS privacy items (when iOS ships; **after v1**) | feature | M | LM-062 |

76 items: 51 feature, 11 chore, 6 adr, 5 spike, 3 test-data. LM-039 runs only if the LM-030 ADR (or LM-038's fallback trigger) requires it; LM-069 is after v1.

**Split or added on 2026-12-02:** LM-023 → LM-023 (core) + LM-072 (pose sets); LM-032 → LM-032 (create, submit, record result) + LM-073 (drop pending, restart, paper); LM-036 → LM-036 + LM-074 (redraw); LM-037 → LM-037 (adapter and probe) + LM-075 (page processing and the one debug-only page export); LM-058 → LM-058 (early measurement) + LM-071 (device timing and final constants ADR); LM-064 → LM-064 (page) + LM-076 (lead link check); new LM-070 (user trademark check).

## Dependency sketch

```
Now:  LM-001 scaffold · LM-070 trademark (user) · LM-008 storage ADR · LM-009 paper ADR · LM-007 faces ADR
      text-draft spec PR (lead + user) ── before LM-003, LM-014, LM-016

A  construction/scoring:  LM-013 ─ LM-014 ─ LM-015 ─┬─ LM-072 pose sets
                          LM-013 ─ LM-016 ─ LM-017 ─┤
                          LM-022 ───────────────────┴─ LM-020 record ─ LM-021 capture fns (+LM-009)
B  streak:                LM-018 ─ LM-019 (+LM-017)
C  evaluation:            LM-022 + LM-023 core ─ LM-024 ink ─┬─ LM-025 ball (+LM-072) ─ LM-026 reg. ─ LM-027 match ─ LM-028 evaluateStep ─ LM-029 findings
                                                            ├─ LM-058 early paper (+LM-010) ──┘ (gates LM-026, LM-027)
                                                            └─ LM-030 image spike ─ LM-039 port (conditional)
Spikes:   LM-010 scanner (reference phone) · LM-007 ─ LM-011 slice 1 ─ LM-012 landmarks (+LM-014) ─ LM-035 adapter (+LM-011 full set)
Storage:  LM-008 ─ LM-031 ─ LM-032 (+LM-019, LM-020, LM-040) ─ LM-073 ─ LM-033 start (+LM-021) ─ LM-034 delete
Capture:  LM-035 + LM-032 + LM-030 + LM-040 ─ LM-036 face flow ─ LM-074 redraw
          LM-010 + LM-033 ─ LM-037 scanner/probe ─ LM-075 processing (+LM-021, LM-030) ─ LM-038 checks (+LM-028)
UI base:  LM-003 + LM-004 ─ LM-042 ─ LM-043, LM-044, LM-045, LM-046 (+LM-070) ;  LM-045 + LM-035 ─ LM-041 constants ADR
Screens:  LM-047 ─ LM-048 ─ (LM-049 ∥ LM-050) ─ LM-051 ─ LM-052 (+LM-038) ─ LM-053 (+LM-029) ─ (LM-054 ∥ LM-055 +LM-074)
          LM-056 ─ LM-057 notices
Late:     LM-038 + LM-075 ─ LM-071 final paper ADR ─ LM-063 calibration (+LM-041, LM-052)
          LM-059 E2E ─ LM-060 CI E2E ; LM-061 a11y ; LM-064 policy ─ LM-076 ; LM-065 ; LM-066 ; LM-067 store ─ LM-068 release
```

**Notes on the order.** LM-030 waits for LM-024 because it times the real TypeScript reference on the phone; LM-025…LM-029 do not wait for LM-030. LM-036 waits for LM-030 because the image route for face normalisation comes from that ADR. The longest chains are evaluation (LM-023 → LM-024 → LM-058 (user) → LM-026 → … → LM-028) and storage (LM-031 → LM-032 → LM-073 → LM-033 → LM-037 → LM-075), which meet at LM-038 and then run through LM-052 → LM-053 → LM-055 → LM-059 → LM-060 → LM-068.

## Parallel groups

The WIP limit is **3 open PRs**, docs PRs included. In practice the pace is set by **plan approvals** (the user approves every M or L plan), not by the PR limit: batch plan approvals per stream.

| When | Items |
|---|---|
| **Now** | LM-001, LM-008, LM-009. User tasks in parallel: create the Expo account and EAS project, the trademark check (LM-070), approve the text-draft spec PR. |
| **After LM-001** | LM-003, LM-013, LM-023 (renderer core); then LM-005, LM-004, LM-022, the rest of LM-002. |
| **Spikes, as early as slots allow** | LM-010 first (names the reference phone); LM-012 right after LM-011's first slice (the rest of LM-011 in parallel); LM-058 after LM-010 and LM-024; LM-030 after LM-024. |
| **Priority streams** | A (LM-014 → LM-015 → LM-016 → LM-017 → LM-020 → LM-021, LM-072) and C (LM-024 → LM-025 → … → LM-029). |
| **When PRs close** | B (LM-018 → LM-019) and storage (LM-031 → LM-040 → LM-032 → LM-073 → LM-033 → LM-034); LM-006. |
| **UI base, after LM-058** | LM-042 → LM-043, LM-044, LM-045, LM-046. |
| **Integration** | LM-035 → LM-036 → LM-074; LM-037 → LM-075 → LM-038; LM-041. |
| **Screens** | LM-047 → LM-048 → (LM-049 ∥ LM-050) → LM-051 → LM-052 → LM-053 → (LM-054 ∥ LM-055); LM-056 → LM-057; LM-062. |
| **Late and release** | LM-071 → LM-063; LM-059 → LM-060; LM-061; LM-064 → LM-076; LM-065 (close to submission); LM-066; LM-067 → LM-068. |

## Items needing the user

| When | Item | What the user provides or does |
|---|---|---|
| Now | — | A free Expo account and the EAS project, **before the first device item** (LM-001's device check, LM-010); later the Expo token as a GitHub secret (LM-006, P-15) |
| Now | (spec PR) | Approve the text-draft spec PR (stage titles, line names, three product keys); LM-003 then adds only spec-defined keys |
| Now | LM-070 | Store and trademark check for the name Loomisy |
| Optional | LM-007 | Their own face source, if any: an optional open slot ([ADR-0009](../adr/0009-test-faces.md) §6), added by an ADR amendment; nothing waits for it |
| Tools | LM-011 | Blender ≥ 4.2 and MPFB 2, if the tier A renders must be made on their machine |
| Decisions | LM-012 | Accept the ADR-0009 §5 fallback if the gate fails or passes only in part |
| Every device item | LM-001, LM-010, LM-012, LM-018, LM-030, LM-035…LM-042, LM-048, LM-050, LM-051, LM-055, LM-058, LM-061, LM-071, LM-063 | Run `eas build` and install on their phone (agents never run outward-facing EAS commands) |
| Spikes | LM-010, LM-012, LM-030 | The reference phone (named in LM-010) for the spike runs |
| Device checks | LM-018 | V-1/V-2 (time zone and DST) on their phone |
| | LM-035, LM-036, LM-037, LM-075, LM-038, LM-039 | Manual checks and timing on the reference phone; a low-end Android 10 phone for AC-PR-58 if available |
| | LM-040 | AC-PV-16 (recents card) and AC-PV-4 (backups) on their phone |
| | LM-042 | The reduce-motion change event and the theme switch on their Android phone |
| | LM-048 | AC-GM-30 with the clock set by hand |
| | LM-050 | AC-GM-28 and AC-CP-38 on their phone |
| | LM-051 | AC-PR-51 (screen stays on) |
| | LM-055 | AC-GM-29 on their phone |
| | LM-061 | TalkBack, Accessibility Scanner and largest text size on their phone |
| Decisions | LM-041 | Review the sketch over each fixture on the phone; order the faces by difficulty |
| | LM-046 | Approve the illustrations and icon direction |
| Real paper | LM-058 | Draw one sheet, scan it 10 times plus the capture scans; `adb pull` the scans |
| | LM-071 | Real-paper scans for device timing and final constants |
| | LM-063 | 3–5 calibration drawings, scanned per attempt, with labels (P-12) |
| CI | LM-005, LM-006, LM-060 | Add required checks in branch protection |
| Release | LM-064 | Create the dedicated privacy email (VQ-5) and enable GitHub Pages for the dedicated folder (VQ-4) |
| | LM-065 | Accept the age-law outcome at submission time (VQ-9) |
| | LM-067 | Play Console account and forms; screenshot approval |
| | LM-068 | Confirm the gated production build and store submission; real-phone QA |
| After v1 | LM-069 | An iPhone for the manual check |

Every PR is merged by the user and every M or L plan is approved by the user (CLAUDE.md gates); those are not repeated above.

## Not placed (later or out of v1)

- Manual-corners fallback for phones without the scanner (capture PQ-9): a later item.
- Removing the `INTERNET` permission from release builds (privacy VQ-1): an optional later spike.
- Loomis-style feature forms (construction OQ-10), harder angles, bodies: out of v1.
