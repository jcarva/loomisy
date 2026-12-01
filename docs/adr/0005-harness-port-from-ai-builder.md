# ADR-0005: Port the ai_builder harness

- **Status:** Accepted as a plan (user, 2026-11-30); **built 2026-11-30** (step 2). What changed against the plan is under [As built](#as-built-2026-11-30).

## Context

`ai_builder`, the author's earlier private setup, has a tested harness: 7 role agents, 11 workflow skills, Claude Code hooks, a git-hooks dispatcher, a single GitHub-write script, cycle scripts and a validator. It ran 14 cycles of a public product with every one passing verification and CI on the first try. Loomisy reuses it in one repo ([ADR-0001](0001-single-public-repo.md)) for an Expo app ([ADR-0002](0002-expo-managed-workflow.md)), with evidence in each PR ([ADR-0004](0004-evidence-in-each-pr.md)).

## Decision

### Kept with light edits

| Part | Change |
|---|---|
| 7 agents, same models (opus / sonnet / haiku) | Remove isolation wording; add the Expo definition of done, privacy (C-07), honest wording (C-08), public-safe content (C-09); evidence paths inside the worktree |
| Skills `/decide`, `/spec`, `/backlog`, `/run-cycle`, `/plan-cycle`, `/implement`, `/verify`, `/review`, `/publish`, `/retro`, `/sync` | Docs work in a `docs/<slug>` worktree; retro writes evidence in the branch; `/sync` opens the batched records PR |
| `cycle.mjs`, `lib/cycles.mjs` | Evidence in the worktree; backlog one file per item; generated cycle log |
| `subagent-stop` U1 (token usage), T1 (verdict before finishing) | Reads the verdict from the worktree; T1 stays tester-only (see As built) |
| `session-start` S0–S3 | S2 checks this repo's own `core.hooksPath`; S1 also warns when launched inside a worktree (C-02) |
| `gh-write` G1–G3 | Patterns become AI trailers and secrets; pre-ship reads evidence in the worktree |
| git-hooks dispatcher (pre-commit, commit-msg, pre-push) | `core.hooksPath = harness/git-hooks` in the same repo; covers all worktrees; calls lint-staged itself (no Husky) |
| `guard-bash` B2, B3, B4, B5, B8 | B5 adds mobile secret files; B8 adds Expo and EAS read commands |
| `guard-write` W4 (secret-shaped strings) | Adds mobile secrets |
| `validate-config` | Keeps agent and skill checks and "every rule ID has a test"; drops the generic-vs-specific check |
| `worktree.mjs` | Worktrees of this repo; Claude Code's built-in worktrees checked as a replacement |
| `.claude/settings.json` | Same model: empty `attribution`, deny / ask / allow, hooks; EAS outward-facing commands denied |

### Dropped

- `B6` (builder force-adding product paths), `B7` and `W1` (AI files in the product), `W2`'s builder patterns.
- Banned builder names, paths and IDs in the patterns file.
- `audit-project.mjs` and the daily `audit.yml`.
- The generic-vs-specific split (one product, one repo). Product values still live in `config/`.

### New

| ID | Rule |
|---|---|
| **W5** | Build roles (implementer, tester) and docs roles (analyst, architect) may not write protected paths, in the main checkout or in any worktree. Only the lead may, and only in a `harness/<slug>` worktree. |
| **W6** | No agent writes in the main checkout except git-ignored runtime state (`.claude/state/`) ([ADR-0004](0004-evidence-in-each-pr.md)). |
| **B9** | Shell writes to protected paths are denied for subagents (redirects, `sed -i`, `cp`, `mv`, `tee`, `rm`, `git checkout --`/`restore` on those paths). |
| **B10** | Outward-facing EAS commands (`eas submit`, `eas update`, production `eas build`, credentials and secrets commands) are denied for everyone; they run only through a gated script with user confirmation, added when the app first ships. |
| **CI-1** | PR check: every commit signed, authored by the pinned identity, no AI trailers. |
| **CI-2** | PR check: a PR touching protected paths carries the `harness` label and touches nothing else. |
| **CI-3** | PR check: secret scanning on the diff. |
| **CI-4** | PR check: the PR body has `Closes #N` and the four sections. |
| ~~CODEOWNERS~~ | Dropped: a required owner review can't work when PRs are opened with the user's own account (see As built). |

Mobile secrets added to B5 and W4: `*.jks`, `*.keystore`, `*.p8`, `*.p12`, `*.mobileprovision`, `google-services.json`, `GoogleService-Info.plist`, `credentials.json`, Expo access tokens.

### Path-scoped rules (`.claude/rules/`)

| File | Paths | Content |
|---|---|---|
| `app-code.md` | `src/**`, `app/**` and the same in worktrees | Expo conventions, tokens only, i18n for every string, accessibility labels and roles, privacy (C-07), honest wording (C-08), a story and tests per component |
| `app-domain.md` | `src/domain/**` | Pure, deterministic TypeScript; no React, no I/O; unit and property tests; explanation per score |
| `native.md` | `app.config.*`, `plugins/**` | Native changes only through config plugins; architect-gated; permissions justified |
| `docs.md` | `docs/**` | ADR format, one backlog file per item, link don't copy |
| `harness.md` | protected paths | Dependency-free Node, fail closed, every rule tested, denials name the rule and how to comply |

## Consequences

- About 70 % of `harness/` copies over; W5, W6, B9, the CI checks and the worktree-based evidence are the real new work.
- The harness is ported **before** the app exists, so step 2's tests use fixture paths, and step 3 checks the guards against the real repo.
- `npm run harness:check` (tests + validation) runs locally and in CI on every PR.

## As built (2026-11-30)

`npm run harness:check`: **112 tests, all passing**, and `validate-config` reports 7 agents, 33 rule IDs covered by tests and every doc link valid. The real-git suite runs SSH signing and the dispatcher in throwaway HOMEs.

| Area | As built |
|---|---|
| Config | `config/project.json` (repo, protected and runtime paths, harness branch prefix and label, limits, identity, signing, bots); `config/guard.json` (AI-attribution patterns, secret-file globs) replaces `isolation.json` |
| Rule IDs | S0–S3, W3–W6, B1–B5, B8–B10, T1, U1, G1–G4, P1, CI-1–CI-4, V1–V3, V5–V7 |
| Where state lives | Runtime cycle state (state machine, verify attempts, token usage) in the git-ignored `.claude/state/cycles/<ID>.json`; evidence (`plan.md`, `verify.md`, `review.md`) in the item's worktree; at close, `state.json` and the generated `docs/cycle-log.md` go into a records worktree. So bookkeeping after a push never dirties a worktree. |
| Git hooks | `core.hooksPath` is the **absolute** path to the main checkout's `harness/git-hooks`, so a worktree never runs its own (possibly edited) copy. lint-staged runs after the guard checks when installed; no Husky. |
| `gh-write` | `--cycle` required for item branches, refused for `harness/`, `docs/`, `chore/` branches; harness branches get the `harness` label; new **G4** checks the PR body template and `Closes #N`. |
| CI | `.github/workflows/harness.yml`: `harness` (tests + validation) on every push and PR; `pr-check` (CI-1–CI-4) on PRs, **run from the base commit's copy of the script** so a PR can't weaken the check that judges it. App CI arrives with LM-001. |
| `setup-repo` | Replaces `setup-project`; writes `config/allowed_signers` (public key and email only, committed) so CI can verify signatures; refuses an email outside `identity.allowedEmails`. |

### Changes against the plan

1. **CODEOWNERS dropped.** Agents open PRs with the user's GitHub account, and GitHub doesn't let an author approve their own PR, so a required owner review would block every merge. The protection is P1 + CI-2 + the user merging; branch protection requires the checks with 0 approvals.
2. **T1 stays tester-only.** Only the tester writes `verify.md`; there is no file the implementer could be checked against.
3. **P1 is new**, a git-hook rule: non-harness branches never commit protected paths; harness branches change only protected paths and `docs/` (an ADR usually comes with a harness change). Not enforced before `main` is first published (bootstrap).
4. **W6 applies to the lead too**, once `main` is published (detected from `refs/remotes/origin/main`); before that, the lead writes the main checkout directly (bootstrap).
5. **B9 is best effort** for shell writes (redirects, `tee`, `cp`, `mv`, `rm`, `sed -i`, `chmod`, `git mv/rm`). A build tool or script run by a build role could still write anywhere; P1 at commit time and CI-2 at PR time catch the result. B9 does not apply to the lead's shell (W5 covers the lead's Write and Edit calls).
6. **Agents:** analyst and architect gained `WebFetch` for research (no write effect).

### Lesson from the port

Copying `.claude/settings.json` early activated ai_builder's hooks in the live session while their files were being rewritten. They failed closed as designed and blocked every write and shell call until the user restored a file by hand. The port then ran the old hooks from a frozen copy in `.claude/state/` and switched to the new ones only after a smoke test and the full suite passed. V3 now requires hook commands to live under `harness/hooks/`, so a temporary redirect like that can't be left behind.
