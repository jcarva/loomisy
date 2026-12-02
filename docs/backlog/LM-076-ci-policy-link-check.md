# LM-076 — CI: privacy-policy link check

- **Status:** todo
- **Type:** chore
- **Size:** S
- **Depends on:** LM-005, LM-064
- **Specs:** privacy.md R-PV-33, AC-PV-19 (CI part)

## Goal

Check in CI that the policy URL in the app config answers publicly, and publish the Pages folder through a workflow only if Pages cannot serve it directly.

## Scope

**In:** a CI link check of the configured policy URL (public, no sign-in, not a PDF); a Pages workflow only if needed for the dedicated folder.

**Out:** the policy text (LM-064).

## Acceptance

- AC-PV-19's CI part: the check passes on the published URL and fails on a broken one (dry run recorded).

## Notes

- **Owner: the lead** (harness-only PR; `.github/` is protected).
