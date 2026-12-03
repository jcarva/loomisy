# LM-008 — ADR: on-device storage, with the ADR-0003 retention and backup amendment

- **Status:** done (#17, PR #23)
- **Type:** adr
- **Size:** M
- **Depends on:** —
- **Specs:** capture.md R-CP-36…R-CP-44, R-CP-46, §18 items 3–4; gamification.md R-GM-10, R-GM-31, R-GM-32; privacy.md R-PV-11, R-PV-16, R-PV-17, §12 rows 1 and 3, §13 (storage ADR row); product.md R-PR-11, §17 item 5; domain-evaluation.md R-EV-18, R-EV-49

## Goal

Fix how everything is stored on the phone before the storage layer is built, and correct ADR-0003's retention and backup wording.

## Scope

**In:**
- One SQLite database (`expo-sqlite`, version checked) for records, attempts, the gamification state and settings; `withExclusiveTransactionAsync` for every multi-row write (R-CP-36).
- Schema v1, the migration mechanism, `schemaVersion` and `stateVersion` handling (R-CP-43, R-GM-32), and the handling of an `'invalid'` gamification state (R-CP-26 step 2).
- The settings of R-PR-11 next to capture's settings.
- File layout (`drawings/`, `pending/`, R-CP-37) and, for the reference: file versus blob (R-CP-36 says file), naming and location only. Its encoding and schema belong to evaluation (LM-026); storage treats it as opaque bytes.
- How real SQLite is tested: for example `node:sqlite` behind the `DrawingStore` adapter in Node, versus device-only integration tests.
- Delete-all: one exclusive transaction, then `PRAGMA secure_delete` or a WAL checkpoint plus `VACUUM` (R-PV-16); the library-file allow-list (R-PV-17).
- Storage at rest without app-level encryption (R-PV-11); supersedes ADR-0002's MMKV and `expo-secure-store` lines for this data.
- The ADR-0003 amendment, privacy §12 rows 1 (retention: until the user deletes the drawing) and 3 (no backup or transfer).

**Out:** rows 2 and 4 of the amendment (LM-010); building the layer (LM-031).

## Acceptance

- The ADR is written, linked from `docs/README.md` and accepted by the user; ADR-0002 and ADR-0003 carry a "superseded / amended by" note.
- Every requirement in capture §18 item 3 and privacy §13's storage row is answered or explicitly deferred with a reason.

## Notes

- Written by the architect. No device needed.
