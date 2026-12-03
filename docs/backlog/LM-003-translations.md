# LM-003 — Translations: setup, approved English texts and text checks

- **Status:** done (#22, PR #28)
- **Type:** feature
- **Size:** M
- **Depends on:** LM-001
- **Specs:** [02-product.md](../02-product.md) P-09; product.md R-PR-4, R-PR-67, R-PR-68, AC-PR-54; domain-construction.md R-IN-6, R-ST-4, AC-17; domain-complexity.md R-CX-17, R-CX-19, AC-CX-14; gamification.md R-GM-41, AC-GM-25; domain-evaluation.md R-EV-37, R-EV-45, AC-EV-43; capture.md §6, R-CP-58, R-CP-59, R-CP-60, AC-CP-39; privacy.md R-PV-37, R-PV-42, AC-PV-11 (key part)

## Goal

Set up translations once, put every English text the approved specs define into the English file, and check all text rules in one test suite.

## Scope

**In:**
- i18next with `expo-localization` (ADR-0002 proposal, confirmed in the plan); English only; plural forms (`one` / `other`); locale list formatting for `{lines}` (R-PR-4); a locale number-formatting helper for multipliers and sizes.
- The English file with every spec-defined text, under its namespace (`product.*`, `capture.*`, `construction.*`, `complexity.*`, `gamification.*`, `evaluation.*`, `privacy.*`), including the stage titles, line names and extra product keys added by the text-draft spec PR (see Notes).
- One text-check test applying each spec's rules per namespace: length limits (construction stage texts ≤ 140, complexity and gamification ≤ 100, others ≤ 120), plural forms where a count appears, and the banned-word patterns of R-PR-67, R-CP-60, AC-GM-25, AC-EV-43, R-PV-37 and AC-17.

**Out:** new wording of any kind (only keys a spec defines); using the keys in screens; store listing texts (LM-067).

## Acceptance

- AC-PR-54, AC-CX-14, AC-GM-25, AC-EV-43, AC-CP-39, AC-17 and the key part of AC-PV-11 pass on the English file.
- The text-check test fails when a key exceeds its limit, lacks a plural form or matches a banned pattern (one failing fixture each).

## Notes

- **Prerequisite (not a backlog item):** the lead's text-draft spec PR, approved by the user, adds the stage titles (R-ST-4), line names (`nameKey`), `product.a11y.back`, the camera-explanation continue key and `product.a11y.onboardingPage` to the specs. It must be merged before this item, LM-014 and LM-016.
