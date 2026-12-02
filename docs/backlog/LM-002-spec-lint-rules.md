# LM-002 — Lint rules required by the specs

- **Status:** todo
- **Type:** chore
- **Size:** M
- **Depends on:** LM-001
- **Specs:** product.md R-PR-67, AC-PR-55; design-system.md R-DS-26, R-DS-40, AC-DS-7 (static part), AC-DS-8 (static part), AC-DS-16; privacy.md R-PV-2, R-PV-9, R-PV-12, AC-PV-1, AC-PV-17, AC-PV-21 (lint part); capture.md AC-CP-32

## Goal

Turn every "static check" or "lint rule" the specs ask for into ESLint rules that run in `npm run verify`, so later items cannot break them by accident.

## Scope

**In:**
- No string literals in JSX text or in `accessibilityLabel`, `accessibilityHint` and similar props outside translation files (AC-PR-55).
- No colour literals (hex, `rgb()`, `rgba()`, named colours, Skia `color` props) and no numeric `fontSize` outside the tokens module and tests (AC-DS-16, R-DS-40).
- No `allowFontScaling={false}`, no `maxFontSizeMultiplier`, no numeric `height` in component styles outside an allow-list (AC-DS-8).
- No `ReduceMotion.System` and no `useReducedMotion` (AC-DS-7).
- No `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`, no network library imports, no `http(s)` URIs in asset sources; URLs only in the named privacy-policy and repository constants (AC-PV-1, AC-CP-32).
- No media-library, sharing or clipboard-image modules (AC-PV-17, R-PV-9).
- No `console.*` in app code except through the app logger (AC-PV-21 lint part; stripping from the release bundle is LM-040).

**Out:** the domain-purity rule (LM-001); the dependency denylist (LM-005); manifest checks (LM-040); route allow-list (LM-047).

## Acceptance

- Each rule has a fixture file that the rule rejects and one that it accepts, run as tests in `npm run verify` (same "blocked and allowed" pattern as the harness guards).
- `npm run verify` passes on the scaffold.

## Notes

- The allow-lists (tokens module path, canvas and icon sizes, URL constants) are named in the plan.
- The architect decides whether the logger lives in this item or in LM-040; the lint rule lands here either way.
