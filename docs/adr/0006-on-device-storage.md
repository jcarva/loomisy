# ADR-0006: On-device storage

- **Status:** Proposed (architect, 2026-12-02). The user accepts it at the PR. Plan approved by the user on 2026-12-02 ([LM-008 plan](../cycles/LM-008/plan.md)).
- **Supersedes:** the Storage row of [ADR-0002](0002-expo-managed-workflow.md) (MMKV, `expo-secure-store`) for all v1 data.
- **Amends:** [ADR-0003](0003-on-device-processing.md), Decision bullet 2 (retention) and Consequence bullet 2 (backup), with the wording of [privacy.md](../specs/privacy.md) §12 rows 1 and 3.

## Context

The approved specs need these things from storage:
- Drawing records, their attempts, the gamification state and the settings are written together. A step result, its streak update and, for the last step, the award must be one atomic write ([capture.md](../specs/capture.md) R-CP-25, R-CP-36; [gamification.md](../specs/gamification.md) R-GM-10).
- Images and references are files ([capture.md](../specs/capture.md) R-CP-36, R-CP-37). The reference's format belongs to evaluation (LM-026); storage keeps it as opaque bytes.
- Loading and migration of a record and of the gamification state are pure functions (`loadRecord`, R-CP-42; `loadState`, R-GM-32). Storage provides the raw values and acts on `'invalid'`.
- Delete-all is one transaction and leaves no deleted rows in the database file ([privacy.md](../specs/privacy.md) R-PV-15…R-PV-17).
- No app-level encryption is added (R-PV-11).

[ADR-0002](0002-expo-managed-workflow.md) proposed MMKV and `expo-secure-store`. Neither can write several keys in one transaction. [ADR-0003](0003-on-device-processing.md) says photos are kept "only as long as a drawing needs them" and says nothing about device-to-device transfer. The user's later decisions changed both (PQ-1, PQ-2, VQ-2).

Development runs on Linux (WSL2). Tests run in Node under Jest. iOS is checked only in cloud builds.

## Options considered

**Library**
1. **`expo-sqlite`**: SQLite as an Expo module, with exclusive transactions. *Chosen.*
2. MMKV or AsyncStorage: no transaction across keys. AsyncStorage on Android also has size limits (about 6 MB in total, about 2 MB per value). Both would need a "streak applied" flag and a repair pass at start (R-CP-36).
3. JSON files written with write-then-rename: atomic per file only.
4. `op-sqlite`: a third-party package with no gain here.

**Record layout**
1. **JSON documents checked by the pure loaders, with the locked bulk and the attempts in their own tables.** *Chosen.*
2. One JSON row per drawing: every step pass rewrites 50–150 kB and an attempts array that keeps growing.
3. Fully normalised tables: they duplicate the checks the pure loaders already do.

**Database clean-up after delete-all**
1. **WAL checkpoint, then `VACUUM`, then a second checkpoint.** *Chosen.*
2. `PRAGMA secure_delete` only. It is set per connection, so it would not cover the separate connection of the exclusive transaction. The WAL file would also keep the old pages until a checkpoint.

**Testing real SQLite**
1. **`node:sqlite` behind a small driver port, in Jest, plus a check of the thin `expo-sqlite` driver on the phone.** *Chosen.*
2. Tests on the device only: slow, and not possible in CI.
3. `better-sqlite3`: a native build and one more dependency.

**Invalid gamification state (R-GM-32)**
1. **Keep a copy of the bad data, rebuild the awards from the finished drawings still on the phone, restart the streak at 0, and show a one-time notice.** *Chosen* by the user (2026-12-02).
2. The same without a notice: the user is not told (against the spirit of C-08).
3. Block writes until the user resets: one bug would strand the user.

**Encryption at rest**
1. **Android file-based encryption only.** *Chosen* (R-PV-11).
2. SQLCipher, or `expo-secure-store` for keys: adds cost and key handling and protects nothing extra on a locked phone. It would also invite claims the app must not make (R-PV-38).

## Decision

### 1. Library and versions

Versions checked on 2026-12-02 in Expo SDK 58's `bundledNativeModules.json` and the SDK 58 docs:

| Package | Version | Licence | Notes |
|---|---|---|---|
| `expo-sqlite` | `~58.0.18` | MIT | Expo module (New Architecture). Native, so it needs a development build, which is the route anyway (ADR-0002). No config plugin entry: the defaults suit us (SQLCipher off; FTS on but unused). |
| `expo-file-system` | `~58.0.16` | MIT | Files in the app's private storage. |

