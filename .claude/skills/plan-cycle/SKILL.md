---
name: plan-cycle
description: Phase 1 of /run-cycle - open the GitHub issue, create the item's worktree, start the cycle record and have the architect write the plan for one backlog item.
---
# /plan-cycle <ID>

1. **Issue.** Draft the issue from the backlog item: plain title (no IDs needed), body with Context, Scope, Acceptance criteria, Out of scope. Write it to `.claude/state/pr/<ID>-issue.md` and run
   `node harness/scripts/gh-write.mjs issue create --title "<title>" --body-file .claude/state/pr/<ID>-issue.md`. Note the issue number N.
2. **Worktree.** Branch `<type>/<N>-<slug>` (type from the item): `node harness/scripts/worktree.mjs create <branch>`.
3. **Cycle record.** `node harness/scripts/cycle.mjs start <ID> --issue <N> --branch <branch> --size <S|M|L> --title "<title>"`.
   It refuses gated items, writes the evidence templates into the worktree (`docs/cycles/<ID>/`), sets the item's status there, and focuses usage tracking on this cycle.
4. **Plan.** Delegate to `architect`: "In worktree <path>, write docs/cycles/<ID>/plan.md for <ID> against the current code; the test plan must cover every acceptance criterion."
5. Read the plan. If it misses criteria or widens scope, send it back once with specifics.
6. **Gate (M/L):** present a 5-line summary + risks and wait for approval. S items continue.
