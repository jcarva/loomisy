---
name: implement
description: Phase 2 of /run-cycle - have the implementer build the planned item in its worktree (also used for fix rounds).
---
# /implement <ID>

1. `node harness/scripts/cycle.mjs move <ID> in-progress` (on a fix round this counts the round; if it reports BLOCKED, stop and ask the user).
2. `node harness/scripts/cycle.mjs focus <ID>`.
3. Delegate to `implementer` with: the cycle ID, the worktree path (`worktree.mjs path <branch>`; the branch is in `cycle.mjs show <ID>`), and, for fix rounds, exactly which verify failures or verified review findings to fix.
4. Check its summary: files changed, tests added, verify result. If it reports a blocker, a plan problem or a needed harness change, resolve it with the architect or the user before continuing.
