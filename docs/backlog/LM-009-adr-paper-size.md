# LM-009 — ADR: paper sizes and Letter regions

- **Status:** done (#25, PR #29)
- **Type:** adr
- **Size:** S
- **Depends on:** —
- **Specs:** capture.md R-CP-13, R-CP-20, §17 (`LETTER_REGIONS`), §18 item 2, PQ-8; domain-evaluation.md R-EV-55, §19 item 3, EQ-16

## Goal

Record the paper list, how the default is chosen from the device region, and the stored page size and orientation.

## Scope

**In:**
- The fixed list of five sizes with their millimetre dimensions (PQ-8).
- `LETTER_REGIONS` derived from the Unicode CLDR paper-size data, committed as a constant, with the CLDR version used.
- How the device region is read (`RegionAdapter`, capture R-CP-62) and the fallback when it is unknown.
- The stored page size and orientation (R-CP-18, R-CP-20, R-EV-55).

**Out:** the `defaultPaperFor` code (LM-021).

## Acceptance

- The ADR is written, linked from `docs/README.md` and accepted by the user, and lists the regions with the CLDR release it came from.

## Notes

- Written by the architect; facts from CLDR, not from memory.
