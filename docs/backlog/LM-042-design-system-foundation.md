# LM-042 — Design-system foundation: theme, fonts, icons, system bars, motion and catalogue

- **Status:** todo
- **Type:** feature
- **Size:** L
- **Depends on:** LM-003, LM-004
- **Specs:** design-system.md R-DS-18…R-DS-20, R-DS-25…R-DS-28, R-DS-41…R-DS-45, §10 (first UI item row), DQ-6, DQ-8, DQ-10, AC-DS-7, AC-DS-15 (fonts part), AC-DS-20; product.md R-PR-76, R-PR-78, §17 item 2

## Goal

Everything components need before the first one is built: the theme hook following the system, Lexend fonts, the icon set, edge-to-edge system bars, the one motion hook, and the components catalogue.

## Scope

**In:**
- Theme hook over the tokens; `userInterfaceStyle: "automatic"` and `expo-system-ui` root background; follows system changes at runtime (R-DS-41).
- Lexend static instances via the font config plugin, licence file next to the fonts (R-DS-20, R-DS-43).
- Tabler icons with the rendering decided here, preferring no new native module (DQ-6, R-DS-27, R-DS-43); its licence recorded for the notices.
- Transparent system bars, edge to edge, safe-area insets, bar icon style per theme (R-DS-44); predictive back checked on Android 15+ (R-PR-78).
- The motion hook reading `AccessibilityInfo` and its change event; `ReduceMotion.Always` / `Never` (R-DS-26).
- Storybook for React Native set up for both themes (design-system §6), kept out of the production bundle.

**Out:** the components themselves (LM-043…LM-045).

## Acceptance

- AC-DS-7 (component tests of the motion hook; static check from LM-002; the change event on the user's Android phone).
- AC-DS-15's font part (licence beside font files, no remote font loading).
- A static check: no Storybook code in the production bundle.
- Manual on the user's phone, in `verify.md`: AC-DS-20 on the theme switch and dark start (with a placeholder screen); predictive back and edge-to-edge (Android 15+ if the phone has it, otherwise stated).

## Notes

- **Needs the user:** the manual checks on their phone; the user runs `eas build`.

- First UI item: the architect confirms the system-bar, font and icon choices (design-system §10).
