# LM-045 — Sketch canvas, legend and memory-only face image

- **Status:** todo
- **Type:** feature
- **Size:** L
- **Depends on:** LM-015, LM-042
- **Specs:** product.md R-PR-13, R-PR-36…R-PR-39, AC-PR-16, AC-PR-17, AC-PR-18, AC-PR-42; design-system.md R-DS-13…R-DS-17, R-DS-31, R-DS-32, §6 (sketch canvas, legend, Fit control), AC-DS-3, AC-DS-9 (legend part), AC-DS-10, AC-DS-14; domain-evaluation.md R-EV-66; domain-construction.md R-OUT-7

## Goal

The canvas that draws the stored construction over the face photo exactly as evaluation expects: one uniform scale, roll kept, no mirroring, no crop, no rotation, with zoom, pan, view modes and the legend.

## Scope

**In:**
- Pure `viewTransform(contentBox, viewport, zoom, pan)` with clamps (R-PR-39); stable framing on the union of photo and all segments (R-PR-36 item 4).
- React Native Skia canvas drawing `segments` for steps 1..k only, new versus earlier groups through `lineStyle()`, widths fixed in dp at any zoom (R-PR-36, R-PR-37, R-DS-13, R-DS-17); the dim layer over the photo only (R-DS-14, R-DS-32); three view modes (R-PR-38); full-sketch mode for S-06, S-10, S-18 (R-DS-15).
- Pinch, pan, double tap and the Fit control (R-PR-39).
- Legend drawn with the same `lineStyle()`.
- A face-image component with a memory-only cache that writes no file (R-PR-13); the Skia colour space confirmed (design-system §10).
- Canvas accessibility label `product.a11y.canvas` with the new line names.

**Out:** the overlay on the scanned page (LM-054).

## Acceptance

- AC-PR-16, AC-PR-17, AC-PR-18, AC-PR-42, AC-DS-10, AC-DS-14, AC-DS-9's legend part.
- AC-DS-3 by pixel read-back, or by manual sampling of a device screenshot recorded in `verify.md` if the test runner cannot render offscreen.
- Gestures checked by hand (recorded) or later by Maestro.

## Notes

- R-EV-66 makes the canvas a scoring-relevant contract: what the user copies must be the sketch frame.
