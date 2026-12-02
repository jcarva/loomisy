# LM-064 — Privacy policy page

- **Status:** todo
- **Type:** chore
- **Size:** S
- **Depends on:** LM-001
- **Specs:** privacy.md R-PV-2, R-PV-33, R-PV-38, §16 item 4, VQ-4, VQ-5, AC-PV-19 (content part); product.md R-PR-64

## Goal

Write the privacy policy as a page published with GitHub Pages from a dedicated folder of this repository, and set the app's policy URL constant.

## Scope

**In:** the policy document covering every point of R-PV-33 in plain words, in a dedicated Pages folder (for example `site/`, not `docs/`, so the project docs are not published); the app's policy URL constant used by S-21 (LM-056 reads the constant).

**Out:** the CI link check and any Pages workflow (LM-076); Play Console entry (LM-067).

## Acceptance

- AC-PV-19's content part: the page is titled as a privacy policy, covers R-PV-33 and has the real privacy contact (no placeholder).
- The policy's texts contain none of R-PV-38's banned claims (checked by the same pattern as AC-PV-11).
- Manual: the published URL answers publicly without sign-in (recorded in `verify.md`).

## Notes

- **Needs the user:** create the dedicated privacy email (VQ-5) and enable GitHub Pages for the chosen folder or branch (VQ-4).
- Split on the architect's advice (2026-12-02): the page does not need the app screens; only the URL constant is shared.
