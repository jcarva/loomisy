# LM-056 — Settings and information screens

- **Status:** todo
- **Type:** feature
- **Size:** M
- **Depends on:** LM-022, LM-034, LM-047, LM-050, LM-051
- **Specs:** product.md §11 (R-PR-62…R-PR-66), AC-PR-40, AC-PR-60; privacy.md R-PV-2 (system browser), R-PV-33 (link), R-PV-40, R-PV-41, AC-PV-7 (screen part), AC-PV-9, AC-PV-12 (S-21, S-22 parts), AC-PV-13; design-system.md R-DS-34

## Goal

S-19 Settings and the screens it opens: default paper size, tips, S-20 How it works, S-21 Privacy, S-22 Delete all data, S-23 About and licences.

## Scope

**In:** S-19 entries (R-PR-62); S-12 in default mode; S-14 as information; S-20 content with `PASS_MARK` (R-PR-63); S-21 in R-PV-40 order, offline, policy link to the system browser through an adapter (R-PV-2); S-22 with store counts, the confirmation dialog, busy state, failure message, disabled while writes are disabled, and the new stack root S-02 afterwards (R-PV-41, R-PR-65); S-23 with version, licence and the repository link (R-PR-66).

**Out:** the open-source notices content (LM-057); the policy page itself (LM-064).

## Acceptance

- AC-PR-40, AC-PR-60, AC-PV-9, AC-PV-13, the S-21 and S-22 parts of AC-PV-12, and AC-PV-7's screen part (user stays on S-22 with `privacy.deleteAll.failed`).

## Notes

- The policy URL is a placeholder constant until LM-064 publishes the page.
- Reuses S-12 from LM-050 and S-14 from LM-051, and `PASS_MARK` from LM-022 for S-20.
