# Plan: LM-031 Storage foundation: database, file store, write queue and settings

- Issue: #35 · Branch: `feat/35-storage-foundation` · Size: L
- Written 2026-12-02 by the architect, against `main` 131131b. L item: the user approves this plan before implementation.

## Scope

Restated from [LM-031](../../backlog/LM-031-storage-foundation.md). It builds the generic storage layer of [ADR-0006](../../adr/0006-on-device-storage.md), with an adapter and a fake for each part:

- open `loomisy.db` and run the migration runner. The first migration creates `settings` (capture R-CP-36, R-CP-43; ADR-0006 §2, §5);
- the `DrawingStore` base: reads on the main connection, and every data write in one exclusive transaction (R-CP-36, R-CP-38, R-CP-39; ADR §3);
- the `FileStore`: `<name>.tmp` then rename, ordered deletes (R-CP-38, R-CP-39; ADR §6);
- one app-wide serial write queue (R-CP-40);
- a stale write ends as a no-op (R-CP-41);
- `STORAGE_FULL` with rollback and removal of the write's own files (R-CP-44; ADR §8; the storage part of AC-CP-43);
- the settings store for the four R-PR-11 settings, with the step-view mode applied in memory first (R-PR-12). There is no app-level encryption (R-PV-11; ADR §11);
- the `IdAdapter`: cryptographic UUID v4 (R-CP-30, R-GM-3);
- fakes for later items (LM-032, LM-073, LM-033, LM-034), stopping at chosen crash points;
- the test driver: real SQLite through `node:sqlite` behind the `SqlDriver` port (ADR §9).

**Not done:**
- record, attempt, gamification and `gamification_invalid` tables, and their transactions and loaders (LM-032, LM-073);
- the start sequence, write gating until start step 6, orphan clean-up and `dbCleanupPending` handling (LM-033);
- delete-all, the WAL checkpoint and `VACUUM` clean-up, and `libraryFiles.ts` (LM-034);
- moving a cache file into `drawings/` (LM-032 adds it on the same `FilePort`);
- the paper list and the validation of paper ids (LM-021);
- UI wiring and React hooks for settings (screen items);
- Maestro flows: there is no screen in this item.

## Approach

### 1. Spike first: `node:sqlite` under Jest

Before any other code, a smoke test in the Jest `node` project does four things:
- imports `node:sqlite`;
- opens a temporary file database;
- turns on WAL;
- opens a second connection and shows that a committed write on one connection is visible on the other.

If Jest's resolver rejects the `node:` prefix-only module, the test driver loads it with `process.getBuiltinModule('node:sqlite')` instead. That needs no change to `jest.config.js`. If both fail, stop and report to the architect (ADR-0006 Consequences: "LM-031 confirms this first").

### 2. Ports over thin native bindings

All logic sits on two small ports. Only two thin files touch native modules, so Node tests import everything else.

- **`SqlDriver`** (ADR §9), with five operations:
  - `exec(sql)`;
  - `run(sql, params)`;
  - `get(sql, params)`;
  - `all(sql, params)`;
  - `exclusiveTransaction(fn: (tx: SqlTx) => Promise<T>)`, where `SqlTx` has the same four statement methods.

  It also has `close()`. The driver maps errors to `StorageError` (§5 below).
  - App binding: `expoSqliteDriver.ts`. It uses `openDatabaseAsync('loomisy.db')` (the default directory) and `withExclusiveTransactionAsync`. Statements inside the callback use the callback's own database object, never the outer one (the separate connection).
  - Test binding: `test/support/storage/nodeSqliteDriver.ts`. It uses one temporary database file per test and two `DatabaseSync` connections, main and transaction. `exclusiveTransaction` runs `BEGIN EXCLUSIVE`, then `fn`, then `COMMIT`, or `ROLLBACK` on throw.
- **`FilePort`**, over one root folder, with seven operations: `write(rel, bytes)`, `move(fromRel, toRel)`, `remove(rel)` (a missing file is fine), `exists(rel)`, `read(rel)`, `list(relDir)` and `ensureDir(relDir)`.
  - App binding: `expoFilePort.ts`, using the `expo-file-system` `File`, `Directory` and `Paths` API. One instance is rooted at `Paths.document` and one at `Paths.cache`. It never uses `move(..., { overwrite: true })`: the Android code deletes the destination and then renames, which is not an atomic replace (read in `CopyMoveStrategy.kt`, 58.0.16).
  - Test binding: `test/support/storage/nodeFilePort.ts`, using `node:fs/promises` on a temporary folder.

