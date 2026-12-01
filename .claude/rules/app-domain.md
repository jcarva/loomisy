---
paths:
  - "src/domain/**"
  - ".worktrees/*/src/domain/**"
---
# Rules for the drawing domain (construction, complexity, evaluation, game rules)

- Pure TypeScript. No React, no React Native, no Expo modules, no I/O, no imports from UI or platform layers.
- Deterministic: same input, same output. Time and randomness are injected (clock, seeded RNG).
- Inputs are plain data (landmarks, angles, stroke rasters as typed arrays, settings); outputs are plain data the UI draws.
- Every rule has unit tests; invariants have property-based tests (fast-check), for example "a step's target always contains the previous step's lines" or "an empty drawing never passes".
- Reference tests use the fixed fixtures in `test/fixtures/` (generated faces, calibration drawings) with expected scores and tolerances.
- Every score carries an explanation (per-factor breakdown) that the UI can show.
- Wording in names and comments: "rule-based", "construction", "score"; never "AI".
