# Plan: LM-008 Decide on-device storage and amend ADR-0003

- Issue: #17 · Branch: `docs/17-adr-storage` · Size: M
- Written 2026-12-02 by the architect, against `main` 3d28b43 (LM-001 merged: Expo SDK `~58.1.1`, Node 26, Jest projects `node` and `app`; no storage library installed; `src/` has only `domain/math` and `ui/`).

## Scope

Restated from [LM-008](../../backlog/LM-008-adr-storage.md). A docs-only item:

- **New** `docs/adr/0006-on-device-storage.md` (next free number; no other worktree claims 0006).
- **ADR-0002:** status note "Storage row superseded by ADR-0006" and an inline marker on the Storage row.
- **ADR-0003:** status note "Amended by ADR-0006 (Decision bullet 2, Consequence bullet 2)" and an inline marker on both lines. The replacement text lives in ADR-0006; the rest of ADR-0003 is unchanged.
- **`docs/README.md`:** add 0006 to the ADR row.

**Not done:** privacy §12 rows 2 and 4 (scanner ADR, LM-010); the reference's encoding and schema (LM-026); building anything (LM-031, LM-032, LM-073, LM-033, LM-034); `dataExtractionRules` and the iOS backup exclusion (LM-040, the iOS item); no package is installed here.

## Requirements the ADR answers

| ID | What the ADR must say |
|---|---|
| R-CP-36 | Library and version; one database; exclusive transactions; files, never blobs; settles ADR-0002's MMKV line |
| R-CP-37 | Directory layout and file names |
| R-CP-38 | `DrawingStore` and `FileStore` over which ports; where fakes live |
| R-CP-39 | Temporary name then rename; delete after commit |
| R-CP-40 | The serial write queue (where it sits relative to transactions) |
| R-CP-41 | Stale-write check inside the transaction |
| R-CP-42 | How a raw record is assembled from rows for `loadRecord`; quarantine without a flag column |
| R-CP-43 | Three version layers: database schema, record `schemaVersion`, reference schema (opaque to storage) |
| R-CP-44 | `STORAGE_FULL` mapping (SQLite `SQLITE_FULL`, file `ENOSPC`) |
| R-CP-46, §18 item 4 | Retention amendment (privacy §12 row 1) |
| Capture §18 item 3 | Library, schema, migrations, invalid gamification state, MMKV; **reference encoding deferred to LM-026** (reason: evaluation owns the format; storage stores opaque bytes) |
| R-GM-10 | Award, streak and step result in one exclusive transaction |
| R-GM-31 | Where the state object lives; size note (no 2 MB limit in SQLite) |
| R-GM-32 | `stateVersion` handled by pure `loadState`; what the app does on `'invalid'` |
| R-PV-11 | No app-level encryption; supersedes `expo-secure-store` for this data |
| R-PV-16 | Delete-all transaction and the database clean-up after it |
| R-PV-17 | The library-file allow-list: rule, format, home; names deferred to LM-010 |
| Privacy §12 rows 1, 3 | Exact amendment text |
| Privacy §13 storage row | The four items above (R-PV-16, R-PV-17, R-PV-11, §12 rows 1 and 3) |
| R-PR-11, product §17 item 5 | Product settings in the same settings table; cleared in the delete-all transaction |
| R-EV-18 | The reference is one opaque file per pass; name and location |
| R-EV-49 | No storage-level migration of references; re-stored by the next normal pass |

ADR-0006 ends with this table as a **traceability table**: each ID, the ADR section that answers it, or "deferred to LM-NNN" with the reason.

## Proposed decisions (for the ADR's Options / Decision)