LM-031 installs both with `npx expo install`. The installed version wins if it moved within the range.

### 2. One database

- One database, `loomisy.db`, in `expo-sqlite`'s default directory (on Android, `files/SQLite/`).
- WAL journal mode. The mode is stored in the database file, so every connection uses it.
- It holds records, attempts, the gamification state and settings. MMKV, AsyncStorage and `expo-secure-store` are not used for any v1 data.

### 3. Transactions and the write queue

- **Every data write** runs in `withExclusiveTransactionAsync` (R-CP-36, R-CP-39). This includes single-row writes, so there is one rule to follow. The only exceptions are the maintenance statements of §10 (WAL checkpoints and `VACUUM`). They cannot run inside a transaction, so they run on the main connection, still inside the write queue.
- Expo documents that this transaction runs on a **separate connection**. Per-connection pragmas, such as `foreign_keys`, do not apply inside it. Therefore the schema uses **no foreign-key cascades**: the store deletes child rows explicitly, and a test checks that no orphan rows remain.
- Each call may open a connection. LM-031 measures the cost per call on the reference phone; if it is too high, LM-031 brings it back to the architect.
- **Write queue (R-CP-40):** one JavaScript promise queue in the storage layer. It wraps each write: the file steps before the transaction, the transaction, and the file deletes after it. It also wraps the maintenance statements of §10.
- **Stale writes (R-CP-41):** the first statement in the transaction reads the target record. If the record is missing, or the pending `attemptId` does not match, the transaction ends as a no-op before any gamification change.
- **The award (R-GM-10):** the step result, the streak update and, for the finishing pass, the award are one exclusive transaction.

### 4. Schema v1

Records are JSON documents, checked by the pure loaders. Scalar columns exist only where the store queries them.

| Table | Columns | Notes |
|---|---|---|
| `drawings` | `drawing_id` TEXT PK, `created_at` INT, `state` TEXT, `record` TEXT (JSON: every R-CP-29 field except `attempts` and the locked bulk) | Rewritten by each transition |
| `drawing_locked` | `drawing_id` TEXT PK, `locked` TEXT (JSON: `constructInput`, `construction`, `steps`, `rating`) | Written once, at creation (R-CP-31) |
| `attempts` | `attempt_id` TEXT PK, `drawing_id` TEXT, `seq` INT, `attempt` TEXT (JSON) | Append-only (R-EV-61); index on `(drawing_id, seq)` |
| `gamification` | `id` INT PK CHECK (`id` = 1), `state` TEXT (JSON, R-GM-31) | No row means the initial state (R-GM-32) |
| `gamification_invalid` | `saved_at` INT, `raw` TEXT, `rebuild_done` INT (0 or 1), `notice_shown` INT (0 or 1) | Written only when the state is invalid (§7) |
| `settings` | `key` TEXT PK, `value` TEXT (JSON) | User settings: `onboardingDone`, `paperDefault`, `guidanceSeen`, `stepViewMode` (R-PR-11, R-CP-37). Internal key: `dbCleanupPending` (§10) |

- **Loading (R-CP-42):** the store joins a drawing's three parts into the raw object that `loadRecord` takes. A JSON parse error or a missing part gives `'invalid'`.
- **Gamification state:** a JSON parse error in `gamification.state` counts as `'invalid'`, the same as a value `loadState` rejects (§7).
- A **quarantined** record is a row that fails to load. It is left untouched and can be deleted by `drawing_id`. It has no flag column.
- **Size:** the gamification state is one JSON value. With about 150 bytes per award, thousands of awards stay well inside SQLite's limits, and the 2 MB AsyncStorage concern of R-GM-31 does not apply.

### 5. Migrations and versions

- **Database schema:** the version is `PRAGMA user_version`. Migrations are an ordered list of SQL steps. Each step and its `user_version` bump run in one exclusive transaction.
- **Database newer than the app:** if `user_version` is higher than the app knows (a downgrade), the database is **not touched**. Opening fails with `STORE_UNAVAILABLE`, and nothing is deleted (R-CP-26 step 1, R-CP-49). The "Try again" action cannot fix this case; the user accepted this for v1 on 2026-12-02 (downgrades need sideloading).
- **Version layers.** Each layer has one owner:

  | Layer | Where it is stored | Who migrates it |
  |---|---|---|
  | Database schema | `user_version` | Storage's migration runner |
  | Record `schemaVersion` | Inside the record JSON | The pure `loadRecord` (R-CP-43) |
  | `stateVersion` | Inside the state JSON | The pure `loadState` (R-GM-32) |
  | Reference schema and `EVALUATION_VERSION` | Inside the reference bytes | Evaluation, LM-026. Storage never reads them (R-EV-18). |

