# LM-023 — Synthetic page renderer: core

- **Status:** done (#26, PR #33)
- **Type:** test-data
- **Size:** L
- **Depends on:** LM-001
- **Specs:** domain-evaluation.md §16 (inputs, golden values), §17.1 ("clean render"); capture.md R-CP-61

## Goal

A test-only renderer that draws given polylines onto a blank page like pencil on paper, with seeded perturbations, so the evaluation stages can be tested in Node without photos. It takes plain polylines, so it does not wait for the construction module.

## Scope

**In:**
- Render polylines (with a role per line) onto an RGBA page of a given paper size: stroke width and darkness, paper grain, light gradient, soft and hard shadows, glare, blur, noise.
- Placement: scale, position, lean, page similarity (rotation, scale, translation) and anisotropy between photos, 90°/180° turns.
- Line perturbations: shift along the normal, scale an oval, drop a line, partial arcs, ellipses, stray strokes, hatching, shaded patches, erasures, multi-pass strokes.
- A seeded random generator, in test code only.
- Golden-value tooling: compute and store expected fields in Node; regenerate on a version bump with a reviewable diff.

**Out:** construct-based pose sets (LM-072); the checker itself.

## Acceptance

- The same seed gives the same page buffer, byte for byte.
- A clean render's dark pixels lie within one stroke width of the input polylines.
- The renderer lives outside the app's source and is not in the production bundle.

## Notes

- Split on the architect's advice (2026-12-02) to shorten the critical path: LM-024 needs only this core.
