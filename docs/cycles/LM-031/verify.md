# Verification: LM-031

## Attempt 1 (2026-12-02, tester)

### Commands

| Command | Result |
|---|---|
| `npm run verify` (before the tester's test file) | pass, exit 0. Jest 51 suites, 833 tests. About 2m45 wall clock, Jest 42.8 s |
| `npm run verify` (final, with the new test file and the temporary probe in place) | pass, exit 0. Jest 52 suites, 839 tests. About 1m47 wall clock, Jest 33.8 s. Bundle export check passed |
| `node harness/scripts/deps-check.mjs` | pass: no denied dependencies |
| `git diff --stat app.json` | empty: `app.json` has no diff |

Typecheck (app and test projects), lint with `--max-warnings=0`, format check and `expo-doctor` are inside `verify` and passed.

Timings (per file, Jest `--json`): no LM-031 file is near 10 s. The slowest LM-031 file is `test/storage/writeQueue.test.ts` (about 0.6 s); `test/platform/ids.test.ts` about 2.3 s (10 000 IDs, first-run transform). Files over about 10 s, all older than this item and not storage tests: `src/domain/evaluation/score.test.ts` (27 s in one run, under load), `test/lint/domain-purity.test.ts` (15.6 s), `test/support/render/render.test.ts` (14.6 s), `test/lint/test-code-isolation.test.ts` (10.1 s). The lint files run ESLint in-process over `src/`, so they will grow with new source files: worth watching.

### Native and permission checks

- `app.json`: no diff. `test/app-config.test.ts` gained a case that no `expo-sqlite` or `expo-file-system` plugin entry exists; the existing permission test still passes (merged permissions unchanged).
- Library manifests (installed `node_modules`): `expo-sqlite` 58.0.18 and `expo-crypto` 58.0.9 declare no `uses-permission`. `expo-file-system` 58.0.16 declares `INTERNET` and `READ/WRITE_EXTERNAL_STORAGE` (`maxSdkVersion` 32), which are already in the app's merged set or in `blockedPermissions`. The new packages add no Android permission. All three are MIT.
- `src/` and `app/` contain no `downloadFileAsync`, `createDownloadResumable`, `createUploadTask`, `uploadAsync`, `downloadAsync`, `expo-file-system/legacy`, `withTransactionAsync`, `fetch(` or `XMLHttpRequest` (grep over non-test files, and the static test `test/lint/storage-boundaries.test.ts`).

### Independent checks (mutations, each reverted and the file compared byte for byte)

| Check | Mutation | Result |
|---|---|---|
| The crash-point test enumerates every point | In `drawingStore.ts`, deleted `deleteAfterCommit` files before the transaction | `crashPoints.test.ts`: 2 of 3 tests fail. The enumeration is dynamic: a dry run counts the real port and SQL calls, so a new or moved step changes the points |
| Same | In `fileStore.ts`, wrote the final name directly (no `.tmp`, no rename) | 3 of 3 fail |
| A newer `user_version` is refused before any write | In `migrations.ts`, ran `PRAGMA journal_mode = WAL` before the version check | `DB_NEWER` test fails: the seed database is in rollback-journal mode, so the WAL switch changes the file hash. The test also asserts no `exclusiveTransaction` call and an unchanged `user_version`, sentinel row and `journal_mode` |
| The queue cannot interleave | In `writeQueue.ts`, started each job without waiting for the previous one | 3 of 6 `writeQueue.test.ts` fail (unit order, property, and the real-SQLite no-lost-update test) |

### Acceptance criteria map

| Criterion | Tests |
|---|---|
| Migration from an empty database | `test/storage/migrations.test.ts`: T-1a (`user_version`, schema, WAL, `busy_timeout` 2000), T-1b (each step once over two opens), T-1c (`MIGRATION_FAILED`, earlier steps kept), T-1d (gap, duplicate, not starting at 1) |
| Newer `user_version` reported, not overwritten | `migrations.test.ts` T-2: `STORE_UNAVAILABLE`/`DB_NEWER`, file SHA-256 equal before and after, no migration transaction, sentinel row and `journal_mode` unchanged. Mutation-checked above |
| Serial write queue | `test/storage/writeQueue.test.ts`: T-3a (job 2 waits), T-3b (fast-check: strict alternation, FIFO, failures do not block), T-3c (two overlapping real writes, counter ends at 2), T-3d (`QUEUE_REENTRANT`). Added by the tester: a failed write does not block the next one (`deviations.test.ts`), and reads see only committed data during an open write |
| `STORAGE_FULL` at the file write | `test/storage/drawingStore.test.ts` T-4a (second file fails; first file also removed, no `.tmp`, transaction never ran, database unchanged), T-4b (leftover half file replaced, no `.tmp`); `fileStore.test.ts` (`.tmp` removed, full disk mapped) |
| `STORAGE_FULL` at the transaction | `drawingStore.test.ts` T-5a (real `SQLITE_FULL` via `max_page_count`), T-5b (full error at commit), T-5c (second statement rolls back the first). The file is removed and the database snapshot is unchanged in each |
| Settings round trip, all four settings | `test/storage/settings.test.ts` T-6a (each setting, each of the three modes, a paper id, `null`; close, reopen, load), T-6b (property: last value per key after a reopen), T-6c (defaults), T-6d (invalid rows give defaults and log `SETTING_INVALID`; `dbCleanupPending` ignored), T-6e (one transaction: a commit fault leaves both unchanged) |
| T-7 R-PR-12 | `settings.test.ts` `SettingsState`: memory and notification before the write resolves, full disk keeps memory and logs `SETTING_SAVE_FAILED` without rejecting, A then B stores B |
| T-8 stale writes (R-CP-41) | `drawingStore.test.ts`: rollback, own files removed, `deleteAfterCommit` files kept, `WRITE_STALE` logged. Tester: stale is returned, not thrown, and a stale transaction's insert is rolled back |
| T-9 crash points (R-CP-39) | `test/storage/crashPoints.test.ts`: every `write`, `move`, `remove`, `tx`, `stmt` and `commit` call of the reference plan, plus `partialCrash` and `noSpace` at each; restart on the same files; A or B complete, never a partial referenced file. Mutation-checked above |
| T-10 FileStore | `test/storage/fileStore.test.ts` |
| T-11 boundaries | `test/lint/storage-boundaries.test.ts`, positive and negative fixtures per rule |
| T-12 config | `test/app-config.test.ts` |
| T-13 errors | `test/storage/errors.test.ts` |
| T-14 IdAdapter | `test/platform/ids.test.ts` |
| T-15 native bindings (mocked) | `src/platform/storage/expoSqliteDriver.test.ts`, `src/platform/storage/expoFilePort.test.ts` |
| Spike (plan section 1) | `test/storage/nodeSqlite.smoke.test.ts` |

### Tests added by the tester

`test/storage/deviations.test.ts` (6 tests): `StaleWrite` passes through `toStorageError` as the same instance and is not a `StorageError`; a stale result is returned and rolled back; `SqlDriver.run` returns `{changes}` on the main connection and in an exclusive transaction; a `STORAGE_FULL` write does not block the next queued write; a read during an open write transaction sees the last commit, then the new one; a plain error in a transaction rolls back and removes the pre-written file.

### Judgement of the implementer's deviations

1. **`SqlDriver.run` returns `{changes}`.** Accept. A superset of the plan, needed for compare-and-set updates in later items. Both bindings map it (the mocked `expoSqliteDriver` test and the Node driver). Now tested.
2. **`StaleWrite` passes through `toStorageError`.** Accept. Without it the driver's mapping would turn the sentinel into `STORE_FAILED` inside `exclusiveTransaction`, and a stale write would not end as a no-op. `DrawingStore.write` is the only place that catches it and never lets it escape (tested). Cost: the return type is `StorageError | StaleWrite`, so any future caller that uses `exclusiveTransaction` directly and throws the sentinel gets a non-`StorageError`. Acceptable; it is internal to the storage layer.
3. **`QUEUE_REENTRANT` is a plain `Error`.** Accept. It is a programming error found in development, not a runtime storage condition, so it must not be mapped to a user-facing code. Inside `store.write` a nested call would be caught and mapped to `STORE_FAILED`, which still fails loudly. Only synchronous nesting is detected, as the plan says.
4. **`commit` faults fire just before COMMIT.** Accept. It models "COMMIT failed", where SQLite rolls back, which is plan risk 8. The other case, "committed, then the process died", is covered by a crash at the first post-commit `remove` (`remove#2`), which the test asserts gives B. Residual: no test makes COMMIT itself report failure after it took effect (SQLite does not do that).
5. **Comments reworded to avoid the `test/support` string.** Accept. No `src/` non-test file contains the string; the policy in `test-code-isolation.test.ts` is about imports, and `storage-boundaries.test.ts` checks imports of `test/` and `node:` in shipped code.

### Residual risks (from the plan, not testable here)

- The Android `ENOSPC` text from `expo-file-system` cannot be forced on a phone. The classifier is unit-tested on known shapes only.
- Power loss: `expo-file-system` has no `fsync`; the loaders reject bad data (CRC, R-CP-24). Accepted.
- iOS is checked only in the cloud build (C-02). No Android emulator flow applies: there is no screen.

### Temporary probe (UNCOMMITTED, remove before the commit)

Files: `src/ui/screens/StorageProbe.tsx` (new) and a two-line edit in `src/ui/screens/PlaceholderScreen.tsx` (an import with a "TEMPORARY LM-031 probe" comment, and a `<StorageProbe />` element). `npm run verify` passes with both in place (the probe loads storage with dynamic `import()` inside button handlers, so Jest never loads the native modules).

Remove: `rm src/ui/screens/StorageProbe.tsx && git checkout -- src/ui/screens/PlaceholderScreen.tsx`. Then `git status` must show neither file. The probe shows codes and numbers only: no paths, zone, locale or personal data. Settings values shown are the probe's own test values.

### Device checks (instructions)

Needs the user's phone and a NEW development build (`eas build --profile development --platform android`), because `expo-sqlite` and `expo-crypto` are new native modules. Agents do not run EAS. Install it, start the dev server on the worktree, open the app: the placeholder screen shows seven buttons and a result area.

1. **D-1.** On a fresh install (uninstall first), press "D1 open and pragmas". Expected: `D1 user_version=1 journal_mode=wal`.
2. **D-2.** Press "D2 write" (it sets `onboardingDone=true`, `paperDefault=probe-paper`, `guidanceSeen=true`, `stepViewMode=photoOnly`). Force-stop the app from Android settings, reopen it, press "D2 read". Expected: four lines, each ending `MATCH`. Press "D2 reset" afterwards.
3. **D-3.** Press "D3 temp table". Record the line `D3 temp table on main=1 inside exclusive tx=N`. Expected N=0 (the transaction connection is separate, ADR-0006 section 3). N=1 is also safe; record which one.
4. **D-4.** Press "D4 storage full". Expected: `D4 outcome=STORAGE_FULL/SQLITE_FULL rows before=1 after=1`. Any other outcome code means the `expo-sqlite` full-disk text is not recognised: report it.
5. **D-5.** Press "D5 write timing". Record `median`, `p90` and `max`. Above 20 ms median, send the finding back to the architect (ADR-0006 section 3).
6. Tell the lead the seven result lines. Delete the probe (command above) before the commit.

### Device checks (results)

Run by the user on 2026-12-02 on a Pixel 4a, Android 13, with a fresh install of the new development build and the temporary probe.

| Check | Output | Result |
|---|---|---|
| D-1 | `D1 user_version=1 journal_mode=wal` | PASS |
| D-2 | Settings written, app force-stopped, reopened and read back: four lines, each ending `MATCH` | PASS |
| D-3 | `inside exclusive tx=0`: the transaction connection is separate, as ADR-0006 section 3 expects | PASS |
| D-4 | `D4 outcome=STORAGE_FULL/SQLITE_FULL rows before=1 after=1` | PASS |
| D-5 | 50 one-row exclusive writes: median 10.1 ms, p90 11.7 ms, max 19.4 ms. The median is under the 20 ms escalation threshold | PASS |

The probe was reset afterwards (D2 reset). The probe is now removed: `StorageProbe.tsx` is deleted, and `PlaceholderScreen.tsx` and `tsconfig.json` are restored from HEAD. `git status` shows none of them.

## Attempt 2 (2026-12-02, tester)

### Commands

| Command | Result |
|---|---|
| `npm run verify` (probe removed) | PASS: 53 suites, 854 tests passed, 0 failed; expo-doctor 20/20 checks; bundle export check passed |
| `node harness/scripts/deps-check.mjs` | PASS: no denied dependencies |

`tsconfig.json` is unchanged by `npm run verify`.

### Review fixes, each checked against a test

| Fix | Test |
|---|---|
| R1 `snapshotDb` on the app schema (`WITHOUT ROWID`) | `test/storage/settings.test.ts` "snapshotDb on the app schema (R1)" |
| R2 deferred `BEGIN` in the Node driver | `test/support/storage/nodeSqliteDriver.ts` is exercised by every transaction test (`test/storage/nodeSqlite.smoke.test.ts`, `migrations.test.ts`, `drawingStore.test.ts`); all pass with the deferred `BEGIN`. No dedicated assertion on the statement text |
| R3 `undefined` filter | `settings.test.ts` "set drops undefined entries, like the store does" |
| R4 `set` type excludes `stepViewMode` | `settings.test.ts` `@ts-expect-error` case (checked by the type check inside `npm run verify`) |
| R5 `OPEN_FAILED` mapping | `src/platform/storage/openAppStorage.test.ts` "wraps a driver-open failure as STORE_UNAVAILABLE / OPEN_FAILED" |
| R6 `close` is queued | `openAppStorage.test.ts` "close waits for a queued write before closing the driver" |
| R7 iOS out-of-space patterns | `test/storage/errors.test.ts` (NSCocoaErrorDomain fixture and others) |
| R8 early path check | `drawingStore.test.ts` "throws BAD_REL_PATH ... before any job starts"; `fileStore.test.ts` BAD_REL_PATH cases |
| S-1 global network ban | `test/lint/storage-boundaries.test.ts` "global network clients (S-1)" |
| S-2 full-path ownership, backtick specifiers | `storage-boundaries.test.ts` "package ownership" (same basename in another folder is not the owner) |
| S-3 picker ban | `storage-boundaries.test.ts` "file picker APIs (S-3)" |

### Mutation check

Removed `'fetch'` from the global network client list in `test/lint/storage-boundaries.test.ts`. Result: 1 failed, 13 passed (the S-1 fixture failed). Reverted and compared byte for byte with the saved copy.

### Notes

- The R2 fix has no assertion on the SQL text; it is covered only indirectly (low risk, since D-3 on the device confirmed the separate connection).
- Android emulator flows and the iOS cloud build do not apply to this item (no screen). iOS is checked only in the cloud build (C-02).
- Blocking findings: none. All device checks D-1 to D-5 passed.

Result: PASS
