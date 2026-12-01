# ADR-0001: One public repo for the app and its harness

- **Status:** Accepted (user, 2026-11-30)

## Context

`ai_builder` used two repos: a private builder (harness, docs, evidence) driving a public product repo. Most of its guard code existed to keep the two apart: a forbidden-patterns list of builder names and IDs, a rule against AI files in the product, a daily leak audit. For Loomisy the user wants **one public repo** with the same kind of rules otherwise.

## Options considered

1. **Two repos, as in ai_builder.** Proven, but it keeps all the isolation machinery for no goal the user has.
2. **One repo, harness files git-ignored.** Looks like a plain app repo, but the harness can't be versioned, reviewed or shown.
3. **One repo, harness committed alongside the app.** Simple, versioned, openly shows how the app is built. *Chosen.*

## Decision

- One public repo, `jcarva/loomisy`, holds `CLAUDE.md`, `.claude/`, `harness/`, `config/`, `docs/` and the app.
- **Kept from ai_builder:** commits authored and signed by the user, no AI trailers or footers, the user merges every PR, no push to `main` or force-push, no hook or signing bypass, GitHub writes only through `gh-write`, per-role write scopes and command lists, gates, WIP and fix-round limits, evidence per cycle.
- **Dropped:** the "no builder references" rule, the "no AI context files" rule, banned builder IDs and paths, the daily leak audit of a second repo.
- **New: protected paths.** `CLAUDE.md`, `.claude/`, `harness/`, `config/` and `.github/` are changed only by the lead, in a **harness-only PR**. Enforced in layers (rule IDs as built, [ADR-0005](0005-harness-port-from-ai-builder.md)):
  1. `guard-write` W5: subagents may not write protected paths, in the main checkout or in any worktree; the lead only in a `harness/<slug>` worktree;
  2. `guard-bash` B9: subagents' shell commands may not write there either (redirects, `sed -i`, `cp`, `mv`, `tee`, `rm`…);
  3. the git hooks (P1): a commit on a non-harness branch may not touch protected paths, and a harness branch touches only protected paths and docs;
  4. CI (CI-2), run from `main`'s copy of the checker: a PR touching protected paths must carry the `harness` label and follow P1;
  5. the user reviews and merges every PR; agents can't merge (B3, `gh-write` never merges).

  *Corrected 2026-11-30:* the first version listed `CODEOWNERS` with a required owner review. That can't work here: agents open PRs with the user's own GitHub account, and GitHub doesn't let an author approve their own PR, so every merge would be blocked. Branch protection requires the checks and a PR, with 0 approvals.
- **The main checkout is never edited by agents.** It mirrors `main`. All changes, including specs and ADRs, are made in a worktree and land through a PR ([ADR-0004](0004-evidence-in-each-pr.md)).

## Consequences

- Anyone can see that AI agents build the app. Commits stay the user's: the user approves, reviews and merges every change.
- Hooks run from the main checkout (`$CLAUDE_PROJECT_DIR`), so a harness change on a branch has no effect until the user merges it.
- The guards lose their leak checks but gain a self-modification check, which needs its own blocked and allowed tests.
- Claude Code's built-in worktree support now targets the right repo; whether it replaces `worktree.mjs` is decided in step 2.