- **Older references (R-EV-49):** storage does not migrate reference files. An older reference is decoded by evaluation and saved in the current format by the next pass, through the normal pass write.

### 6. Files

Paths are relative to the app files directory (`Paths.document`):

| Path | Content |
|---|---|
| `drawings/<drawingId>/face.jpg` | Working photo (R-CP-46) |
| `drawings/<drawingId>/ref-s<sheet>-k<stepIndex>.bin` | The reference, named as in capture R-CP-25. One file per pass. The name is unique: a step passes at most once per sheet, and a restart increments the sheet. Opaque bytes (R-CP-47, R-EV-18) |
| `pending/<attemptId>.rgba` | Pending page (R-CP-48) |
| cache `capture/` | Draft working photo (R-CP-37) |
| Each library's own cache sub-folder | Transient library files. LM-010 confirms the names. |

- **Write order (R-CP-39):** every file is written to `<name>.tmp` in the same folder, then renamed. The rename stays on one file system, so it is atomic.
- A file that a transaction will reference is complete before that transaction. A superseded file, such as the old reference, is deleted after the commit.
- Leftover `.tmp` files are not referenced by any record, so the start clean-up removes them (R-CP-49).
- Images and references are never stored as database blobs.

### 7. Invalid gamification state (R-GM-32)

The trigger: at R-CP-26 step 2, `loadState` returns `'invalid'`, or the stored JSON does not parse (§4). The start sequence carries on.

1. **Reset: the first write of the start sequence.** It is a dedicated exclusive transaction, run through the write queue after step 3 and **before step 5**. In it, the store:
   - inserts `{ saved_at, raw, rebuild_done: 0, notice_shown: 0 }` into `gamification_invalid`;
   - deletes the `gamification` row, so the state is the initial one.
2. **Recovery (step 5, R-CP-27)** then works on the initial state, as usual. A recovered non-finishing pass applies `recordStepPass` to it. A recovered finishing pass gets no award there; step 6 awards it.
3. **Rebuild (step 6).** In the step 6 transaction, `reconcileAwards` awards every finished drawing still on the phone, with its stored `points` and `finishedOn` (R-GM-12). If a `gamification_invalid` row has `rebuild_done = 0`, the same transaction then:
   - sets the streak to the initial `{ current: 0, longest: 0, lastActiveDate: null }`, keeping the rebuilt awards;
   - sets `rebuild_done = 1`.

   So the streak restarts at 0, even though `reconcileAwards` and recovery applied streak days on the way. Awards of drawings that were already deleted are lost.
4. **Crash safety.** A crash after step 1 leaves `rebuild_done = 0`. At the next start the state loads as valid (it is the initial state, perhaps with recovered streak days), and step 6 still finds the marker and finishes the rebuild.
5. **Failure.** If the reset transaction fails, the app enters R-CP-26's start-error state. Its "Try again" re-runs the reset only if it has not committed, then steps 5–6.
6. **Notice.** While a `gamification_invalid` row has `rebuild_done = 1` and `notice_shown = 0`, the home screen shows a one-time notice: "Your points were rebuilt from your saved drawings. Your streak starts again." It then sets `notice_shown = 1` in a small transaction. A crash before that shows the notice again at the next start, never zero times.
7. The raw copy is never read back by the app. Delete-all clears the table.

### 8. Storage full (R-CP-44)

- The SQLite driver maps `SQLITE_FULL` to `STORAGE_FULL`. The file store maps `ENOSPC` the same way.
- The transaction rolls back. The write then removes its own `.tmp` files, and any file it already renamed into place that no committed record references.
- Anything left after a crash is an orphan, removed at the next start (R-CP-49).

### 9. Adapters and tests (R-CP-38)

- **`DrawingStore`** runs on a small `SqlDriver` port with five operations: exec, run, get, all and exclusive transaction.
  - The app's driver wraps `expo-sqlite`.
  - A **test-only driver wraps `node:sqlite`** (Node 26, stability 1.2 "release candidate", no flag needed). It lives in `test/support/`, never in `src/`, so Metro never bundles it.
  - To mirror Expo's separate connection, the test driver uses a **temporary database file per test**, in WAL mode, with two connections on it: the main one and one for exclusive transactions. It does not use `:memory:`, because two `:memory:` connections are two separate databases.
