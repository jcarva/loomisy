# 1. Context, layout and constraints

## 1.1 Why this exists

Loomisy has two goals:

- **The product:** a mobile app that teaches people to draw heads with the Loomis method, step by step, with game mechanics that bring them back every day ([02-product.md](02-product.md)).
- **The way it is built:** a team of AI agents with clear roles, gates and evidence, under human control. The harness comes from an earlier private setup (`ai_builder`), which drove a separate public product repo. Loomisy reuses that harness in **one public repo** ([ADR-0001](adr/0001-single-public-repo.md), [ADR-0005](adr/0005-harness-port-from-ai-builder.md)).

## 1.2 Layout

| Path | Contents |
|---|---|
| `loomisy/` (repo root) | The whole repo → `jcarva/loomisy` (GitHub, **public**) |
| `CLAUDE.md`, `.claude/`, `harness/`, `config/`, `.github/` | The harness and CI (**protected paths**) |
| `docs/` | Context, product, ADRs, specs, backlog, cycle evidence |
| `src/`, `app/`, `assets/` | The Expo app |
| `.worktrees/` | Git-ignored worktrees of this repo, one per item in progress |

## 1.3 Constraints (confirmed by the user, 2026-11-30)

| ID | Constraint |
|---|---|
| **C-01** | **One public repo** holds the app and the harness. No second repo, no submodule. |
| **C-02** | Claude Code is launched only from the **repo root's main checkout**, never from a worktree. |
| **C-03** | **Every commit is authored and signed by the user's identity.** No `Co-Authored-By`, no "Generated with" footers, no AI trailers in commits, PRs or issues. No AI app or bot on the repo. Non-AI automation (GitHub's merge committer, Dependabot) is allowed. |
| **C-04** | **The user merges every PR.** Agents never merge, never push to `main`, never force-push. |
| **C-05** | **Rules are enforced by tooling**, not only written as prose: Claude Code hooks, git hooks, one script for GitHub writes, CI checks and branch protection. **Agents cannot change their own guardrails**: build roles never write the protected paths, and harness changes go in harness-only PRs. |
| **C-06** | Development runs through the **multi-agent team** and the cycle described in [CLAUDE.md](../CLAUDE.md). |
| **C-07** | **Privacy by design:** photos and face data stay on the phone. No network call carries them. No accounts, no backend, no analytics, ads or crash-reporting SDK in v1 without an ADR. |
| **C-08** | **Honest wording:** face landmarks come from an on-device machine-learning model; the Loomis construction, complexity rating and drawing scoring are rule-based. Never call the scoring "AI", "smart" or "intelligent", and never present the match % as more precise than it is. |
| **C-09** | **Public-safe content:** no real people's faces (test faces are generated, with source and licence recorded per file); no illustrations copied from Loomis's books (the app draws its own); only assets with compatible licences; no secrets, no personal data. |
| **C-10** | **Mechanics, not branding:** game mechanics may be inspired by language-learning apps; no copied names, mascots, visuals or texts. |
| **C-11** | Stack: **Expo (managed, Continuous Native Generation), TypeScript strict** ([ADR-0002](adr/0002-expo-managed-workflow.md)). Android first; iOS kept building in CI. |
| **C-12** | Development machine: **WSL2 (Linux)**. No local iOS builds or simulators; iOS is built and checked in the cloud. |

## 1.4 What follows from these constraints

These are consequences, not new decisions:

1. **Isolation rules from ai_builder disappear** (C-01). The harness is part of the repo, so `CLAUDE.md`, `.claude/` and harness IDs are allowed in it. What used to be a leak audit becomes PR checks: signatures, identity, trailers, secrets.
2. **The repo shows that AI agents build it.** Anyone can read `.claude/` and `docs/cycles/`. Commits stay authored by the user (C-03) because the user reviews and merges every change and owns it. The README says openly how the project is built (open question Q-1).
3. **Self-modification is the new main risk** (C-05). Every worktree contains a copy of the harness. Write scopes (W5), shell-write checks (B9), a git-hook rule (P1), a CI check run from `main`'s copy (CI-2) and the user merging every PR keep agents from weakening their own guards. Hooks always run from the main checkout, so a harness change on a branch takes effect only after the user merges it.
4. **Evidence must travel with the code** (C-04). `main` is protected, so the lead can't push cycle records to it directly. Evidence ships in the item's PR ([ADR-0004](adr/0004-evidence-in-each-pr.md)).
5. **Verification has two levels** (C-12). Locally: types, lint, unit and component tests, `expo-doctor`, a bundle export. In CI: Android build and end-to-end tests on an emulator, and an iOS cloud build.
6. **Outward-facing mobile actions are gated** like GitHub writes: store submission, over-the-air updates and production builds run only through a gated script, after the user confirms.
7. **No outside data flows in v1** (C-07). The security reviewer treats any new network call, SDK or permission (camera, photo library) as a finding to justify.

## 1.5 Open questions

| ID | Question | Recommendation |
|---|---|---|
| Q-1 | How does the README describe the way the project is built? | **Done in step 2** (recommendation applied, user to confirm): a short "How this is built" section in [README.md](../README.md). |
| Q-2 | Node version for the harness and the app | **Answered (2026-12-02, LM-001):** Node 26, pinned in `.nvmrc`; Expo SDK 58 supports `^22.13 \|\| ^24.3 \|\| >= 26`, and the harness CI already uses 26. |
