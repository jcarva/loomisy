---
name: retro
description: Phase 6 of /run-cycle - after the merge, close the cycle with its metrics in a records worktree, and turn repeated failures into harness changes.
---
# /retro <ID> [--dir <records worktree>]

Usually run by `/sync` for every merged item at once, in one records worktree.

1. Confirm the PR is merged (`gh pr view <M> --json state,mergedAt`) and whether CI passed on the first run (`gh pr checks <M>` / run history).
2. Records worktree (if `/sync` didn't make one): `node harness/scripts/worktree.mjs create chore/record-cycles-<YYYY-MM-DD> --no-install`.
3. `node harness/scripts/cycle.mjs close <ID> --pr <M> --ci-first-try yes|no --human <n> --dir <records worktree>` (`--human` = corrections the user had to make). It writes `docs/cycles/<ID>/state.json`, marks the backlog item done and regenerates `docs/cycle-log.md`.
4. Remove the item's worktree: `node harness/scripts/worktree.mjs remove <branch>`.
5. **Harness change:** if a failure has now happened twice (same hook denial, same review finding, same CI failure), propose an ADR with the change (rule, prompt, hook, check) to the user; it ships as its own `harness/<slug>` PR.
6. The records worktree ships as a `chore: record cycles` PR through the release role (no `--cycle`).
