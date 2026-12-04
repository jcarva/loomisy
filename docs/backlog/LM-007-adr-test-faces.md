# LM-007 — ADR: test faces source and licence

- **Status:** done (#49, PR #50)
- **Type:** adr
- **Size:** S
- **Depends on:** —
- **Specs:** [02-product.md](../02-product.md) P-11; [01-context.md](../01-context.md) C-09; capture.md R-CP-61; domain-construction.md §10 (fixtures, AC-19); privacy.md R-PV-27

## Goal

Decide where the generated faces used in tests, spikes, calibration and store screenshots come from, under which licence, and how each file's source is recorded.

## Scope

**In:**
- The source of generated faces of people who don't exist, and its licence (redistribution in a public MIT repo and use in store material).
- The per-file record: source, generator or model, licence, date; EXIF and metadata stripped.
- How poses are covered: whether fixtures at ±45° yaw and ±20° pitch exist or can be generated, and how (construction §10 leaves this to the backlog).
- Where fixtures live in the repo and how they are excluded from production builds (capture R-CP-64).

**Out:** adding the fixture files (LM-011).

## Acceptance

- The ADR is written (Status / Context / Options considered / Decision / Consequences), linked from `docs/README.md`, and accepted by the user.
- The licence terms are quoted by link and paraphrased, not copied.

## Notes

- The user's own face source is an optional open slot ([ADR-0009](../adr/0009-test-faces.md) §6): if offered, it is checked against the same criteria and added by an amendment. It does not block this item.
- No real person's face may enter the repo (C-09).
