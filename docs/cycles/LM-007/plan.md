# Plan: LM-007 ADR: test faces source and licence

- Issue: #49 · Branch: `docs/49-adr-test-faces` · Size: S

## Scope

Decide the source and licence of generated test faces (P-11, C-09), the per-file record, how poses up to ±45° yaw and ±20° pitch are covered (construction §10), where fixtures live and how they stay out of production (R-CP-64), and the rule for store material (R-PV-27). No fixture files (LM-011).

## Approval

ADR-0009 accepted as drafted by the user on 2026-12-03 (relayed by the lead). Same day, after the security review (finding S-1), the user decided that store screenshots and marketing use **tier A renders only**. Tier B is excluded for attribution (MIT notice) and real-person risk; tier C is excluded because it carries the same real-person risk as tier B, so using it in public material would need a later amendment with stronger checks. The ADR's §4, Consequences and options table record this. The open slot for a user-provided source stays (§6).

Fix round 1 (2026-12-03) amended the ADR after review: a measurable LM-012 gate (§5: six poses, four pass conditions, partial outcome, user accepts any fallback), LM-012 ordered after a first slice of LM-011, a required per-head pose set, complete manifest entries per tier, a metadata allowlist, one oversized AC-CP-3 fixture, APK resource-name scan, Appendix A rotation order, folder licence notice, an allowlist prompt check, and a note that git history cannot be purged. The ADR Status records re-acceptance at the PR. The construction spec's §10 sentence on ±45°/±20° fixtures now points to ADR-0009, with a dated amendment the user approves in the PR.

## Approach

Research candidate sources against their primary licence pages (checked 2026-12-03) and write [ADR-0009](../../adr/0009-test-faces.md): tier A rendered heads (MPFB 2, CC0 assets only) for exact poses; tier B SFHQ-T2I images made with FLUX.1 [schnell] (MIT) for realism; tier C (our own FLUX.1 [schnell] output) allowed later; an open slot for the user's own source. Rejected: SFHQ parts 1–4 and raw StyleGAN (FFHQ licence chain and real-person derivation), Generated Photos (no redistribution), DigiFace-1M and Face Synthetics (non-commercial), FLAME and BFM (restricted, or untextured when open), MetaHuman (proprietary, heavy toolchain).

## Files

- `docs/adr/0009-test-faces.md` (new)
- `docs/README.md`: link ADR-0009 in the ADR row (added by the lead)
- `docs/specs/domain-construction.md`: §10 sentence on ±45°/±20° fixtures points to ADR-0009 §1 and §5; dated amendment in the status line (user approves in the PR)

## Risks

- Tier A renders may not be detected well by the landmark model; ADR §5 makes LM-012 a measurable gate (fixed poses, 5° tolerance, AC-19's 0.05 r checks) with partial and full fallbacks the user accepts.
- LM-012 waits for LM-011's first slice; rendering it may need Blender and MPFB on the user's machine.
- Tiers B and C carry a small risk of resembling a real person (memorisation in text-to-image models); mitigated by an allowlist prompt check and a recorded human look before commit (git history cannot be purged). Neither is used in store or marketing material (tier A only, user decision 2026-12-03).
- The user may bring their own source; the open slot checks it against the same criteria.

## CI concurrency and ordering

Not applicable.

## Test plan

Docs only (Prettier ignores `docs/` and `*.md`). The `harness` and `pr-check` CI checks stay green. Acceptance is checked by reading: the ADR has Status / Context / Options considered / Decision / Consequences, is linked from `docs/README.md`, quotes licences only by link and paraphrase, and names the user's open slot. The user accepts the ADR.
