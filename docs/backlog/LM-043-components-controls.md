# LM-043 — Components: controls, containers and messages

- **Status:** todo
- **Type:** feature
- **Size:** L
- **Depends on:** LM-042
- **Specs:** design-system.md §6 (top app bar, button, icon button, card, list row, radio option list, switch, segmented control, dialog, camera explanation, "How was this checked?" dialog, menu, banner, note, link, section header, empty state, page indicator, progress indicator), R-DS-8, R-DS-9, R-DS-22, §10 (product keys); AC-DS-5, AC-DS-11 (segmented, radio), AC-DS-17, AC-DS-18, AC-DS-21, AC-DS-22; product.md R-PR-10, R-PR-70, R-PR-73, R-PR-74, AC-PR-47, AC-PR-50 (component part)

## Goal

The general components every screen uses, each with roles, labels from translation keys, 48 dp targets and catalogue stories in both themes.

## Scope

**In:** the components listed above with their variants and states; disabled with a reason as hint (R-DS-8, R-PR-10); banner tones (R-DS-9); dialogs with neutral Cancel (R-PR-70); destructive actions with the delete icon; the progress indicator's static state under reduced motion.

**Out:** domain displays (LM-044); the canvas (LM-045).

## Acceptance

- AC-DS-5 (covers AC-PR-47), AC-DS-11 for the segmented control and radio option, AC-DS-18, AC-DS-21, AC-DS-22.
- AC-DS-17 for these components: every listed state has a story in both themes (manual review recorded in `verify.md`).

## Notes

- Uses `product.a11y.back`, the camera-explanation continue key and `product.a11y.onboardingPage` from the text-draft spec PR (see LM-003 Notes). This item adds no new wording.
