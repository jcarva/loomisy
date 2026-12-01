---
name: decide
description: Take one design or harness decision through options, trade-offs and a recommendation to the user's confirmation, and record it as an ADR (with the harness change, if any, in a harness-only PR). Started by the user only.
disable-model-invocation: true
---
# /decide <question>

1. Gather facts first (code, specs, docs, current versions of tools: check, don't recall).
2. Present 2–4 options with trade-offs and **one recommendation**. Ask the user to choose.
3. Worktree: `harness/<slug>` if the decision changes the harness (protected paths), otherwise `docs/<slug>` (`worktree.mjs create … --no-install`).
4. Record the result as `docs/adr/NNNN-<slug>.md` (next number): Status, Context, Options considered, Decision, Consequences. Link it from `docs/README.md`.
5. Harness change: the lead makes it in the `harness/<slug>` worktree, with blocked and allowed tests for every new or changed rule, and runs `npm run harness:check` there.
6. Ship it through the release role (no `--cycle`); harness PRs get the `harness` label automatically. The user merges.
