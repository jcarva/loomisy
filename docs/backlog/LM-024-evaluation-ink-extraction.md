# LM-024 — Evaluation: ink extraction

- **Status:** done (#37, PR #43)
- **Type:** feature
- **Size:** L
- **Depends on:** LM-022, LM-023
- **Specs:** domain-evaluation.md §5 (R-EV-4…R-EV-12), R-EV-48, R-EV-52; AC-EV-41; stage-level parts of AC-EV-20, AC-EV-25 (b, c), AC-EV-49

## Goal

The whole-page integer pipeline that turns the page into an ink map, skeleton, paper level, clipped share and wide areas: the TypeScript reference implementation that defines the result.

## Scope

**In:** integer reference pipeline (R-EV-5); luma (R-EV-6); border (R-EV-7); background and hysteresis ink thresholds raised by paper noise (R-EV-8); skeleton (R-EV-9); paper level and glare share (R-EV-10); wide marks and `wideArea` (R-EV-11); the stage outputs (R-EV-12); the outer and inner whole-page distance fields (this item owns them, so the timing in LM-030 and LM-058 covers all whole-page work, R-EV-50).

**Out:** ball search and everything after (LM-025 onward); a native port (LM-039).

## Acceptance

- AC-EV-41: ink map and skeleton equal the stored golden ones bit for bit on the fixture set.
- Stage level: a blank page with grain gives a skeleton length under `INK_MIN_FRAC`; a uniform grey-20 page has paper level under `PAPER_MIN`; a page 30 % clipped has a clipped share over `CLIP_MAX` (inputs of AC-EV-20); the shaded patch of AC-EV-25 (b) has `wideArea` ≥ 90 % of its area and (c) removes the same pixels; grain σ 3 and 6 keep ink pixels ≤ 1.5 × the grain-free case (AC-EV-49).
- Pure and deterministic (R-EV-48).

## Notes

- LM-030 times this stage on the reference phone to decide TypeScript versus a native port; LM-058 runs it on the first real scans.
- Uses the renderer core (LM-023) with hand-made polylines; construct-based pose sets are not needed here.
