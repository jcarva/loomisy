# LM-033 — Start sequence, recovery and the check queue

- **Status:** todo
- **Type:** feature
- **Size:** L
- **Depends on:** LM-021, LM-073
- **Specs:** capture.md R-CP-24, R-CP-26, R-CP-27, R-CP-41, R-CP-45 (clean-up at start), R-CP-49; product.md R-PR-10, R-PR-14, R-PR-15, R-PR-20 (service part); gamification.md R-GM-12, R-GM-29; AC-CP-18, AC-CP-19, AC-CP-21, AC-CP-22, AC-CP-49, AC-CP-53, AC-PR-31 (service level), AC-PR-39 (service level)

## Goal

The app-start service and the serial check queue: open, load, clean up, recover pending attempts in order, reconcile awards, and expose a "writes enabled" state and a start-error state with retry.

## Scope

**In:**
- Start steps 1–6 with `STORE_UNAVAILABLE`, quarantine, clean-up only after a successful load, background recovery, `reconcileAwards` (R-CP-26).
- Pending-picker hook between steps 2 and 3 through the picker adapter port (R-PR-20), with a fake adapter.
- Recovery oldest first with `{ reconciling: true }`, `dropPending` and `PENDING_LOST` on any failure (R-CP-27); page decoded from the pending file with header and CRC check (R-CP-24).
- Start-error state and retry of steps 5–6; writes disabled until step 6 succeeds (R-PR-10).
- The serial check queue separate from the write queue; queued checks of deleted drawings skipped silently (R-PR-15, R-CP-41).
- Session state holder for `PENDING_LOST` markers (R-PR-14).

**Out:** screens (LM-047, LM-048); the real evaluator (LM-038).

## Acceptance

- AC-CP-18, AC-CP-19, AC-CP-21, AC-CP-22, AC-CP-49, AC-CP-53.
- AC-PR-31 and AC-PR-39 at service level with fake adapters and a fake slow evaluator.

## Notes

- AC-PR-4…AC-PR-7 (the screens of this behaviour) are LM-047 and LM-048.