### 3. Opening and migrations

`openDatabase(driver, migrations, log)` does these steps in this order:

1. Read `PRAGMA user_version`.
   - If it is higher than the latest known version, throw `STORE_UNAVAILABLE` (reason `DB_NEWER`). Nothing is written before this check: no WAL switch, no migration, no delete.
2. Set `PRAGMA journal_mode = WAL` and check that the result is `wal`. Set `PRAGMA busy_timeout = 2000` on the main connection (ADR §10 leaves the value to LM-031).
3. For each pending migration `{ version, sql: readonly string[] }`, in order, run one exclusive transaction that:
   - re-reads `user_version` and skips the step if it already ran;
   - runs the statements;
   - sets `PRAGMA user_version = <version>`, which is transactional.

   Any failure gives `STORE_UNAVAILABLE` (reason `MIGRATION_FAILED`). Earlier steps stay committed.
4. The migration list is validated once: versions are contiguous from 1. A broken list is a programming error and throws.

`appMigrations.ts` holds `APP_MIGRATIONS`. Version 1 is `CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID`, which is plain SQL. LM-032 appends version 2 (see reading R-1). Tests pass their own migration lists, so test-only tables never enter the app schema.

### 4. The write queue and the write unit

`createWriteQueue()` returns `enqueue(job)`, which runs jobs one at a time in FIFO order on one promise chain. A rejected job does not stop the queue. A job must not await another `enqueue`, because that would deadlock. This is documented on the function, and tested to fail fast in development: a nested call while a job runs throws `QUEUE_REENTRANT`. Nested calls are detected by a "running" flag set synchronously. That catches only synchronous nesting, which is the common mistake.

`DrawingStore.write(plan)` is the only write path. It is the unit ADR §3 describes, all inside one queue job:

```ts
type WritePlan<T> = {
  files?: readonly { path: string; bytes: Uint8Array }[]; // written before the transaction, in order
  transaction: (tx: SqlTx) => Promise<{ kind: 'applied'; value: T } | { kind: 'stale' }>;
  deleteAfterCommit?: readonly string[]; // superseded files, deleted in order after the commit
};
// result: { kind: 'applied'; value: T } | { kind: 'stale' }
```

1. Each file goes through `FileStore.writeAtomic`. The write records which final paths it created.
2. The exclusive transaction runs. By convention the transaction reads its target first. `stale` makes the store roll back, remove the files from step 1, log `WRITE_STALE` in development builds (R-CP-41), and return `stale` with no throw.
3. On `applied`, the store deletes `deleteAfterCommit` in order. A failed delete is logged as a code and does not fail the write, because the transaction has committed and the next start removes the orphan (R-CP-49).
4. On any error in steps 1–2, the store removes the write's `.tmp` files and the finals it created, maps the error (§5) and rethrows. The database is unchanged because the transaction rolled back or never ran.

`DrawingStore.read(fn)` runs `fn` with the main connection's `get` and `all`, outside the queue (WAL readers see the last commit). `maintenance(fn)` is a queued job on the main connection, with no transaction, for LM-034's checkpoint and `VACUUM`. It is declared here so the queue owns it; LM-034 is its only user.

### 5. Errors (R-CP-44, R-PV-12)

`StorageError` has a `code` of `STORAGE_FULL`, `STORE_UNAVAILABLE` or `STORE_FAILED`, and an internal `reason` code. Its `message` is the code only. `cause` is kept in memory for debugging and is never logged, so no path, SQL value or record text reaches a log.

Two pure classifiers in `errors.ts`:
- **SQLite full:** `errcode` (or `errcode & 0xff`) is 13, or the message contains `database or disk is full` or `SQLITE_FULL`. That covers `node:sqlite` errors (`errcode`, `errstr`) and `expo-sqlite`'s rejected-promise text.
- **File system full:** `code === 'ENOSPC'`, or the message matches `/ENOSPC|No space left on device/i`.

