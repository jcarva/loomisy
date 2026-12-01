---
name: run-cycle
description: Deliver one backlog item end to end with the agent team - plan, implement, verify, review, publish a PR, retro. Started by the user only.
disable-model-invocation: true
---
# /run-cycle [ID]

You are the lead. Orchestrate; don't write app code yourself. Follow the phases in order, and **stop at every gate**.

## 0. Preconditions
- `npm run harness:check` is green (the harness itself works).
- `node harness/scripts/setup-repo.mjs --check` reports no drift.
- The main checkout is clean and up to date: `git fetch -q origin && git merge --ff-only origin/main`.
- Read `config/project.json` (WIP limit, fix-round limit, verify command, ID prefix).

## 1. Pick (skip if the user named an ID)
- Count open PRs: `gh pr list --state open --json number,headRefName,author`; bot PRs don't count. If ≥ WIP limit: **stop** and report.
- First `todo` item in `docs/backlog/README.md` order with **no `Spec gate` line**, whose dependencies are `done`, and whose planned files don't overlap any open PR. If none qualifies: stop and say what it waits for.
- **Overlap exemption:** `package.json`, its lockfile and *adding* a new job to a workflow don't count as overlap; they are resolved on rebase. Editing an existing job, or any other shared file, does count.

## 2. Plan → `/plan-cycle <ID>`
Gate: for **M/L** items, show the plan summary and **wait for the user's approval**.

## 3. Implement → `/implement <ID>`

## 4. Verify → `/verify <ID>`
If FAIL: back to `/implement` as a fix round. The script blocks the item after the fix-round limit: then **stop** and ask the user to fix, waive or drop.

## 5. Review → `/review <ID>`
Blocking findings (after you verified them) → fix round, then verify and review again.

## 6. Publish → `/publish <ID>`
Gate: **the user merges**. Never merge, never ask an agent to.

## 7. Retro → `/retro <ID>` after the merge (usually batched by `/sync`).

## 8. Next
If open PRs < WIP limit and another item qualifies and is independent, you may start it in a new worktree. Otherwise stop with a short report: item, PR link, verification summary, findings, anything for the user.

If an item needs a harness or CI change, it doesn't go in the item's PR: open a separate `harness/<slug>` change first (see `/decide`), and wait for the user to merge it.
