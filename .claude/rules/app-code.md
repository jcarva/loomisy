---
paths:
  - "src/**"
  - "app/**"
  - "assets/**"
  - ".worktrees/*/src/**"
  - ".worktrees/*/app/**"
  - ".worktrees/*/assets/**"
---
# Rules for Loomisy app code

The repo is public and the app handles photos of faces. These rules are the definition of done.

- **Stack:** Expo (managed, Continuous Native Generation), Expo Router in `app/`, TypeScript strict, the New Architecture. Libraries are installed with `npx expo install` so versions match the SDK.
- **Layers:** `app/` holds routes only; screens and components live in `src/`; pure logic in `src/domain/` (no React, no I/O); native vision libraries behind small adapters in `src/platform/`. Imports go from UI to domain, never the reverse.
- **Privacy (C-07):** photos and face data never leave the phone. No `fetch` or upload carrying them; no analytics, ads or crash-reporting SDK without an ADR. Ask for camera and photo-library permission only when needed, with a clear reason string.
- **Honest wording (C-08):** face landmarks come from an on-device ML model; construction, complexity and scoring are rule-based. Never "AI", "smart" or "intelligent" for them; the match % is a score, not a measure of artistic quality.
- **Public-safe content (C-09):** no real people's faces (test faces are generated, with source and licence recorded); no illustrations copied from Loomis's books; no copied branding (C-10).
- **Design tokens only:** colours, spacing, type and radii come from the design system; no raw values where a token exists. Light and dark themes.
- **i18n:** every user-facing string goes through translation files (English in v1). Locale-aware numbers and dates.
- **Accessibility:** every interactive element has a role and label; touch targets ≥ 44 pt; works with screen readers and large text; no information by colour alone.
- **Performance:** lists use FlashList; heavy image work off the JS thread; no blocking work on render.
- **Tests:** every component gets tests (React Native Testing Library) and a story; screens that form a user flow get a Maestro flow.
- Run `npm run verify` before reporting work as done.