Everything else is `STORE_FAILED`.

### 6. FileStore

`writeAtomic(rel, bytes)` does these steps:
1. Validate the path (below).
2. `ensureDir(parent)`.
3. `remove(rel + '.tmp')`, the leftover of an earlier crash.
4. `write(rel + '.tmp', bytes)`.
5. If the final file exists, `remove(final)`. That file is unreferenced by design: names are unique, see reading R-5.
6. `move(tmp, final)`.

On error it removes `.tmp`, maps the error and rethrows. `removeInOrder(rels)` removes the files one by one, in order.

Path validation: the path is relative, `/`-separated, has no `..`, `.` or empty segment, no leading `/`, and does not end in `.tmp`. A bad path is a programming error and throws.

### 7. Settings (R-PR-11, R-PR-12)

```ts
type StepViewMode = 'sketchOnPhoto' | 'sketchOnly' | 'photoOnly';
type Settings = {
  onboardingDone: boolean;       // default false
  paperDefault: string | null;   // paper id; default null (no choice yet; LM-047 shows the region default)
  guidanceSeen: boolean;         // default false
  stepViewMode: StepViewMode;    // default 'sketchOnPhoto' (PRQ-7)
};
```

- **`SettingsStore` (database).**
  - `load()` reads the four keys. A missing row gives the default. A row that is not valid JSON, or has the wrong type, gives the default and logs `SETTING_INVALID`. Other keys, such as `dbCleanupPending`, are ignored.
  - `set(partial)` upserts every given key, as JSON, in one `DrawingStore.write`. `null` deletes the `paperDefault` row. This matches R-PR-18's "onboarding done and the paper default" in one write.
- **`SettingsState` (memory).**
  - It is created from the loaded value and is compatible with `useSyncExternalStore`: `getSnapshot()` and `subscribe(listener)`.
  - `set(partial)` awaits the store, then updates memory.
  - `setUiPreference('stepViewMode', mode)` updates memory and notifies at once, then queues the store write. If that write fails, memory is kept, `SETTING_SAVE_FAILED` is logged, and nothing is thrown (R-PR-12).
  - Queue order makes the last switch win.

### 8. IdAdapter (R-CP-30)

- `src/platform/ids.ts` has the `IdAdapter` interface (`newId(): string`) and `createIdAdapter(source)`. The function checks every value against the lowercase v4 pattern and throws if it does not match. The file has no imports.
- `src/platform/cryptoIds.ts` binds `expo-crypto`'s `randomUUID()` (a native secure source).

The split keeps `expo-crypto` out of the Node tests, the same way as §2.

### 9. Composition and logging

- `openAppStorage()` (`src/platform/storage/openAppStorage.ts`) builds the app's storage from these parts:
  - the `expo-sqlite` driver;
  - two `expo-file-system` ports, document and cache;
  - one queue;
  - the app migrations;
  - the settings store.

  It returns `{ store, files, cacheFiles, settings, close }`. LM-033 calls it at start step 1. Nothing calls it in this item, except the temporary device probe.
- `log.ts` holds `devLog(code)`: `if (__DEV__) console.warn('[storage] ' + code)`. It logs codes only (R-PV-12). The logger is injected, so tests assert the codes.

### 10. Fakes and crash points (for LM-032, LM-073, LM-033, LM-034)

`test/support/storage/faults.ts` wraps any `SqlDriver` or `FilePort` with a fault plan: `{ op, nth, kind }`.
- `op` is one of `write`, `move`, `remove`, `tx`, `stmt` or `commit`.
- `kind` is one of:
  - `noSpace`: throws an `ENOSPC`-shaped or `SQLITE_FULL`-shaped error;
  - `crash`: throws `SimulatedCrash`, and the wrapper refuses every later call, like a dead process;
  - `partialCrash` (`write` only): writes half the bytes to the `.tmp`, then crashes.

After a crash, a test reopens a fresh storage on the same database file and folder: a "restart". An open transaction on a closed connection is rolled back, as after a real crash.

`tempStorage.ts` gives each test a fresh temporary folder, driver, ports and `openDatabase`, and cleans up afterwards.

`fake-ids.ts` gives deterministic v4-shaped IDs.

