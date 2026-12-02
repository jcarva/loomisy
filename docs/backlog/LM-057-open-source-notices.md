# LM-057 — Open-source notices

- **Status:** todo
- **Type:** feature
- **Size:** M
- **Depends on:** LM-035, LM-037, LM-056
- **Specs:** product.md R-PR-66, §17 item 6, AC-PR-57; design-system.md AC-DS-15 (Tabler licence in the notices)

## Goal

A generated, committed notices file covering the shipped JavaScript packages, the native Gradle dependencies (including the ML Kit scanner and Play services libraries) and the landmark model's notice, shown on S-23 and checked for freshness.

## Scope

**In:** choose the generation method (record it in an ADR if the architect thinks it is a lasting decision, §17 item 6); a script that regenerates the file; the committed file; S-23 "Open-source notices" view; a **local** check for the JavaScript part (fails when it differs from a fresh generation).

**Out:** the Gradle part of the generation and its freshness check, which need an Android build: they run in CI (LM-060). There is no Android SDK on WSL2.

## Acceptance

- Locally: the JavaScript part of the check fails on a stale file; S-23 shows the file.
- The committed file lists the JavaScript packages, the ML Kit document scanner and Google Play services Gradle dependencies (generated from a CI build), the landmark model's notice and the Tabler licence (AC-PR-57 content; the CI freshness part is LM-060).

## Notes

- Licence texts come from the packages themselves; the security reviewer checks licence compatibility.
