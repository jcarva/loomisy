# Review: LM-031

`reviewer` and `security-reviewer` reviewed the first implementation; the temporary device probe was out of scope. Neither raised a blocking finding. All non-blocking fixes were applied before the device checks, except S-4, which is tracked through LM-040, and S-5, which this item did not introduce.

## Findings

| ID | Severity | Category | Location | Scenario | Lead verification | Outcome |
|---|---|---|---|---|---|---|
| R1 | non-blocking | correctness | `test/support/storage/tempStorage.ts` | `snapshotDb` ordered by `rowid`, which fails on the `WITHOUT ROWID` settings table that LM-032 and LM-073 will snapshot | Confirmed: `settings` is `WITHOUT ROWID` | fixed: order by all columns; test on an `APP_MIGRATIONS` database |
| R2 | non-blocking | correctness | `nodeSqliteDriver.ts` | Expo's `withExclusiveTransactionAsync` runs a deferred `BEGIN` on its own connection; the Node driver ran `BEGIN EXCLUSIVE` | Confirmed in `node_modules/expo-sqlite` | fixed: deferred `BEGIN`, with a comment that "exclusive" means a separate connection |
| R3 | non-blocking | correctness | `settingsState.apply` | `undefined` patch entries changed memory but not the database | — | fixed, with a test |
| R4 | non-blocking | correctness | `settingsState.set` | An awaited `set` of `stepViewMode` could overwrite a later memory-first change | — | fixed: `set` excludes `stepViewMode` by type (reading R-4), with a type test |
| R5 | non-blocking | convention | `openAppStorage` | A native open failure mapped to `STORE_FAILED`, a later open failure to `STORE_UNAVAILABLE` | — | fixed: both are `STORE_UNAVAILABLE`/`OPEN_FAILED` |
| R6 | non-blocking | correctness | `openAppStorage.close` | `close` skipped the queue and could cut off a write between its file steps and its transaction | — | fixed: `close` is queued, with a test |
| R7 | non-blocking | correctness | `errors.ts` | iOS out-of-space errors were not mapped to `STORAGE_FULL` | — | fixed: iOS patterns and fixtures |
| R8 | non-blocking | convention | `drawingStore.write` | A bad plan path was mapped to `STORE_FAILED`, which hides a programming error | — | fixed: paths checked before queueing; a bad path throws `BAD_REL_PATH` synchronously |
| S-1 | non-blocking | privacy | `storage-boundaries.test.ts` | The static network ban covered only the expo-file-system network APIs; a global `fetch` with a `File` body would pass | Confirmed: no app file uses them | fixed: global `fetch`, `XMLHttpRequest`, `WebSocket` and `expo/fetch` banned in `src/` and `app/` |
| S-2 | non-blocking | security | same test | Ownership matched by basename; backtick specifiers missed | — | fixed: full repo-relative path; backtick specifiers matched |
| S-3 | non-blocking | privacy | same test | The file and folder pickers (shared storage) were not banned | — | fixed |
| S-4 | non-blocking | privacy | `app.json`, LM-040 | Android 12+ device transfer (R-PV-22 `dataExtractionRules`) is not in place yet. No exposure today: only settings are stored | Confirmed: `allowBackup` is false; LM-040 is todo | tracked: LM-040 must land before LM-032 stores drawing or face-derived data |
| S-5 | non-blocking | dependency | `npm audit` | 20 moderate advisories, all pre-existing through `expo` | — | not introduced here; tracked separately |

Checked and fine:
- **Dependencies:** expo-sqlite, expo-file-system, expo-crypto and await-lock are MIT. None has install scripts. They add no permissions beyond those already merged or blocked. `app.json` is unchanged.
- **Database open:** the version check runs before any write. Each migration runs in its own transaction.
- **Writes:** temp file, then rename, then transaction, then deletes, with cleanup on every error path. Stale writes are no-ops. `STORAGE_FULL` is mapped. The queue is serial and isolates failures.
- **Settings:** defaults are applied and values are validated on read.
- **IDs:** cryptographic UUID v4, checked.
- **Paths and SQL:** path traversal is rejected, and SQL is parameterised.
- **Logs:** codes only.
- **Storage location:** app-private storage only.
- **Expo calls:** correct use of the SDK 58 APIs, with no unawaited promises.
- **Test fakes:** realistic, and the tester's mutation checks confirm they catch failures.

## Summary
Blocking found: 0
Blocking fixed: 0
Blocking waived: 0
Blocking open: 0
Non-blocking: 13