The real-SQLite fake is the database fake. An in-memory SQL imitation was rejected: it would duplicate SQLite and drift from it.

### Rejected, in one line each

- A file write inside the transaction callback: the file would be renamed into place before it is known whether the database commits. Files go before the transaction instead (R-CP-39).
- A database fake made of maps: it cannot show rollback or WAL behaviour.
- A queue library (`p-queue`): one more dependency for twenty lines of code.
- Editing `eslint.config.js` for import boundaries: LM-004 may touch it in parallel. A boundary test file does the same job (Test plan, T-11).
- Settings in a React context in this item: the UI items own their hooks. `SettingsState` is ready for `useSyncExternalStore`.

## Dependencies

Installed with `npx expo install expo-sqlite expo-file-system expo-crypto` (EXPO_NO_TELEMETRY=1). The installed patch wins within the range.

| Package | Range | Checked | Licence | New Arch | Dev build | Config plugin | Native permissions | Network APIs |
|---|---|---|---|---|---|---|---|---|
| `expo-sqlite` | `~58.0.18` | `node_modules/expo/bundledNativeModules.json` of `expo` 58.1.1 (2026-12-02); ADR-0006 §1 (same day). The npm registry lookup was blocked in this session; the implementer confirms the installed version. | MIT (ADR-0006; confirm in the installed `package.json`) | Yes (Expo module) | Yes, native | Has `app.plugin.js` (SQLCipher and FTS options). **Not added**: the defaults suit us (ADR §1). | None expected; the implementer greps the library's `AndroidManifest.xml` | None |
| `expo-file-system` | `~58.0.16` | bundledNativeModules 58.1.1; npm `latest` = 58.0.16 (2026-12-02). Already installed as a dependency of `expo`; now declared directly. | MIT (installed `package.json`) | Yes | Yes (already in the build through `expo`) | Has `app.plugin.js`, which adds `READ/WRITE_EXTERNAL_STORAGE` and `INTERNET`. **Not added.** | Library manifest: `INTERNET` (already requested by the app) and `READ/WRITE_EXTERNAL_STORAGE` (maxSdk 32, already in `blockedPermissions`) | `downloadFileAsync`, upload and download tasks, `legacy` `downloadAsync`/`uploadAsync`: **banned in `src/` by T-11** (C-07) |
| `expo-crypto` | `~58.0.9` | bundledNativeModules 58.1.1; npm `latest` = 58.0.9 (2026-12-02) | MIT (npm registry) | Yes | Yes, native | None | None expected (the implementer checks) | None (hashing and random only) |

- None matches `config/guard.json` `deniedDependencies`. `node harness/scripts/deps-check.mjs` must pass after the install. This covers transitive packages, for example any small lock helper that `expo-sqlite` pulls in.
- `expo-crypto` is not named in ADR-0006. It is the `IdAdapter`'s secure random source (R-CP-30). React Native's Hermes has no Web Crypto to rely on. *Rejected:* `react-native-get-random-values` plus a `uuid` package (two packages instead of one Expo module); `Math.random` (not cryptographic).
- If `npx expo install` adds plugin entries to `app.json`, the implementer removes them. T-12 checks that none is present.

## Native changes

- **Three native modules, one of them new to the build** (`expo-sqlite` and `expo-crypto`; `expo-file-system` is already there). The user must make a **new development build** (`eas build --profile development --platform android`) before the device checks D-1…D-5. Agents do not run EAS.
- **No permission change.** The merged permissions stay at exactly `INTERNET`, plus the removed set. The existing `test/app-config.test.ts` already pins this.
- **No config plugin entry and no build-profile change.**
- iOS: nothing specific. It is checked in the cloud build only (C-02); the iOS backup exclusion belongs to its own item.

## Files

All new unless marked. Owned by this item; no file is shared with LM-014 (`src/domain/construction/`) or LM-004 (design tokens).

