# ADR-0004: Cycle evidence ships in each PR; all changes go through worktrees

- **Status:** Accepted (user, 2026-11-30)

## Context

In ai_builder the lead pushed cycle records (plans, verify and review records, the cycle log) straight to the builder's `main`. In one repo, `main` is protected (C-04), so that is no longer possible. Up to 3 cycles run in parallel (WIP limit), so shared files such as one `backlog.md` or one `cycle-log.md` would conflict between PRs.

## Options considered

1. **Evidence in each item's PR.** Code and the record of how it was planned, verified and reviewed are merged together; the reviewer sees both. *Chosen.*
2. **A separate long-lived docs branch.** Keeps PRs small, but evidence drifts from the code it describes.
3. **Evidence outside git** (git-ignored). Nothing to merge, but nothing to show.

## Decision

- **Every change happens in a worktree** under `.worktrees/<branch>/` and lands through a PR. The main checkout only mirrors `main` (plus git-ignored runtime state in `.claude/state/`).
  - Cycle work: `<type>/<#issue>-<slug>` branches, as before.
  - Specs, backlog, ADRs: a `docs/<slug>` branch and PR, opened by the release role.
  - Harness changes: a `harness/<slug>` branch, harness-only PR ([ADR-0001](0001-single-public-repo.md)).
- **Per-cycle evidence** lives in `docs/cycles/LM-NNN/` (`plan.md`, `verify.md`, `review.md`, `state.json`) **inside the item's branch**. The architect, tester and lead write it in the worktree; the release role commits it with the code.
- **Backlog: one file per item**, `docs/backlog/LM-NNN-<slug>.md`, so parallel items never edit the same file. A generated index lists them.
- **IDs stay `LM-NNN`.** Items exist before their GitHub issue; the issue number is recorded in the item file when the cycle starts. IDs no longer need hiding (C-01).
- **Post-merge facts** (merged, CI first try, human corrections, totals) are collected by `/sync` into each cycle's `state.json` and a regenerated `docs/cycle-log.md`, shipped in a batched `chore: record cycles` PR.

## Consequences

- `cycle.mjs`, `gh-write` pre-ship and the role scopes must read and write evidence in the worktree, not the main checkout. Runtime state (focus, token usage) stays in `.claude/state/`.
- Analyst and architect scopes move into worktrees (`.worktrees/*/docs/specs/**`, `.worktrees/*/docs/adr/**`…).
- `docs/cycle-log.md` is generated, so it never conflicts; it is never edited by hand.
- PRs get bigger by a few small markdown files; reviewers get the evidence in the same place.
