# LM-004 — Design tokens module

- **Status:** done (#36, PR #38)
- **Type:** feature
- **Size:** M
- **Depends on:** LM-001
- **Specs:** design-system.md §4, §5 (style C), R-DS-7…R-DS-17, R-DS-21…R-DS-25, R-DS-39, AC-DS-1, AC-DS-2, AC-DS-4, AC-DS-9; product.md R-PR-73, AC-PR-46

## Goal

One typed TypeScript module that holds both themes and every design value, with the contrast and line-style rules checked by unit tests. Pure code, no React.

## Scope

**In:**
- Light and dark themes of style C, typed so both define every colour role (R-DS-7, R-DS-39); pressed and disabled tones (R-DS-8, R-DS-9).
- Type scale, spacing, sizes, radii, elevation, motion durations, sketch widths (R-DS-13, R-DS-17, R-DS-21…R-DS-25).
- The contrast formula and the pair list (R-DS-10…R-DS-12, §5.4).
- `lineStyle(group, role, theme)` returning colour, width and halo (R-DS-13, R-DS-39); the dim layer and overlay values (R-DS-14, R-DS-16).

**Out:** the theme hook, fonts and icons (LM-042); the canvas (LM-045).

## Acceptance

- AC-DS-1 (covers AC-PR-46), AC-DS-2, AC-DS-4, AC-DS-9.
- The module has no React import and passes `npm run verify`.

## Notes

- Values come from design-system §5.2; nothing is re-decided here.