- **`FileStore`** wraps `expo-file-system`.
- Both adapters have fakes that can stop at chosen crash points.
- These run against real SQLite in the Jest `node` project: migrations, transactions, `STORAGE_FULL` (forced with `PRAGMA max_page_count`) and delete-all.
- The SQL stays plain: no extensions and no version-specific pragmas, because the SQLite in Node and the one in `expo-sqlite` differ.
- The `expo-sqlite` driver is checked on the phone in LM-031's verify, and later by Maestro flows.

### 10. Delete all data (R-PV-16, R-PV-17)

1. **The transaction.** One exclusive transaction, in this order:
   - it deletes every row of `drawings`, `drawing_locked`, `attempts`, `gamification`, `gamification_invalid` and `settings`;
   - it then inserts the settings row `dbCleanupPending`.

   This covers R-PV-15 items 1, 3 and 4. The four R-PR-11 settings and capture's settings live in `settings`, so they are cleared with the rest (product §17 item 5). With no `gamification` row, `loadState` gives the initial state, as on a fresh install. If the transaction fails, nothing is deleted (R-PV-16).
2. **The database clean-up**, after the commit, still inside the write queue, on the main connection:
   - the main connection has a short busy timeout (`PRAGMA busy_timeout`, about 2 s, value set in LM-031);
   - store reads issued during the clean-up wait for it to finish;
   - it runs `PRAGMA wal_checkpoint(TRUNCATE)`, then `VACUUM`, then `PRAGMA wal_checkpoint(TRUNCATE)`. The database file and the WAL then hold no deleted rows;
   - it **fails** if either checkpoint returns `busy` ≠ 0, `log` = -1 (the checkpoint could not run) or `log` ≠ `checkpointed`, or if `VACUUM` raises an error;
   - on success, a small exclusive transaction deletes `dbCleanupPending`.
3. **Files** are deleted, then memory is reset (R-PV-16 steps 3–4).
4. **Outcome.** S-22 reports success once the transaction has committed and the files are deleted. A clean-up failure does not change that: the deleted rows stay deleted, the failure is logged as a code only (R-PV-12), and `dbCleanupPending` stays.
5. **Retry at start.** At every start, right after R-CP-26 step 1 (the store opened), if `dbCleanupPending` is present, the store runs the clean-up of item 2 before step 2. A failure there is logged as a code and the start continues; the next start tries again. LM-034 measures how long this retry takes on a large database, and decides whether to skip it above a size limit.

`dbCleanupPending` holds no user data. It is not an R-PR-11 setting. Delete-all removes it like every other row, then writes it again as the last statement of the same transaction.

**Library-file allow-list (R-PV-17).** Library-owned files that hold no face data may outlive delete-all.
- They are listed in a committed data file, proposed as `src/platform/storage/libraryFiles.ts` and created by LM-034.
- Each entry is `{ pattern, owner, whyNoFaceData, checkedIn }`, with the pattern relative to the app data directory.
- An entry needs a source: the item and the device check that found it.
- Known kinds: ML Kit's `transport-runtime` event database, and any ML Kit installation identifier (privacy inventory row 23).
- The exact names are **deferred to LM-010**: they can only be read on a device.
- LM-034's check for AC-PV-5 uses the list.

### 11. At rest (R-PV-11)

- Data is protected only by Android's file-based encryption while the phone is locked.
- There is no SQLCipher, no `expo-secure-store` and no MMKV for any v1 data.
- No text claims the app encrypts anything (R-PV-38).
- ADR-0002's Storage row carries the marker: "*Superseded by [ADR-0006](0006-on-device-storage.md): `expo-sqlite` for records, attempts, gamification state and settings; files in the app's private storage via `expo-file-system`.*"

### 12. ADR-0003 amendment (privacy §12 rows 1 and 3)

The replacement text is quoted word for word from [privacy.md](../specs/privacy.md) §12.

**Row 1.** It replaces this Decision line: "Photos are kept in the app's private storage only as long as a drawing needs them, and the user can delete them."

> A drawing's face photo and the data derived from it (landmarks and pose, construction, steps, rating, reference) are kept in the app's private storage **until the user deletes the drawing, finished or not, or all data** (capture R-CP-46, PQ-1, PQ-2). Step scans are deleted once checked. Nothing is kept outside the app's private storage, except the scanner's own camera photo, which stays inside Google Play services outside the app's control (accepted exception R-EV-64).

**Row 3.** It replaces this Consequence line: "No cloud backup in v1; a later backup or account feature needs its own ADR and privacy review."

