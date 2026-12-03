# Loomisy: documentation index

> Status (2026-12-01): **steps 1–4 done** (docs; harness ported, 112 tests green; repo published with branch protection; all eight specs approved). Next: step 5, the backlog.

Loomisy is an Expo app that teaches people to draw heads with the Loomis method, one step at a time, with points, levels and streaks. This one public repo holds the app **and** the harness that drives its development.

## Read in this order

| # | Document | What it answers |
|---|---|---|
| 1 | [01-context.md](01-context.md) | Why this exists, the layout, the hard constraints |
| 2 | [02-product.md](02-product.md) | The product, the core flow, and the v1 decisions |
| — | [adr/](adr/) | Decisions: [0001](adr/0001-single-public-repo.md) single public repo, [0002](adr/0002-expo-managed-workflow.md) Expo, [0003](adr/0003-on-device-processing.md) on-device processing, [0004](adr/0004-evidence-in-each-pr.md) evidence in each PR, [0005](adr/0005-harness-port-from-ai-builder.md) harness port, [0006](adr/0006-on-device-storage.md) on-device storage, [0007](adr/0007-paper-sizes.md) paper sizes, [0009](adr/0009-test-faces.md) test faces |

Developer guide: [dev-setup.md](dev-setup.md) (run the app on your phone).

Coming: `specs/` (one file per area), `backlog/` (one file per item), `cycles/` (evidence per item).

## Build plan

| Step | Content | Done when |
|---|---|---|
| **1 Docs** ✅ | `CLAUDE.md`, context, product, ADRs 0001–0005 | User has read and accepted them |
| **2 Harness port** ✅ | `.claude/`, `harness/`, `config/`, `.github/workflows/harness.yml` adapted from ai_builder, with tests | `npm run harness:check` green; every rule ID has blocked and allowed tests |
| **3 Repo setup** ✅ | `setup-repo` (init, identity, signing, hooks path), first signed commit, GitHub repo `jcarva/loomisy`, `harness` label, branch protection with the `harness` and `pr-check` checks | A test commit is blocked when unsigned or carrying a trailer, allowed when clean; CI green on `main` |
| **4 Specs** | `/spec` for each area (see [02-product.md §6](02-product.md#6-spec-areas)) | User approves each spec |
| **5 Backlog + first cycle** | `/backlog`; LM-001 "create the app" through `/run-cycle` | First PR merged with CI green |

## How decisions work

- A decision is taken with `/decide`: facts first, 2–4 options, one recommendation, the user chooses.
- It is recorded as an ADR (Status / Context / Decision / Consequences) and linked here.
