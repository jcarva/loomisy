---
name: publish
description: Phase 5 of /run-cycle - the release role commits (signed) the code and its cycle evidence, pushes the branch and opens the PR through gh-write. The user merges.
---
# /publish <ID>

1. Preconditions: state `reviewed`; in the worktree, `verify.md` says `Result: PASS` and `review.md` says `Blocking open: 0`.
2. `node harness/scripts/cycle.mjs focus <ID>`.
3. Delegate to `release`: cycle ID, worktree path, issue number, branch. It commits the code **and** `docs/cycles/<ID>/` plus the backlog item, pushes, writes `.claude/state/pr/<ID>.md`, runs `gh-write.mjs pr create … --cycle <ID>` and `cycle.mjs move <ID> in-review --pr <M>`.
4. If gh-write or a git hook blocks, read its problems; fix the cause (text, evidence, push state). Never work around it.
5. Report the PR link to the user. **The user reviews and merges.**
