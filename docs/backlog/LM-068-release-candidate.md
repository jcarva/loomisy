# LM-068 — Release candidate: device QA and first store submission

- **Status:** todo
- **Type:** chore
- **Size:** M
- **Depends on:** LM-060, LM-061, LM-063, LM-066, LM-067, LM-076
- **Specs:** product.md AC-PR-53, AC-PR-59; privacy.md R-PV-36, AC-PV-14, AC-PV-15; gamification.md R-GM-34; [01-context.md](../01-context.md) §1.4 item 6

## Goal

Build the production app through the gated script, check it by hand on a phone, re-check the privacy declarations against what ships, and submit it to a Google Play testing track after the user confirms.

## Scope

**In:** production build via LM-066; manual checks AC-PR-59 (real paper, N = 3, all steps), AC-PR-53 and AC-PV-15 (airplane mode), AC-PV-14 (bytes sent by the app's UID after three scans); R-PV-36 re-check of dependencies against privacy §10; the first `LEVEL_CURVES` entry (R-GM-34); submission to a testing track through the gated script.

**Out:** iOS release (out of v1).

## Acceptance

- AC-PR-53, AC-PR-59, AC-PV-14, AC-PV-15 recorded in `verify.md`.
- `LEVEL_CURVES` holds the released curve and AC-GM-23 passes.
- The user confirmed the submission through the gated script.

## Notes

- **Needs the user:** a real phone, the confirmation for the gated build and submission, and the Play Console.
