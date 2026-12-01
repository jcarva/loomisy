# Loomisy

Learn to draw human heads with the **Loomis method**, one step at a time. Pick a photo, get a construction sketch fitted to the face, choose how many steps to take, draw each step on paper and photograph it. Loomisy scores how closely each step matches and unlocks the next one at 70 %. Points, levels and a daily streak keep you practising.

> Status: **in development.** The harness is in place; the app is next. See [docs/README.md](docs/README.md).

## Principles

- **Your photos stay on your phone.** Face detection, the sketch and the scoring all run on the device. No accounts, no uploads, no analytics.
- **Honest about how it works.** Face landmarks come from an on-device machine-learning model; the Loomis construction and the scoring are rule-based and explain their result.
- **Original material.** The app draws its own construction diagrams; test faces are generated, with their source and licence recorded.

## How this is built

Loomisy is built by a team of AI agents working under a harness that lives in this repository, and under my review:

- [`CLAUDE.md`](CLAUDE.md) and [`.claude/`](.claude/) hold the agent team (analyst, architect, implementer, tester, reviewer, security reviewer, release), the workflow and the path-scoped rules.
- [`harness/`](harness/) holds the guards: Claude Code hooks, git hooks and the only script allowed to write to GitHub, each rule with tests (`npm run harness:check`).
- [`docs/`](docs/) holds the context, decisions (ADRs), specs, backlog and, for every delivered item, its plan, verification and review records.

I approve specs and plans, review every pull request and merge it myself. Commits are signed with my key. Agents can't merge, push to `main` or change their own guardrails.

## Running it

```bash
npm run harness:check   # harness tests + config validation (Node, no dependencies)
```

App commands arrive with the first app item.

## Licence

[MIT](LICENSE)