1. **Library: `expo-sqlite` `~58.0.18`** (SDK 58 `bundledNativeModules.json` and the SDK 58 docs page, checked 2026-12-02), MIT, Expo module (New Architecture), native, so a development build (already the route). No config plugin entry: the defaults suit (SQLCipher off, FTS unused). Files through **`expo-file-system` `~58.0.16`** (same source, MIT). Both installed by LM-031 with `npx expo install`. *Rejected:* MMKV and AsyncStorage (no cross-key transaction; size limits, R-CP-36); `op-sqlite` (third-party, no gain); JSON files (atomic per file only).
2. **One database** `loomisy.db` in `expo-sqlite`'s default directory (Android `files/SQLite/`), WAL journal mode (persistent in the file, so it applies to every connection).
3. **`withExclusiveTransactionAsync` for every write** (not only multi-row ones: one rule, fewer mistakes). Caveat from the Expo docs: it runs on a **separate connection**, so per-connection pragmas (`foreign_keys`, `secure_delete`) do not apply inside it. Consequence: the schema uses **no foreign-key cascades**; the store deletes child rows explicitly, and a test checks no orphan rows remain.
4. **Write queue:** one JavaScript promise queue in the storage layer wraps every write (transaction plus its file steps), R-CP-40. Stale-write checks (R-CP-41) run as the first read inside the transaction.
5. **Schema v1 outline** (records stored as JSON documents, validated by the pure loaders; scalar columns only where the store queries):

   | Table | Columns | Notes |
   |---|---|---|
   | `drawings` | `drawing_id` TEXT PK, `created_at` INT, `state` TEXT, `record` TEXT (JSON: every R-CP-29 field except `attempts` and the locked bulk) | Rewritten by each transition |
   | `drawing_locked` | `drawing_id` TEXT PK, `locked` TEXT (JSON: `constructInput`, `construction`, `steps`, `rating`) | Written once at creation (R-CP-31); 50–150 kB not rewritten per pass |
   | `attempts` | `attempt_id` TEXT PK, `drawing_id` TEXT, `seq` INT, `attempt` TEXT (JSON) | Append-only (R-EV-61); index on `(drawing_id, seq)` |
   | `gamification` | `id` INT PK CHECK (`id` = 1), `state` TEXT (JSON, R-GM-31) | Absent row = initial state (R-GM-32) |
   | `gamification_invalid` | `saved_at` INT, `raw` TEXT | Only on an invalid state (decision 8) |
   | `settings` | `key` TEXT PK, `value` TEXT (JSON) | Keys: `onboardingDone`, `paperDefault`, `guidanceSeen`, `stepViewMode` (R-PR-11, R-CP-37) |

   The store assembles the three drawing rows into the raw object `loadRecord` takes; a JSON parse error or a missing part gives `'invalid'`, so a quarantined record is just a row that fails to load, left untouched and deletable by `drawing_id`. *Rejected:* one JSON row per drawing (rewrites the bulk and a growing attempts array per pass); fully normalised tables (doubles the validation the pure loaders already do).
6. **Migrations:** database schema version in `PRAGMA user_version`; an ordered list of SQL steps; each step plus its `user_version` bump in one exclusive transaction. A file newer than the app knows is **not touched**: the open fails with `STORE_UNAVAILABLE` (R-CP-26 step 1; nothing deleted, R-CP-49).
7. **Versions:** three layers, each owned once. Database schema: `user_version` (storage). Record `schemaVersion`: inside the JSON, migrated by pure `loadRecord` (R-CP-43). `stateVersion`: inside the state JSON, migrated by pure `loadState` (R-GM-32). Reference schema and `EVALUATION_VERSION`: inside the reference bytes (LM-026); storage never reads them (R-EV-18, R-EV-49).
8. **Invalid gamification state (R-GM-32): user decision, see below.** Recommendation: in the start-sequence step 6 transaction, copy the raw value to `gamification_invalid`, start from the initial state, and let `reconcileAwards` re-award every finished drawing still on the phone; the streak restarts at 0; the home screen shows a one-time notice. Never silently dropped, never blocks the app.
9. **File layout** (under the app files directory, `Paths.document`):
   - `drawings/<drawingId>/face.jpg`: working photo.
   - `drawings/<drawingId>/ref-s<sheet>-k<stepIndex>.bin` (capture R-CP-25; corrected in fix round 1): the reference, named by sheet and step, so each pass writes a new name before its commit and deletes the old one after (R-CP-25, R-CP-47). Opaque bytes.
   - `pending/<attemptId>.rgba`: pending page (already named so in privacy row 11).
   - Cache: `capture/` for the draft working photo; libraries' own cache sub-folders (names verified in LM-010).
   - Every write goes to `<name>.tmp` in the same folder, then rename (same file system, atomic). Leftover `.tmp` files are unreferenced, so R-CP-49 removes them.
10. **Testing real SQLite:** a minimal `SqlDriver` port (exec, run, get, all, exclusive transaction). The app driver wraps `expo-sqlite`; a **test-only driver wraps `node:sqlite`** (Node 26, stability 1.2 release candidate, no flag) in `test/support/`, never in `src/`, so Metro never bundles it. It opens a second connection for exclusive transactions to mirror Expo's separate connection. Migrations, transactions, `STORAGE_FULL` (forced with `PRAGMA max_page_count`) and delete-all run on real SQLite in the Jest `node` project. The thin `expo-sqlite` driver is checked on the phone in LM-031's verify (and by Maestro flows once LM-005/LM-006 exist). *Rejected:* device-only (slow, not in CI); `better-sqlite3` (native build, extra dependency).
11. **Delete-all (R-PV-16):** one exclusive transaction deletes all rows of `drawings`, `drawing_locked`, `attempts`, `gamification`, `gamification_invalid` and `settings`. After commit, on the main connection: `PRAGMA wal_checkpoint(TRUNCATE)`, `VACUUM`, `PRAGMA wal_checkpoint(TRUNCATE)`. *Rejected:* `PRAGMA secure_delete` alone (per connection, so it would not cover the exclusive-transaction connection, and the WAL still holds old pages until a checkpoint).
12. **Library-file allow-list (R-PV-17):** a committed data file (proposed `src/platform/storage/libraryFiles.ts`, created by LM-034) of entries `{ pattern, owner, whyNoFaceData, checkedIn }`, relative to the app data directory. The ADR states the rule (only library-owned files holding no face data; each entry needs a source) and the two known kinds (ML Kit `transport-runtime` event database; any ML Kit installation identifier). **Exact names deferred to LM-010** (reason: they must be read on a device). LM-034's AC-PV-5 check uses the list.
13. **At rest (R-PV-11):** Android file-based encryption only; no SQLCipher, no `expo-secure-store`, no MMKV for any v1 data. ADR-0002's Storage row becomes: "`expo-sqlite` for records, attempts, gamification state and settings; files in app-private storage (ADR-0006)".
14. **ADR-0003 amendment text** (verbatim from privacy §12):
    - Row 1, replacing Decision "Photos are kept in the app's private storage only as long as a drawing needs them, and the user can delete them.": "A drawing's face photo and the data derived from it (landmarks and pose, construction, steps, rating, reference) are kept in the app's private storage **until the user deletes the drawing, finished or not, or all data** (capture R-CP-46, PQ-1, PQ-2). Step scans are deleted once checked. Nothing is kept outside the app's private storage, except the scanner's own camera photo, which stays inside Google Play services outside the app's control (accepted exception R-EV-64)."
    - Row 3, replacing Consequence "No cloud backup in v1; a later backup or account feature needs its own ADR and privacy review.": "No backup or transfer in v1: Android Auto Backup is off (`allowBackup` false) and device-to-device transfer is excluded (data extraction rules) (privacy R-PV-21, R-PV-22); the iOS build excludes its data from backup (R-PV-24); a new or reset phone starts the app fresh. A later backup, transfer, export or account feature needs its own ADR and privacy review."

