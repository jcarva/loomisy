# LM-031 — Storage foundation: database, file store, write queue and settings

- **Status:** done (#35, PR #40)
- **Type:** feature
- **Size:** L
- **Depends on:** LM-001, LM-008
- **Specs:** capture.md R-CP-30, R-CP-36…R-CP-41, R-CP-43, R-CP-44, R-CP-62 (`DrawingStore`, `FileStore`, `IdAdapter`); product.md R-PR-11, R-PR-12; privacy.md R-PV-11; AC-CP-43 (storage-full part)

## Goal

The generic storage layer the ADR describes: one SQLite database with a migration runner, an atomic file store, the app-wide write queue and the settings store, each behind an adapter with a fake. No drawing or gamification tables yet.

## Scope

**In:**
- Opening the database and the migration runner (R-CP-36, R-CP-43), with the settings table as its first migration.
- `DrawingStore` base with exclusive transactions; `FileStore` with temporary-name-then-rename writes and ordered deletes (R-CP-38, R-CP-39).
- One serial write queue (R-CP-40); stale writes as no-ops (R-CP-41); `STORAGE_FULL` mapping with rollback and partial-file removal (R-CP-44).
- Settings store for R-PR-11 and capture's settings; UI preferences applied in memory first (R-PR-12).
- `IdAdapter` with cryptographic UUID v4 (R-CP-30).
- Fakes for the database and file store that can stop at chosen crash points (used by LM-032, LM-073, LM-033, LM-034).
- Real-SQLite tests the way LM-008 decides (for example `node:sqlite` behind the adapter).

**Out:** record, attempt and gamification tables and their transactions (LM-032, LM-073); start sequence (LM-033); delete-all (LM-034).

## Acceptance

- Migration test: an empty database reaches the current schema; an unknown newer version is reported, not overwritten.
- A queued write and a second write run one after the other, never interleaved.
- A fake "no space" failure at a file write and at a transaction yields `STORAGE_FULL`, no partial file and an unchanged database (the storage part of AC-CP-43).
- Settings round trip for all four R-PR-11 settings.

## Notes

- Kept generic on the architect's advice (2026-12-02): the record, attempt and gamification tables and `loadState` persistence moved to LM-032 (schema v1, safe to change before release).
