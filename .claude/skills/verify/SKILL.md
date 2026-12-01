---
name: verify
description: Phase 3 of /run-cycle - the tester independently covers the acceptance criteria, runs the checks and records the verdict in the worktree.
---
# /verify <ID>

1. `node harness/scripts/cycle.mjs focus <ID>`.
2. Delegate to `tester`: cycle ID, worktree path, "map every acceptance criterion to a test, run the verify command, record docs/cycles/<ID>/verify.md in the worktree ending with Result: PASS or Result: FAIL; say what only CI can check".
3. `node harness/scripts/cycle.mjs verify <ID>` (records the attempt for the metrics).
4. PASS → `node harness/scripts/cycle.mjs move <ID> verified`. FAIL → back to `/implement <ID>` as a fix round with the failures.
