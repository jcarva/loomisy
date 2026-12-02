# LM-044 — Components: progress, results and game displays

- **Status:** todo
- **Type:** feature
- **Size:** M
- **Depends on:** LM-042
- **Specs:** design-system.md §6 (progress bar, step progress row, score display, outcome chip, findings list, tier chip, points, level and streak displays, shutter, Turn control, page preview, S-16 checking loop), R-DS-3, R-DS-4, R-DS-5, R-DS-29, R-DS-35; AC-DS-11, AC-DS-12, AC-DS-13, AC-DS-19 (glyph part); product.md R-PR-75, AC-PR-48; gamification.md R-GM-39, R-GM-40

## Goal

The domain-specific displays, with original game glyphs and states that never rely on colour alone.

## Scope

**In:** the components above; the original points, level and streak glyphs with streak states including "unknown" (R-DS-29, R-GM-30); the score as text only (R-DS-4); the neutral tier chip; the Turn control announcing `product.a11y.turned`; the S-16 "line drawing itself around a ball" loop with its static reduced-motion state.

**Out:** screens using them.

## Acceptance

- AC-DS-11 (covers AC-PR-48), AC-DS-12, AC-DS-13; stories for every state in both themes (AC-DS-17 part).
- AC-DS-19's glyph part: manual review of the glyphs against R-DS-5 and R-DS-29, recorded in `verify.md`.

## Notes

- Glyphs are drawn for the project (C-10): no flame, gem, crown, heart or mascot.
