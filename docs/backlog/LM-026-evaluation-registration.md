# LM-026 — Evaluation: registration and the reference

- **Status:** todo
- **Type:** feature
- **Size:** L
- **Depends on:** LM-025, LM-058
- **Specs:** domain-evaluation.md §6.4 (R-EV-17…R-EV-19), R-EV-49; registration parts of AC-EV-12…AC-EV-15, AC-EV-28; AC-EV-46 (reference schema part)

## Goal

At step k ≥ 2, find the page transform by registering the page against the stored reference of earlier accepted ink, and define the reference format.

## Scope

**In:** registration with seeds, 0°/180° ambiguity, trimmed iterations and acceptance limits (R-EV-17); the reference: content, grid, schema version and `EVALUATION_VERSION` (R-EV-18), with its **pure binary encode and decode** (this item owns the format); retries register against the same reference (R-EV-19); older references with a known schema accepted and migrated (R-EV-49).

**Out:** storing the reference file (LM-032 treats it as opaque bytes; file location from LM-008).

## Acceptance

- Registration successful for the page similarities of AC-EV-12, the 180° turn of AC-EV-13 and the 2 % anisotropy of AC-EV-14; AC-EV-15: H_10 within 0.02 R, 2 % and 1° after nine independent similarities.
- AC-EV-28's registration part: success with 20 % of earlier ink erased, failure with 50 %.
- A reference stored under an older known schema loads and re-encodes to the current one (AC-EV-46 reference part).

## Notes

- The score parts of AC-EV-12…AC-EV-15 are checked in LM-029.
- Starts only after LM-058 (user decision, 2026-12-02): the measured skeleton jitter and aspect error inform the registration limits before they are built.
