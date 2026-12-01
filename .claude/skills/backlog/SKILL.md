---
name: backlog
description: Turn approved specs into ordered, sized backlog items (one file each) with acceptance criteria, shipped as a docs PR. Started by the user only.
disable-model-invocation: true
---
# /backlog [spec areas]

1. Docs worktree: `node harness/scripts/worktree.mjs create docs/backlog-<slug> --no-install`.
2. Delegate to `analyst`: create `docs/backlog/LM-NNN-<slug>.md` items from **approved** specs only (items for unapproved areas carry a `Spec gate` line), in delivery order in `docs/backlog/README.md`, sizes S/M/L (split anything larger than L), with dependencies and spec rule references.
3. Delegate to `architect`: check the order and dependencies against the architecture (foundations first, independent items parallelisable).
4. Present the list to the user (ID, title, size, depends on) and apply their changes.
5. Ship it: the release role opens a `docs: backlog <slug>` PR (no `--cycle`). The user merges.