> No backup or transfer in v1: Android Auto Backup is off (`allowBackup` false) and device-to-device transfer is excluded (data extraction rules) (privacy R-PV-21, R-PV-22); the iOS build excludes its data from backup (R-PV-24); a new or reset phone starts the app fresh. A later backup, transfer, export or account feature needs its own ADR and privacy review.

Rows 2 and 4 belong to the scanner ADR (LM-010).

## Consequences

- LM-031 builds the database, the migration runner, `SqlDriver`, `FileStore`, the write queue and the settings store. LM-032 and LM-073 add the drawing and gamification tables. LM-033 adds the start sequence and the invalid-state path. LM-034 adds delete-all and the allow-list file.
- Jest must load `node:sqlite` in its `node` project; LM-031 confirms this first. `node:sqlite` is still a release candidate.
- LM-031 confirms on the phone that the exclusive transaction runs on a separate connection. The no-cascade design is safe either way.
- `VACUUM` needs free space up to the size of the database. After delete-all the database is nearly empty, so the need is small.
- **Follow-up spec changes for the analyst**, not made in this item:
  1. *Decided by the user on 2026-12-02.* A new text key for the one-time notice of §7, proposed as `gamification.state.reset` (draft: "Your points were rebuilt from your saved drawings. Your streak starts again.").
  2. *Decided by the user on 2026-12-02.* A note on [privacy.md](../specs/privacy.md) inventory row 17: a copy of an invalid gamification state is kept in the database until delete-all. A note for [gamification.md](../specs/gamification.md): the invalid-state rebuild (§7) is the one exception to R-GM-29's "longest never decreases".
  3. *Accepted by the user with this ADR (2026-12-02).* [capture.md](../specs/capture.md) R-CP-26 gains two steps: the database clean-up when `dbCleanupPending` is present, right after step 1 (§10), and the gamification reset transaction before step 5 (§7). Its start-error retry re-runs the reset only if the reset has not committed.
  4. *Accepted by the user with this ADR (2026-12-02).* A new internal settings key, `dbCleanupPending`: written last by the delete-all transaction and deleted after a successful clean-up (§10). It is listed next to R-PR-11's settings as internal, holding no user data. The privacy inventory (row 19) mentions it.
- A database newer than the app shows `STORE_UNAVAILABLE` with no fix inside the app. This was accepted for v1.
- Any later backup, export, sync or encryption feature needs a new ADR and a privacy review.

## Traceability

| # | Requirement | Answered in |
|---|---|---|
| 1 | capture R-CP-36 (one database, exclusive transactions, files not blobs, MMKV settled) | §1, §2, §3, §6 |
| 2 | capture R-CP-37 (where things live) | §2, §4 (settings), §6; library cache folder names deferred to LM-010 (must be read on a device) |
| 3 | capture R-CP-38 (adapters) | §9 |
| 4 | capture R-CP-39 (atomic writes, file order) | §3, §6 |
| 5 | capture R-CP-40 (one write queue) | §3 |
| 6 | capture R-CP-41 (stale writes) | §3 |
| 7 | capture R-CP-42 (loading, quarantine) | §4 |
| 8 | capture R-CP-43 (versions) | §5 |
| 9 | capture R-CP-44 (storage full) | §8 |
| 10 | capture R-CP-46 and §18 item 4 (retention; ADR-0003 amendment) | §12 row 1 |
| 11 | capture §18 item 3 (library, schema, migrations, reference encoding, invalid gamification state, MMKV) | §1, §4, §5, §7, §11; **reference encoding deferred to LM-026** (evaluation owns the format; storage keeps opaque bytes) |
| 12 | gamification R-GM-10 (atomic award) | §3 |
| 13 | gamification R-GM-31 (the state object, its size) | §4 |
| 14 | gamification R-GM-32 (`stateVersion`, `'invalid'`) | §5, §7 |
| 15 | privacy R-PV-11 (no app-level encryption) | §11 |
| 16 | privacy R-PV-16 (delete-all transaction, database clean-up) | §10 |
| 17 | privacy R-PV-17 (library-file allow-list) | §10; exact file names deferred to LM-010 (must be read on a device) |
| 18 | privacy §12 rows 1 and 3 | §12 |
| 19 | privacy §13, storage ADR row | §10, §11, §12 |
| 20 | product R-PR-11 and §17 item 5 (settings; cleared on delete-all) | §4, §10 |
| 21 | evaluation R-EV-18 (reference stored) | §5, §6 |
| 22 | evaluation R-EV-49 (older references) | §5 |
