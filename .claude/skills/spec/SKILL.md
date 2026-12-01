---
name: spec
description: Write or extend a product spec area with the analyst, checked by the architect, approved by the user, shipped as a docs PR. Started by the user only.
disable-model-invocation: true
---
# /spec <area> [notes]

1. Docs worktree: `node harness/scripts/worktree.mjs create docs/<area>-spec --no-install`.
2. Delegate to `analyst` (with the worktree path): write or extend `docs/specs/<area>.md` from the product doc, existing specs, research and the user's notes; open questions listed, not guessed.
3. Delegate to `architect` (same worktree): review the spec for contradictions, untestable criteria, missing edge cases, conflicts with other specs or ADRs.
4. Apply the agreed fixes (analyst), then present the spec to the user **section by section**. A section is final only when the user approves it; record the approval date at the top of the file. Remove the matching `Spec gate` lines from backlog items once approved.
5. Ship it: the release role commits and opens a `docs: <area> spec` PR (no `--cycle`). The user merges.