| File | What |
|---|---|
| `src/platform/storage/sqlDriver.ts` | `SqlDriver`, `SqlTx`, `SqlValue` types |
| `src/platform/storage/expoSqliteDriver.ts` | `expo-sqlite` binding (the only importer of `expo-sqlite`) |
| `src/platform/storage/errors.ts` | `StorageError`, codes, the two classifiers |
| `src/platform/storage/migrations.ts` | `openDatabase`, the runner, list validation |
| `src/platform/storage/appMigrations.ts` | `APP_MIGRATIONS` (v1: `settings`); LM-032 appends here |
| `src/platform/storage/writeQueue.ts` | `createWriteQueue` |
| `src/platform/storage/drawingStore.ts` | `createDrawingStore`: `read`, `write(plan)`, `maintenance` |
| `src/platform/storage/filePort.ts` | `FilePort` type, `checkRelPath` |
| `src/platform/storage/expoFilePort.ts` | `expo-file-system` binding (the only importer of `expo-file-system`) |
| `src/platform/storage/fileStore.ts` | `createFileStore`: `writeAtomic`, `read`, `exists`, `list`, `removeInOrder` |
| `src/platform/storage/settings.ts` | `Settings` types, defaults, decoding, `createSettingsStore` |
| `src/platform/storage/settingsState.ts` | In-memory `SettingsState` (R-PR-12) |
| `src/platform/storage/log.ts` | `devLog` (codes only) |
| `src/platform/storage/openAppStorage.ts` | App composition (LM-033 calls it) |
| `src/platform/storage/expoSqliteDriver.test.ts` | App project; `jest.mock('expo-sqlite')`: call mapping, the transaction object, error mapping |
| `src/platform/storage/expoFilePort.test.ts` | App project; `jest.mock('expo-file-system')`: no `overwrite: true`, error mapping |
| `src/platform/ids.ts`, `src/platform/cryptoIds.ts` | `IdAdapter`; `expo-crypto` binding |
| `test/support/storage/nodeSqliteDriver.ts` | `node:sqlite` driver (test only, ADR §9) |
| `test/support/storage/nodeFilePort.ts` | `node:fs` port on a temporary folder |
| `test/support/storage/faults.ts` | Fault and crash-point wrappers |
| `test/support/storage/tempStorage.ts` | Per-test set-up and clean-up |
| `test/support/fake-ids.ts` | Deterministic IDs |
| `test/storage/nodeSqlite.smoke.test.ts` | The spike (§1) |
| `test/storage/migrations.test.ts`, `writeQueue.test.ts`, `drawingStore.test.ts`, `fileStore.test.ts`, `settings.test.ts`, `errors.test.ts`, `crashPoints.test.ts` | Node project, real SQLite and the real file system |
| `test/platform/ids.test.ts` | `IdAdapter` |
| `test/lint/storage-boundaries.test.ts` | T-11 static checks |
| `test/app-config.test.ts` (changed) | One test added: no `expo-sqlite` or `expo-file-system` plugin entry (T-12) |
| `package.json`, `package-lock.json` (changed) | Three dependencies |
| `docs/cycles/LM-031/plan.md`, `verify.md` | Evidence |

**Temporary and never committed:** `src/ui/screens/StorageProbe.tsx` and a one-line import in `src/ui/screens/PlaceholderScreen.tsx`, for D-1…D-5. This follows LM-018's `ClockProbe` pattern; `verify.md` records the removal.

**Overlap with parallel cycles:**
- `package.json` and `package-lock.json`: expected. If LM-004 or LM-018 lands first, rebase and re-run `npx expo install` so the lockfile is regenerated rather than merged by hand.
- `PlaceholderScreen.tsx`: LM-018 also has an uncommitted probe edit there. Both edits are local and never committed, so there is no conflict in git. Run only one probe at a time on the phone.
- `test/platform/` and `test/support/`: LM-018 adds `clock-tz.test.ts`, `fake-clock.ts`, `date-cases.ts` and `tz-probe.mjs`. This item's file names are distinct.
- `jest.config.js`, `eslint.config.js`, `tsconfig*.json`, `app.json`: **not changed**. The existing `test/**` node project and `tsconfig.test.json` (with `node` types) already cover the new tests.
- The `ClockAdapter` (LM-018) is **not used**. Nothing in this item needs time; the stale-write log carries no timestamp.

## Risks

