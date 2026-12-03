# LM-067 — Store listing and Play Console declarations

- **Status:** todo
- **Type:** chore
- **Size:** M
- **Depends on:** LM-046, LM-061, LM-064, LM-065, LM-070
- **Specs:** [ADR-0009](../adr/0009-test-faces.md) §2, §4; privacy.md §9, §10 (R-PV-27, R-PV-29…R-PV-32, R-PV-34, R-PV-36, R-PV-38), AC-PV-11 (listing texts), AC-PV-20, AC-PV-23; product.md R-PR-69, R-PR-71; design-system.md R-DS-38; [02-product.md](../02-product.md) P-13

## Goal

Everything Google Play needs before the first submission: the listing texts and images, the name and trademark check, and the declaration answers.

## Scope

**In:**
- Listing texts in the repository, honest wording (R-PR-69, R-PV-38), checked by AC-PV-11's listing part.
- Screenshots, feature graphic and any video with **tier A renders only** (ADR-0009 §4, user decision 2026-12-03): CC0, so the listing carries no attribution line. Tier B is never used.
- A store manifest, `store/faces.json`, kept with the store assets, one entry per store image in the ADR-0009 §2 format (including `sha256`), with `tier: "A"` and `attribution: null` (R-PV-27).
- Uses the name and icon cleared by the trademark check (LM-070, P-13, R-DS-38); screenshots taken from the finished screens after the accessibility pass (LM-061).
- The planned answers for Data safety, target audience, content rating and ads (R-PV-29…R-PV-32), written down for the user to enter.

**Out:** the submission itself (LM-068).

## Acceptance

- AC-PV-11 (listing texts), AC-PV-23: every store image has one entry in `store/faces.json` with a matching `sha256`, `tier: "A"`, licence `CC0-1.0` and `attribution: null` (checked by a test or in `verify.md`).
- The listing texts contain no face-attribution line.
- AC-PV-20: the Play Console forms match R-PV-29…R-PV-32, recorded in `verify.md`.

## Notes

- **Needs the user:** the Play Console account and entering the forms; approving screenshots.