## Decisions needing the user

1. **Invalid gamification state** (decision 8). Options: (a) **recommended:** keep a raw copy, rebuild awards from the drawings still on the phone, streak to 0, one-time notice; (b) the same without a notice (silent, against C-08's spirit); (c) block writes until the user resets (strands a user over a bug). Option (a) needs one new text key (proposed `gamification.state.reset`, "Your points were rebuilt from your saved drawings. Your streak starts again.") and a note on privacy inventory row 17 that a copy of an invalid state is kept until delete-all. Both are small spec changes for the analyst after acceptance.
2. **Accepting ADR-0006**, including the in-place markers on ADR-0002 and ADR-0003 (status line plus a marker on each changed line; the old text stays readable).
3. Minor, recommendation only: a database newer than the app (a downgrade) shows `STORE_UNAVAILABLE`, whose "try again" cannot help. Acceptable for v1 (downgrades need sideloading).

## Files

| File | Change |
|---|---|
| `docs/adr/0006-on-device-storage.md` | New: Status (Proposed until the user accepts) / Context / Options considered / Decision / Consequences / Traceability |
| `docs/adr/0002-expo-managed-workflow.md` | Status note and Storage-row marker |
| `docs/adr/0003-on-device-processing.md` | Status note and markers on Decision bullet 2 and Consequence bullet 2 |
| `docs/README.md` | ADR row lists 0006 |

## Risks

- `node:sqlite` is a release candidate and its bundled SQLite differs from the one in `expo-sqlite`; the SQL used must stay plain (no extensions, no version-specific pragmas). Jest's `node` project must resolve `node:sqlite`; LM-031 confirms it first.
- The separate-connection caveat of `withExclusiveTransactionAsync` is from the Expo docs; LM-031 confirms it on the phone (the no-cascade design is safe either way).
- `VACUUM` needs free space up to the database size; after delete-all the database is near empty, so this is small. A `VACUUM` failure is reported but does not undo the delete (data already gone from the tables).
- Allow-list names and library cache folder names are unknown until LM-010.

## CI concurrency and ordering

Not applicable.

## Test plan

| Acceptance criterion | Check |
|---|---|
| The ADR is written | File exists with the five sections of `.claude/rules/docs.md`; reviewer reads it against the requirements table above |
| Linked from `docs/README.md` | `npm run harness:validate` (V7: every internal markdown link resolves); grep the README ADR row for `0006-on-device-storage.md` |
| ADR-0002 and ADR-0003 carry the note | grep both for `ADR-0006` in the status line and at each changed line; V7 resolves the links |
| Every requirement of capture §18 item 3 and privacy §13's storage row answered or deferred with a reason | The ADR's traceability table: one row per ID of the requirements table above, each pointing at an ADR section or "deferred to LM-NNN" with a reason (reference encoding to LM-026; allow-list names and cache folder names to LM-010). The reviewer checks no ID is missing |
| Amendment text matches privacy §12 rows 1 and 3 | Diff the two quoted paragraphs in ADR-0006 against privacy.md §12 (exact match) |
| Honest wording (C-08) | grep ADR-0006 for "AI", "smart", "intelligent", "encrypted" (only in "no app-level encryption"), "permanently" |
| Accepted by the user | The user reads ADR-0006 and sets its status to Accepted with the date (or tells the lead to); then the PR is merged |
| No regression | `npm run harness:check` green (docs-only change; `npm run verify` not affected, Prettier ignores `docs/`) |
