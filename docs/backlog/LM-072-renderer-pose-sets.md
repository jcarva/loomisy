# LM-072 — Synthetic page renderer: construct-based pose sets

- **Status:** todo
- **Type:** test-data
- **Size:** M
- **Depends on:** LM-015, LM-023
- **Specs:** domain-evaluation.md §16 (synthetic drawings), §17.1 ("clean render", "every pose set"); domain-construction.md AC-1 (synthetic landmarks), R-STEP-2

## Goal

Feed the renderer core with real constructions: run `construct` on synthetic landmarks and `planSteps` for each N, and render the targets of steps 1..k for every pose set.

## Scope

**In:** helpers that build the "every pose set" inputs (yaw ∈ {−45, −20, 0, 20, 45}°, pitch ∈ {−20, 0, 20}°, roll ∈ {−20, 0, 20}°, every N, every k); a step-by-step render of steps 1..k (cumulative targets, R-STEP-2); per-line targeting of perturbations by line ID; the generated-face construction fixtures when LM-035 provides them (AC-EV-5).

**Out:** the core renderer (LM-023).

## Acceptance

- A test renders every pose set for every N and k without error, and each clean render's dark pixels lie within one stroke width of that step's target segments.

## Notes

- Needed from LM-025 on (ball fit across poses).
