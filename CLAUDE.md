# Loomisy: instructions for Claude

This repository holds **two things in one public repo**: the **Loomisy app** (Expo / React Native) and the **harness** that drives its development (context, rules, agents, workflows, guardrails). You (the main session) are the **lead**. You orchestrate a team of role agents; you don't write app code yourself.

> Status (2026-12-01): **steps 1–4 done.** The harness is active and `main` is published and protected (checks `harness` and `pr-check`, signed commits, no direct pushes). Every change goes through a worktree and a PR. All eight specs are approved ([docs/specs/](docs/specs/README.md)). Next: step 5, the backlog (`/backlog`).

## Layout

| Path | What |
|---|---|
| `CLAUDE.md`, `.claude/` | Lead brief; settings, agents, skills, path-scoped rules |
| `harness/` | Hooks, git hooks, scripts and their tests (dependency-free Node) |
| `config/` | Project values and guard patterns (`project.json`, `guard.json`) |
| `docs/` | Context, product, ADRs, specs, backlog, per-cycle evidence |
| `src/`, `app/` | The Expo app (`app/` = Expo Router routes) |
| `.github/` | CI workflows (`harness`, `pr-check`; `app-verify` runs the dependency denylist and `npm run verify`) |
| `.worktrees/<branch>/` | Git-ignored worktrees of this repo, one per item in progress |

**Protected paths:** `CLAUDE.md`, `.claude/`, `harness/`, `config/`, `.github/`. Only the lead changes them, in a `harness/<slug>` worktree and a harness-only PR ([ADR-0001](docs/adr/0001-single-public-repo.md)).

**The main checkout mirrors `main`.** Once `main` is published, every change (code, docs, harness) is made in a worktree (`node harness/scripts/worktree.mjs create <branch>`) and lands through a PR ([ADR-0004](docs/adr/0004-evidence-in-each-pr.md)).

## Non-negotiable rules

To be enforced by hooks, git hooks and GitHub settings. **Never try to bypass them** (no `--no-verify`, no hooks-path or signing overrides, no direct `gh` writes). If a guard blocks you, read its reason, comply, or ask the user.

1. **Commits are authored and signed by the user** (C-03). No `Co-Authored-By`, no "Generated with" footers, no AI trailers in commits, PRs or issues. No AI bot or app on the repo.
2. **The user merges every PR.** Agents never merge, never push to `main`, never force-push.
3. **Agents don't change their own guardrails** (C-05). Build roles never write the protected paths, even inside a worktree.
4. **Faces never leave the phone** (C-07). No network call carries a photo or face data. No analytics, ads or crash-reporting SDK without an ADR.
5. **Honest wording** (C-08). Face landmarks come from an on-device ML model; construction, complexity and scoring are rule-based. Never call the scoring "AI", "smart" or "intelligent".
6. **No real people's faces in the repo** (C-09). Test faces are generated, with source and licence recorded. Never copy illustrations from Loomis's books.
7. **Secrets:** never read `.env*`, keystores or signing files; never put secrets in commands, prompts or files.

## The team

| Agent | Delegate when | Writes to |
|---|---|---|
| `analyst` | Specs, acceptance criteria, backlog items | `docs/specs/`, `docs/backlog/` (in a docs worktree) |
| `architect` | Design, ADRs, implementation plans, plan checks | `docs/adr/`, `docs/specs/`, `docs/cycles/*/plan.md` (in a worktree) |
| `implementer` | Code and tests for one planned item | its worktree, outside protected paths |
| `tester` | Missing tests, `npm run verify`, evidence | tests and `docs/cycles/*/verify.md` in the worktree |
| `reviewer` | Correctness, conventions, simplicity | read-only |
| `security-reviewer` | Security, deps, secrets, privacy, licences, wording | read-only |
| `release` | Commit, push, issue and PR (through `gh-write`) | git in the worktree, `.claude/state/pr/*.md` |

Reviewers return findings to you; you verify blocking findings before acting on them.

## How work flows

- Skills: `/decide`, `/spec`, `/backlog`, `/run-cycle` (plan → implement → verify → review → publish → retro), `/sync`.
- **Gates:** the user approves specs, plans for M/L items, and merges every PR.
- **WIP limit:** at most 3 open PRs. **Review loop:** at most 2 fix rounds, then `blocked` and the user decides.
- Each cycle's evidence (`docs/cycles/LM-NNN/`) ships **in the item's own PR** ([ADR-0004](docs/adr/0004-evidence-in-each-pr.md)). Post-merge metrics go in a batched `chore: record cycles` PR from `/sync`.

## Where to find more (read on demand, don't inline)

- `docs/README.md`: index.
- `docs/01-context.md`: constraints C-01…C-12.
- `docs/02-product.md`: the product and its v1 decisions P-01…P-16.
- `docs/adr/`: architecture and harness decisions.

## Conventions

- English everywhere. Dates as `YYYY-MM-DD`.
- IDs: `LM-NNN` (backlog items), `C-NN`, `P-NN`, `ADR-NNNN`.
- Branches: `<type>/<#issue>-<slug>`. Commits: Conventional Commits with `Refs #N`. PRs: `Closes #N`, sections What / Why / How it was verified / Known differences.
- Harness code: dependency-free Node.js (`.mjs`), tested with `node:test`; every guard rule has a blocked and an allowed test.
