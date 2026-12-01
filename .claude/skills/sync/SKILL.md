---
name: sync
description: Reconcile with GitHub - refresh the main checkout, close merged cycles in one records PR, investigate closed ones, list stale worktrees. Started by the user only.
disable-model-invocation: true
---
# /sync

1. Refresh the main checkout: `git fetch -q origin && git merge --ff-only origin/main`.
2. `node harness/scripts/cycle.mjs list` → cycles in `in-review`. For each, `gh pr view <M> --json state,mergedAt`:
   - merged → collect for step 3;
   - closed without merge → report to the user and ask: re-plan, drop, or move to blocked;
   - open → leave it.
3. If any merged: create one records worktree (`worktree.mjs create chore/record-cycles-<YYYY-MM-DD> --no-install`) and run `/retro <ID> --dir <it>` for each. Then have the release role open the `chore: record cycles` PR. The user merges it.
4. `node harness/scripts/worktree.mjs list` → report worktrees without an active cycle or open PR.
