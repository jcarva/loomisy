# LM-061 — Accessibility and large-screen verification pass

- **Status:** todo
- **Type:** chore
- **Size:** M
- **Depends on:** LM-054, LM-055, LM-056
- **Specs:** product.md §13 (R-PR-72…R-PR-78), AC-PR-45, AC-PR-50, AC-PR-52; design-system.md AC-DS-6, AC-DS-8 (manual part), AC-DS-17, AC-DS-19, AC-DS-20

## Goal

Check the finished screens together with TalkBack, the largest text size, both themes and a large screen, and fix what the pass finds.

## Scope

**In:** the manual walks of AC-PR-45 and AC-DS-8 (largest font and display size, TalkBack); Accessibility Scanner runs (AC-DS-6); AC-PR-50 sweep of every R-PR-74 control; AC-PR-52 (portrait lock on a phone; usable landscape on a large screen with smallest width ≥ 600 dp, on a tablet the user has or a cloud or CI emulator, the plan decides); AC-DS-17 catalogue review; AC-DS-19 full review; AC-DS-20 on real screens; small fixes found on the way.

**Out:** new features; large fixes become their own items.

## Acceptance

- AC-PR-45, AC-PR-50, AC-PR-52, AC-DS-6, AC-DS-8 (manual part), AC-DS-17, AC-DS-19, AC-DS-20 recorded in `verify.md` with screenshots described in text (no faces other than generated ones).

## Notes

- **Needs the user:** their phone for TalkBack, the Accessibility Scanner and the largest text size; the user runs `eas build`.