1. **Jest and `node:sqlite`.** The resolver may reject the prefix-only built-in. Fallback: `process.getBuiltinModule`. `node:sqlite` is a release candidate (1.2) on Node 26, so an API change on a Node update could break tests. Mitigation: everything goes through one file, `nodeSqliteDriver.ts`.
2. **The SQLite in Node and in `expo-sqlite` differ.** Mitigation: plain SQL only; no `STRICT`, `RETURNING`, JSON functions or extensions. D-1 checks the same migration on the phone.
3. **Error shapes on the phone.** The `SQLITE_FULL` text from `expo-sqlite` is checked on the device (D-4, forced with `max_page_count` on the transaction's connection). The Android `ENOSPC` message from `expo-file-system` **cannot be forced on the phone**: the file-side classifier is unit-tested on known message shapes only. If the real text differs, a full disk would show a generic error, not `STORAGE_FULL`. This is recorded as residual.
4. **Cost per exclusive transaction.** Expo opens a separate connection per call. D-5 measures the median of 50 one-row writes. Above **20 ms** median, the finding goes back to the architect (ADR §3).
5. **Power loss** (not an app crash). `expo-file-system` exposes no `fsync`, so a rename may survive a power cut while the file data does not. The pending page has its CRC (R-CP-24) and the loaders reject bad data. Accepted as residual and written in `verify.md`.
6. **`npx expo install` may add plugin entries** that bring in storage permissions. T-12 and the existing permission test catch it.
7. **Queue re-entrancy.** A job that awaits `enqueue` deadlocks. Only synchronous nesting is detected. Mitigation: the rule is documented on `enqueue`, and later items keep a write's work inside one plan.
8. **Commit reported as failed after it committed.** In that case the store would remove files the committed rows reference. SQLite does not do this: a failed `COMMIT` rolls back or stays open, and the driver then rolls back. This is accepted, and noted here for reviewers.
9. **A new development build is needed** before the device checks. EAS queue time on the free plan can delay the verify step.

## CI concurrency and ordering

Not applicable: no workflow changes.

## Test plan

All tests run with `npm run verify` on Linux. The `node` project (`test/**`) uses real SQLite and the real file system in a temporary folder; the `app` project (`src/**/*.test.ts`) uses mocked native modules.

### Acceptance criteria

| AC | Tests |
|---|---|
| **Migration: empty database reaches the current schema** | T-1a: a fresh temporary file, then `openDatabase(APP_MIGRATIONS)`. Then: `user_version` = latest; `sqlite_master` holds exactly the expected `settings` DDL (a schema snapshot); `journal_mode` = `wal`. T-1b: open twice; each migration step ran once (a counting test list). T-1c: a test list whose step 2 throws gives `STORE_UNAVAILABLE`/`MIGRATION_FAILED`, `user_version` = 1, and no step-2 table. T-1d: list validation throws on a gap or a duplicate. |
| **Unknown newer version: reported, not overwritten** | T-2: create the database, set `user_version` = latest + 1, add a sentinel table and row, close it, and hash the main database file. Opening gives `STORE_UNAVAILABLE`/`DB_NEWER`. Afterwards `user_version`, the sentinel row, the `journal_mode` read by a fresh connection, and the file hash are all unchanged, and no migration step ran. |
| **Two writes run one after the other, never interleaved** | T-3a (unit): job 1 waits on a deferred promise and job 2 is queued. The event log is `start1, end1, start2, end2`, and job 2 does not start while job 1 is pending. T-3b (property, fast-check): random sequences of jobs with random async delays (deferred promises resolved in a random order) and random failures. Starts and ends alternate strictly, the order is FIFO, and a failed job does not block the next one. T-3c (real SQLite): two `store.write` plans are started without awaiting. Each reads a counter, awaits a deferred promise, then writes counter + 1. The final counter is 2, so there was no lost update. T-3d: a nested synchronous `enqueue` inside a job throws `QUEUE_REENTRANT`. |
| **`STORAGE_FULL` at a file write: no partial file, database unchanged** | T-4a: `faults` with `{ op: 'write', kind: 'noSpace' }` on the second of two plan files, after the first file was renamed. Result: `StorageError` `STORAGE_FULL`. No `.tmp` remains, no final file of this write remains (the first one is removed too), the transaction never ran, and the database snapshot (all rows of all tables, plus `user_version`) is unchanged. T-4b: `partialCrash` and then `noSpace` on a single file: no `.tmp` left. |
| **`STORAGE_FULL` at the transaction: no partial file, database unchanged** | T-5a (real `SQLITE_FULL`): the plan writes one file, then its transaction sets `PRAGMA max_page_count` to the current `page_count` and inserts a 1 MB value into a test table. The test driver's error maps to `STORAGE_FULL`. The file is removed (no final, no `.tmp`) and the database snapshot is unchanged. T-5b (fake): `faults` with `{ op: 'commit', kind: 'noSpace' }` gives the same result. T-5c: a full error at the second statement of a multi-statement transaction rolls back the first statement as well. |
| **Settings round trip, all four R-PR-11 settings** | T-6a: for each of `onboardingDone`, `paperDefault`, `guidanceSeen` and `stepViewMode`, `set`, close, reopen a new storage on the same file, and `load` returns the value. Covered values: both booleans, each of the three modes, a paper id, and `null` (row deleted). T-6b (property): a random sequence of partial `set` calls, then a reopen, equals the last value per key. T-6c: an empty database gives the defaults (`false`, `null`, `false`, `sketchOnPhoto`). T-6d: rows with bad JSON, a wrong type or an unknown mode give the default and log `SETTING_INVALID`. A `dbCleanupPending` row is ignored. T-6e: `set({ onboardingDone, paperDefault })` is one transaction: a commit fault leaves both unchanged. |

### Other scope items

- **T-7 R-PR-12.** `setUiPreference`: `getSnapshot()` shows the new mode synchronously, before the write resolves, and subscribers are notified once. The write goes through the queue: it is queued behind a blocked job and runs after it. With `noSpace` on the write, memory keeps the new mode, `SETTING_SAVE_FAILED` is logged, and there is no rejection. Two quick switches, A then B, store B.
- **T-8 stale writes (R-CP-41).** A plan whose transaction returns `stale` after a read gives `{ kind: 'stale' }`. Its pre-written files are removed, the database is unchanged even if the transaction wrote before returning stale (the store rolls back), `deleteAfterCommit` files are kept, and `WRITE_STALE` is logged.
- **T-9 file order and crash points (R-CP-39).** `crashPoints.test.ts` uses a reference plan: write file B, a transaction that switches a test row from A to B, and delete A after the commit. The test enumerates a crash at **every** port operation index of the plan (`write`, `move`, `remove`, `stmt`, `commit`), plus `partialCrash`. After each crash it restarts on the same file and folder and asserts:
  - the row points to A and A is complete, **or** the row points to B and B is complete with the exact bytes;
  - a referenced file is never missing or partial;
  - anything else is only a `.tmp` or an unreferenced file (an orphan for LM-033).

  This is also the pattern LM-032 and LM-073 reuse.
- **T-10 FileStore.**
  - `writeAtomic` creates parent folders.
  - The final file appears only after the rename: a `crash` at `move` leaves the `.tmp` and no final file.
  - A leftover `.tmp` and an existing unreferenced final file are replaced.
  - `removeInOrder` keeps the order (a spy port records the calls) and ignores missing files.
  - `checkRelPath` rejects `../x`, `/x`, `a//b`, `a/./b`, `''` and `x.tmp`.
  - Errors carry no path in `message`.
- **T-11 boundaries** (`test/lint/storage-boundaries.test.ts`, a static scan of `src/` and `app/`):
  - `expo-sqlite` is imported only in `expoSqliteDriver.ts`, `expo-file-system` only in `expoFilePort.ts`, and `expo-crypto` only in `cryptoIds.ts`;
  - no `node:` import and no `test/support` import in non-test `src/` files;
  - no `withTransactionAsync` (non-exclusive, R-CP-36);
  - no `expo-file-system` network API (`downloadFileAsync`, `createDownloadResumable`, `createUploadTask`, `uploadAsync`, `downloadAsync`, the `expo-file-system/legacy` import) (C-07, R-PV-3).

  Each rule has a positive and a negative fixture string.
- **T-12 config.** `test/app-config.test.ts` gains one case: no plugin entry named `expo-sqlite` or `expo-file-system`. The existing permission test still sees exactly `INTERNET`.
- **T-13 errors.** The classifiers map `{ errcode: 13 }`, `{ errcode: 13 | 0x100 }`, an `expo-sqlite`-style text "… database or disk is full", `{ code: 'ENOSPC' }` and "ENOSPC (No space left on device)" to full. They map `SQLITE_BUSY` (5), `EACCES` and a plain Error to `STORE_FAILED`. `StorageError.message` equals the code.
- **T-14 IdAdapter.** With `node:crypto.randomUUID` as the source: 10 000 IDs are all v4 (`/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/`) and unique. A source returning a v1 UUID, an uppercase UUID or `''` throws.
- **T-15 native bindings (app project, mocked).**
  - `expoSqliteDriver`: statements inside `exclusiveTransaction` go to the callback's transaction object, not the outer database. A rejected native call with the "database or disk is full" text becomes `STORAGE_FULL`. `close` calls `closeAsync`.
  - `expoFilePort`: `move` never passes `overwrite: true`; `remove` of a missing file resolves.
- **Main-connection settings.** In T-1a, `busy_timeout` on the main connection reads 2000.

### Device checks

Done by the user on the new development build, through the temporary `StorageProbe`. Recorded in `verify.md` as **pending - user** until done; no Maestro flow, since there is no screen.

- **D-1.** A fresh install opens `loomisy.db`. `user_version` = 1 and `journal_mode` = `wal`.
- **D-2.** Settings round trip across an app restart (force-stop), for all four settings.
- **D-3.** Separate connection: a `TEMP` table created on the main connection is **not** visible inside `withExclusiveTransactionAsync`. This confirms ADR §3. Either result is safe; record which one was seen.
- **D-4.** In a separate `probe.db`, a transaction sets `max_page_count` and inserts 1 MB. The probe shows `STORAGE_FULL` and the row count is unchanged.
- **D-5.** The median and p90 time of 50 one-row exclusive writes. The 20 ms escalation rule applies.

The probe shows codes and numbers only (R-PV-12). It is deleted before the commit, and `git status` shows that neither probe file is staged.

## Readings for the user's approval

- **R-1. Migration numbering.** ADR-0006 §4 and LM-032 speak of "schema v1" with all tables. This plan reads "schema v1" as the first **released** schema. LM-031 ships `user_version` 1 (`settings`), and LM-032 **appends** version 2 (records, attempts, gamification), never editing version 1. Development databases on the phone then upgrade cleanly. The released app starts at `user_version` 2 or later, which is harmless. *Alternative:* LM-032 rewrites version 1 before release, and every development install must clear its data.
- **R-2. Defaults.** A missing setting reads as `onboardingDone` false, `paperDefault` `null`, `guidanceSeen` false and `stepViewMode` `sketchOnPhoto` (PRQ-7). `paperDefault` `null` means "no choice yet"; the region default (`defaultPaperFor`) is computed by the screens, not stored.
- **R-3. `paperDefault` is an opaque paper id** in storage: a non-empty string, at most 32 characters. It is checked against ADR-0007's five ids by LM-021's paper list where it is used, so the storage layer does not copy the domain's list. An unknown id falls back to the region default there.
- **R-4. Which writes are awaited.** Only the step-view mode is memory-first (R-PR-12). `onboardingDone` and `paperDefault` (R-PR-18) and `guidanceSeen` are awaited writes. If saving `guidanceSeen` fails, S-14 may show again next time, which is harmless.
- **R-5. Replacing a final file.** `writeAtomic` deletes an existing file at the final name before the rename. ADR §6 makes every referenced file name unique, so an existing final can only be an unreferenced leftover, for example from a crash before its transaction. Refusing to write would strand the user instead.
- **R-6. Post-commit delete failures** (superseded files) do not fail the write. They are logged as a code and left as orphans for the next start's clean-up (R-CP-49).
- **R-7. Reads are not queued.** WAL lets them run alongside the exclusive writer. Only LM-034's maintenance makes reads wait (ADR §10). This item adds the `maintenance` entry point but no read lock.
- **R-8. `expo-crypto` is added** for the `IdAdapter`, as a third package beyond the two that ADR-0006 names. It is an Expo module, MIT, with no permission. No ADR change is proposed; this plan records it.
- **R-9. Busy timeout** is 2000 ms on the main connection (ADR §10 left the value to LM-031). It is not set on Expo's per-call transaction connection, because the queue means there is never a second writer.
