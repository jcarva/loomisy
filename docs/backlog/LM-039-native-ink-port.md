# LM-039 — Native ink-extraction port (only if the image-pipeline ADR requires it)

- **Status:** todo
- **Type:** feature
- **Size:** L
- **Depends on:** LM-024, LM-030
- **Specs:** domain-evaluation.md R-EV-5, R-EV-50, R-EV-51, R-EV-52, AC-EV-41, AC-EV-45

## Goal

Meet the performance budget by porting the whole-page stages to native CPU code that gives the same output bit for bit.

## Scope

**In:** a native CPU port of the stages LM-030 names (for example ink extraction and distance fields), following the integer rules; selection between TS and native behind one interface.

**Out:** GPU paths in the scored path (excluded by R-EV-52).

## Acceptance

- AC-EV-41 for the port: ink map and skeleton equal the golden ones bit for bit on the whole fixture set (run on the device, recorded).
- The ported stages meet their share of R-EV-50 on the reference phone; AC-EV-45 as a whole is checked in LM-038.

## Notes

- **Conditional:** pulled in as soon as the LM-030 ADR requires a port, and then runs in parallel with LM-025…LM-029; LM-038 then depends on it. Dropped if the TypeScript path meets R-EV-50. LM-038 keeps a fallback trigger: if AC-EV-45 fails there, this item is pulled in.
- **Needs the user:** the reference phone for timing; the user runs `eas build`.
