# LM-051 — Step view and tips

- **Status:** todo
- **Type:** feature
- **Size:** M
- **Depends on:** LM-049, LM-050
- **Specs:** product.md §7 (R-PR-36…R-PR-44), §8.1 (R-PR-45), R-PR-11, R-PR-12, AC-PR-19, AC-PR-20, AC-PR-38, AC-PR-41, AC-PR-51; capture.md R-CP-12, AC-CP-44; design-system.md R-DS-31

## Goal

S-13, where the user draws: the canvas at the current step, step text, view modes, paper change while allowed, the last-result card and its states; and S-14 tips shown once before the first scan.

## Scope

**In:**
- S-13 layout (R-DS-31) with the canvas of LM-045; progress row; stage titles and instructions in order (R-PR-40); paper "Change" only for `created` without a pending attempt; view mode stored through the write queue (R-PR-38, R-PR-12).
- Actions and menu: "Scan this step" (opens S-14 the first time, then the scanner hand-off of LM-052), "Tips", last-result card, menu with delete and "How the check works" (R-PR-41).
- States: pending, just passed, pending lost, writes disabled, scanner unsupported (R-PR-42); never shows a finished drawing.
- Keep the screen on while S-13 is in front, released on leaving, no wake-lock permission (R-PR-43).
- S-14 with the Tips illustration; "guidance seen" stored when first shown (R-PR-45).

**Out:** scanner, confirm and checking (LM-052); restart from the menu (LM-055).

## Acceptance

- AC-PR-19, AC-PR-20 (covers AC-CP-44), AC-PR-38, AC-PR-41.
- Manual: AC-PR-51 (screen stays on for 10 minutes on S-13, turns off after leaving), and the merged manifest has no `WAKE_LOCK` added by this item, recorded in `verify.md`.

## Notes

- product §17 item 2 asks to verify the keep-screen-on flag needs no permission; checked here on the prebuild output, and on the merged manifest by LM-060.
- **Needs the user:** AC-PR-51 on their phone; the user runs `eas build`.
