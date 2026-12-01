---
paths:
  - "CLAUDE.md"
  - "harness/**"
  - ".claude/**"
  - "config/**"
  - ".github/**"
  - ".worktrees/*/harness/**"
  - ".worktrees/*/.claude/**"
  - ".worktrees/*/config/**"
  - ".worktrees/*/.github/**"
---
# Rules for the harness itself (protected paths)

- **Only the lead changes these paths, in a `harness/<slug>` worktree, in a harness-only PR** labelled `harness` (W5, B9, P1, CI-2). Subagents never touch them.
- Dependency-free Node.js ES modules (`.mjs`), tested with `node:test`.
- Guards **fail closed**: on a crash, a missing config or invalid input, deny.
- Every rule ID (S*, B*, W*, T*, U*, G*, P*, CI-*, V*) has at least one blocked and one allowed test in `harness/test/`; `validate-config` (V5) checks it.
- Hook denials name the rule ID and say how to comply.
- No per-agent `hooks` in agent frontmatter (they don't run); global hooks branch on `agent_type`.
- Values that may change (repo, paths, patterns, limits) live in `config/`, not in code.
- Run `npm run harness:check` before reporting harness work as done.
