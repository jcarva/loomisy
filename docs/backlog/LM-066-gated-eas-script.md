# LM-066 — Harness: gated production build and store submission

- **Status:** todo
- **Type:** chore
- **Size:** S
- **Depends on:** LM-006
- **Specs:** [01-context.md](../01-context.md) §1.4 item 6, C-05; [ADR-0002](../adr/0002-expo-managed-workflow.md) (consequences); [ADR-0005](../adr/0005-harness-port-from-ai-builder.md)

## Goal

One gated script for outward-facing EAS actions (production build, store submission), run only after the user confirms, like GitHub writes.

## Scope

**In:** the script, a guard that blocks direct `eas submit`, `eas update` and production `eas build` commands, and blocked/allowed tests for each rule.

**Out:** running a submission (LM-068).

## Acceptance

- `npm run harness:check` green, with a blocked and an allowed test for every new guard rule.

## Notes

- **Owner: the lead** (harness-only PR; `harness/`, `config/` and `.claude/` are protected).
- `eas update` stays blocked in v1 (no update client, VQ-8).
