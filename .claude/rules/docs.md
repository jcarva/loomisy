---
paths:
  - "docs/**"
  - ".worktrees/*/docs/**"
---
# Rules for docs

- English. Short sentences, tables where they help, no filler. Dates as `YYYY-MM-DD`.
- Decisions are ADRs in `docs/adr/NNNN-title.md`: Status / Context / Options considered / Decision / Consequences. Link new ADRs from `docs/README.md`.
- Link to other docs instead of copying them.
- **Backlog: one file per item**, `docs/backlog/LM-NNN-<slug>.md`, with `- **Status:**`, `- **Type:**`, `- **Size:**`, `- **Depends on:**`, `- **Specs:**` lines and, while its spec is unapproved, `- **Spec gate:**`. `docs/backlog/README.md` lists the items in delivery order.
- **Cycle evidence** goes in `docs/cycles/LM-NNN/` inside the item's branch (`plan.md`, `verify.md`, `review.md`); `state.json` and `docs/cycle-log.md` are written by `cycle.mjs close`, never by hand.
- Specs (`docs/specs/<area>.md`) carry the approval date at the top; numbered, testable rules; acceptance criteria; open questions.
- This repo is public: no real people's data, no secrets, no copied third-party text or images.
