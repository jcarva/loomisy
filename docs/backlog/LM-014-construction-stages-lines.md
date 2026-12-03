# LM-014 — Construction: stages, lines and output

- **Status:** done (#34, PR #41)
- **Type:** feature
- **Size:** L
- **Depends on:** LM-013, LM-003
- **Specs:** domain-construction.md R-IN-6, R-MOD-7, §6 (R-ST-1…R-ST-5), §8 (R-OUT-1…R-OUT-5, R-OUT-7…R-OUT-10), Appendix B; AC-2, AC-3, AC-6, AC-6b, AC-7, AC-8, AC-9, AC-10, AC-17, AC-18 (construct part)

## Goal

Complete `construct`: visibility, the ten stages and their lines in image and head-normalised coordinates, sampled and rounded as the spec says.

## Scope

**In:**
- Visibility rules (R-MOD-7), including side ovals, far ear and far jaw cut-offs.
- The ten stages S1–S10 with line IDs, roles, `nameKey`s, title and instruction keys (R-ST-1…R-ST-4); landmark-based eyes, nose base and mouth (R-ST-1, R-ST-2).
- Output shape `{ ok, model, stages }` and rejection `{ ok: false, reason, messageKey }` (R-OUT-1, R-IN-6); `segments` and `segmentsHead` (R-OUT-3); hidden lines left out (R-OUT-4); anchors (R-OUT-5); sampling and clipping (R-OUT-8, Appendix B); rounding (R-OUT-9); JSON-serialisable (R-OUT-10).
- R-ST-5's coincident lines documented in code for evaluation.

**Out:** `planSteps` (LM-015); rendering (LM-045).

## Acceptance

- AC-2, AC-3, AC-6, AC-6b, AC-7, AC-8, AC-9, AC-10, AC-17 (with LM-003's text check), and AC-18's construct part (no NaN; every point within the image extended by r; rule-hidden lines match R-MOD-7).
- Stored reference fixtures compared with 0.02 px tolerance (R-DET-2).

## Notes

- Stage titles and line names come from the text-draft spec PR, which must be merged first (see LM-003 Notes).
