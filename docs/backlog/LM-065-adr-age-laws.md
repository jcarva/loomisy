# LM-065 — ADR: US state app-store age laws

- **Status:** todo
- **Type:** adr
- **Size:** S
- **Depends on:** —
- **Specs:** privacy.md VQ-9, §16 item 5, R-PV-28, R-PV-29; product.md PRQ-5

## Goal

At the first store submission, check the US state app-store age laws and Google's guidance, and record whether they apply to Loomisy and what follows.

## Scope

**In:** the status of the Texas, Utah and Louisiana laws named in VQ-9 at submission time; Google Play's developer guidance and the Play Age Signals API; whether anything changes for a 13+ app with no accounts and no age question.

**Out:** adding an age API (that would be a new library and data flow, needing its own ADR and a revision of PRQ-5).

## Acceptance

- The ADR is written with dated sources, linked from `docs/README.md` and accepted by the user, before LM-068 submits.

## Notes

- Do it close to submission: VQ-9's facts change.
- **Needs the user** to accept the outcome.
