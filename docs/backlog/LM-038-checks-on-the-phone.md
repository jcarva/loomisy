# LM-038 — Running step checks on the phone

- **Status:** todo
- **Type:** feature
- **Size:** M
- **Depends on:** LM-028, LM-030, LM-075 (and LM-039 only if it was pulled in)
- **Specs:** domain-evaluation.md R-EV-48, R-EV-49, R-EV-50…R-EV-52, AC-EV-45, AC-EV-46; capture.md R-CP-24, R-CP-25, R-CP-65; product.md R-PR-2, R-PR-15, R-PR-49, AC-PR-58

## Goal

Wire the real `evaluateStep` into the check queue on the phone, off the UI thread as the image-pipeline ADR says, and measure it.

## Scope

**In:** the check runner: decode the pending file, call `evaluateStep` with the stored construction, steps, paper and reference, and pass the result to `recordResult` (R-CP-24, R-CP-25); the threading choice of LM-030 so the UI stays responsive; timings recorded.

**Out:** a native port (LM-039); result screens (LM-053).

## Acceptance

- An app-service test with a stored pending page from the renderer: the result equals the Node golden result for the same page (R-EV-48, R-CP-65).
- AC-EV-46: a recorded pass stands and an older-version reference is accepted and re-stored at the next pass.
- AC-EV-45 on the reference phone: 20 timed runs, median ≤ 1.5 s, max ≤ 3 s, recorded in `verify.md`.
- AC-PR-58: 10 timed checks on a low-end Android 10 phone if available (otherwise stated as not measured), recorded in `verify.md`.

## Notes

- **Fallback trigger:** if AC-EV-45 fails here and LM-039 was not pulled in, the item says so openly and LM-039 is pulled in.
- Depends on LM-028 (a complete `evaluateStep`); findings and notes (LM-029) change no timing.
- **Needs the user:** the reference phone and, if available, a low-end Android 10 phone with at least 1.7 GB of RAM; the user runs `eas build`.
