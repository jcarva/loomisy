# Plan: LM-018 Streak, local dates and the clock adapter

- Issue: #27 · Branch: `feat/27-streak-and-dates` · Size: M
- Written 2026-12-02 by the architect, against the worktree at `main` 48fc61c (LM-001 scaffold, domain-purity rule in `eslint.config.js`, `src/domain/math/` and `src/domain/evaluation/` from LM-022; Jest projects `node` (`src/domain/**`, `test/**`) and `app` (rest of `src/**`); no `src/platform/` yet).

## Scope

Restated from [LM-018](../../backlog/LM-018-streak-and-dates.md) and [gamification.md](../../specs/gamification.md) §7, §9, §12:

- **Dates** (R-GM-23…R-GM-25): pure `localDateOf(epochMs, utcOffsetMinutes)`, day arithmetic on calendar dates, strict `YYYY-MM-DD` validation (years 2000–9999, Gregorian leap years).
- **Streak rule** (R-GM-28, R-GM-29): `applyStreakActivity` with the six cases and their `change` values, re-anchoring at gap ≤ −2 (GQ-7), and the `reconciling` option (amended 2026-12-02) that turns that row into `ignored`.
- **View** (R-GM-30): `viewStreak` with `activeToday: true | false | 'unknown'`.
- **`ClockAdapter`** (capture R-CP-62, R-GM-24) in `src/platform/`: the only reader of `Date.now()` and `getTimezoneOffset()`, tested in Node with `TZ` set per zone (AC-GM-18).
- `GAMIFICATION_VERSION` (= 1) and the version-tied snapshot of the streak sequences (AC-GM-22, streak part).
- Device checks V-1 and V-2 (§7.5) on the user's phone, recorded in `verify.md`.

**Not done here:** points, levels, `MULT_PCT`, `LEVEL_CURVES` and their snapshot (LM-017); the state object, `recordStepPass`, `awardDrawing`, `reconcileAwards`, `loadState` (LM-019); persistence and the submit-date wiring of AC-GM-19 (LM-032); the invalid-state rebuild of ADR-0006 §7 (LM-033); keeping "today" current on screen, R-GM-27, AC-GM-20 and AC-GM-30 (LM-048); translation keys (LM-003). R-GM-26 (event time is the submit date) is a caller rule: this item only gives callers the adapter to read the date at submit time.

## Approach

### Module layout

| File | Contents |
|---|---|
| `src/domain/gamification/date.ts` | `LocalDate` (= `string`), `isValidLocalDate`, `assertLocalDate`, `dayNumber`, `dateFromDayNumber`, `daysBetween`, `localDateOf`, `UTC_OFFSET_MIN_MINUTES` (−720), `UTC_OFFSET_MAX_MINUTES` (840). |
| `src/domain/gamification/streak.ts` | `Streak`, `StreakChange`, `StreakLine`, `StreakView`, `initialStreak`, `isValidStreak`, `applyStreakActivity`, `viewStreak`. |
| `src/domain/gamification/version.ts` | `GAMIFICATION_VERSION = 1` (R-GM-33). LM-017 imports it and adds its own snapshot; it does not define a second constant. |
| `src/domain/gamification/index.ts` | Public exports of the three files (LM-017 and LM-019 add theirs). |
| `src/platform/clock.ts` | `ClockReading`, `ClockAdapter`, `createSystemClock`, `systemClock`. **No imports and erasable TypeScript only** (no `enum`, no parameter properties), so Node can load it with type stripping in the time-zone test (below). A header comment says why. |
| `src/platform/today.ts` | `localToday(clock)`: `localDateOf` of one `clock.now()` reading. The single place the app turns "now" into a date. |
| `test/support/fake-clock.ts` | `createFakeClock(reading)` with `now()`, `set(reading)`, `advance(ms)`: the adapter's fake (R-CP-62), for LM-032 and LM-048 tests. |
| `test/support/tz-probe.mjs` | Child script for AC-GM-18 (below). |

Imports go `platform → domain` only. The domain files follow the purity rule (relative imports, `Math.<name>` only, no `Date`, `Intl`, `process`). Wording in names and comments: "streak", "local date", "rule"; never "AI", "smart", "intelligent" (C-08).

### Dates (R-GM-23…R-GM-25)

- **Validation.** `isValidLocalDate(x)`: `typeof x === 'string'`, matches `/^(\d{4})-(\d{2})-(\d{2})$/` (ASCII digits; no `u` flag needed), year 2000–9999, month 1–12, day 1–`daysInMonth(y, m)`; leap year when `y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)` (2000 and 2400 leap, 2100 not). `assertLocalDate` throws `RangeError` naming the value. Every exported date function asserts its date inputs, so AC-GM-5's dates throw from `dayNumber`, `daysBetween`, `applyStreakActivity` and `viewStreak`. *Rejected:* a branded type (state loaded from storage would need casts everywhere; validation at the boundary is what protects).
- **Day number.** `dayNumber(date)`: days since 1970-01-01, by `days_from_civil`; `dateFromDayNumber(n)`: by `civil_from_days`, zero-padded `YYYY-MM-DD`, and asserts the result is in 2000–9999. Source: H. Hinnant, "chrono-Compatible Low-Level Date Algorithms", <https://howardhinnant.github.io/date_algorithms.html> ("Consider these donated to the public domain"; cited in a comment, our own TypeScript port). The C++ integer divisions become `Math.floor(a / b)` (exact for these magnitudes; the `era` branch for negative values is kept so the functions are total for any integer). Anchors: `dayNumber('1970-01-01') = 0`, `'2000-01-01' = 10957`, `'2026-12-01' = 20788`, `'9999-12-31' = 2932896`.
- **`daysBetween(from, to)`** = `dayNumber(to) − dayNumber(from)` (R-GM-25). Never timestamps divided by 24 h.
- **`localDateOf(epochMs, utcOffsetMinutes)`** (R-GM-24): `epochMs` must be a safe integer; `utcOffsetMinutes` an integer in [−720, 840] (UTC−12 to UTC+14; `-0` accepted); otherwise `RangeError` (AC-GM-5: 841 and 30.5 throw). Then `days = Math.floor((epochMs + utcOffsetMinutes * 60000) / 86400000)` and `dateFromDayNumber(days)`, which throws outside 2000-01-01…9999-12-31. `Math.floor` on this division is exact: the sum stays below 2^53, and a quotient within one ulp of an integer is impossible at these sizes (the boundary tests at ±1 ms pin it).

### Streak (R-GM-28…R-GM-30)

- `type Streak = { readonly current: number; readonly longest: number; readonly lastActiveDate: LocalDate | null }`.
- `type StreakChange = 'started' | 'same' | 'extended' | 'restarted' | 'ignored' | 'reanchored'`.
- `initialStreak()` returns a new `{ current: 0, longest: 0, lastActiveDate: null }` (a function, not a shared constant, so no caller can mutate a shared object).
- `isValidStreak(x): x is Streak`: a plain object; `current` and `longest` safe integers with `0 ≤ current ≤ longest`; `lastActiveDate` null exactly when `current` is 0, otherwise a valid date. This is the streak clause of R-GM-32, exported for LM-019's `loadState` (AC-GM-24's "longest < current" and "2026-13-01" cases).
- `applyStreakActivity(streak, date, options?: { reconciling?: boolean })` → `{ streak, change }`. Asserts `isValidStreak(streak)`, `assertLocalDate(date)`, `reconciling` boolean or absent. With `gap = daysBetween(lastActiveDate, date)`, exactly the R-GM-29 table; with `reconciling: true`, gap ≤ −2 gives `ignored` instead of `reanchored`. Always returns a **new** streak object (R-GM-35), never mutates the input. The option lives here so LM-019's `recordStepPass` and `reconcileAwards` delegate to one rule instead of re-implementing it. *Rejected:* a separate `applyReconciledActivity` (two names for one table).
- `viewStreak(streak, today)` → `{ current, longest, activeToday, line }`, the R-GM-30 table: `current` is the shown streak; `longest` as stored; `line` is `'none' | 'doneToday' | 'notYet' | 'startNew' | null` (null for the `'unknown'` row). `line` is an addition to the R-GM-36 proposal ("names are a proposal for the architect"): it keeps the gap-to-line mapping in tested domain code, so LM-048 maps a tag to `gamification.streak.<line>` instead of re-deriving it. It is a tag, not a translation key.

### Clock adapter (R-GM-24, R-CP-62)

```ts
export type ClockReading = { readonly epochMs: number; readonly utcOffsetMinutes: number };
export interface ClockAdapter { now(): ClockReading }
export function createSystemClock(nowMs: () => number = () => Date.now()): ClockAdapter;
export const systemClock: ClockAdapter;
```

- `now()` reads the instant once and the offset **for that same instant**: `const ms = nowMs(); const o = new Date(ms).getTimezoneOffset(); return { epochMs: ms, utcOffsetMinutes: o === 0 ? 0 : -o }`. One call gives a consistent pair, so a reading taken across a DST switch cannot mix the old offset with the new instant. *Rejected:* two methods (`nowMs()`, `utcOffsetMinutes()`), which allow exactly that mismatch.
- `-0` is normalised to `0` (UTC and Lisbon in winter), so readings compare and serialise plainly.
- `nowMs` is injectable so AC-GM-18 tests the real time-zone lookup at a fixed instant. Production uses `systemClock`.
- If V-1 fails (see Risks), a native fix only changes this file; the domain and callers keep the same interface.

### Time-zone tests in Node: what is reliable in Jest

- **Not reliable: `process.env.TZ = ...` inside a test file.** Jest gives each test file a copy of `process` whose `env` is a proxy (`jest-util` `createProcessObject`); the assignment never reaches Node's real `process.env` setter, which is what makes Node reset its time-zone cache (Node ≥ 13, documented under `TZ` in the CLI docs). So the zone would silently stay the machine's.
- **Chosen: one child Node process per zone, with `TZ` set when it starts.** `test/platform/clock-tz.test.ts` (Jest `node` project) runs, for each zone of the AC-GM-18 table, `execFileSync(process.execPath, [tz-probe.mjs, JSON.stringify(instants)], { env: { PATH, TZ: zone }, encoding: 'utf8', timeout: 15000 })` with a minimal environment (no inherited `NODE_OPTIONS`). The probe imports `src/platform/clock.ts` directly (Node 26 type stripping, stable since v25.2; explicit `.ts` path in the import), calls `createSystemClock(() => ms).now()` for each instant, and prints JSON: the readings plus `Intl.DateTimeFormat().resolvedOptions().timeZone`. The parent then asserts the zone name equals the requested one (proves `TZ` took effect, so a passing Lisbon/UTC row is not vacuous), the offset equals the table's, and `localToday({ now: () => reading })` equals the table's date. Six zones, six short processes (well under a second each).
- *Rejected:* a custom Jest environment that sets the real `process.env.TZ` in the worker (relies on the transitive `jest-environment-node`, of which two versions are installed, 29.7 and Jest 30's own); a nested Jest run per zone (slow, recursive config).
- *Fallback if Node will not load `clock.ts` as a module* (format detection for `.ts` without `"type"`): spawn the Jest binary per zone on a single test file with `TZ` set. The implementer records which path was used in `verify.md`.

### Snapshot (AC-GM-22, streak part)

`streak.test.ts` holds an append-only `STREAK_SNAPSHOTS: Record<number, readonly Sequence[]>`; entry `1` is the AC-GM-16 table (start state, inputs, expected states, changes, views). The test requires `STREAK_SNAPSHOTS[GAMIFICATION_VERSION]` and replays it exactly, so the same data proves AC-GM-16 and pins the outputs to the version. A rule change without a version bump fails; with a bump, a new entry is added and entry `1` stays as history. Editing entry `1` in place is a **blocking review finding** (stated in the file header, as in LM-022). LM-017 keeps its points and level snapshot in its own file, keyed by the same constant. *Rejected:* a Jest `.snap` file (`jest -u` rewrites it silently).

### Interfaces for later items

- **LM-019:** `applyStreakActivity(..., { reconciling })`, `StreakChange`, `isValidStreak`, `initialStreak()`.
- **LM-033 (ADR-0006 §7 rebuild):** "sets the streak to the initial value" means `initialStreak()`; nothing else from this item is needed.
- **LM-032 (AC-GM-19):** read `localToday(clock)` when the photo is **submitted** and store it with the pending attempt; tests use `createFakeClock`.
- **LM-048 (R-GM-27, AC-GM-20):** recompute `localToday(systemClock)` on `AppState` → `active` and with a timer to the next local midnight that **re-reads the adapter when it fires** (the offset may have changed); never compute "today" from the timer alone.

## Files

Add: `src/domain/gamification/date.ts`, `date.test.ts`, `streak.ts`, `streak.test.ts`, `streak.property.test.ts`, `version.ts`, `index.ts`; `src/platform/clock.ts`, `clock.test.ts`, `today.ts`, `today.test.ts`; `test/platform/clock-tz.test.ts`; `test/support/tz-probe.mjs`, `test/support/fake-clock.ts`, `test/support/fake-clock.test.ts`. Plus `docs/cycles/LM-018/verify.md` (tester).
Change: nothing else. No protected path, no `package.json`, no `jest.config.js`, no `app.json`.

## Data and API changes

New pure domain API (`src/domain/gamification/index.ts`): `GAMIFICATION_VERSION`, `LocalDate`, `isValidLocalDate`, `assertLocalDate`, `dayNumber`, `dateFromDayNumber`, `daysBetween`, `localDateOf`, `Streak`, `StreakChange`, `StreakView`, `StreakLine`, `initialStreak`, `isValidStreak`, `applyStreakActivity`, `viewStreak`. Platform: `ClockAdapter`, `ClockReading`, `createSystemClock`, `systemClock`, `localToday`. No storage, schema or UI.

## Dependencies

None added. Property tests use a small seeded PRNG (mulberry32) inside the test file instead of `fast-check`, which is not installed; the domain rule's "fast-check" is met in spirit (random, reproducible, seed printed on failure), as in LM-022. Adding `fast-check` is a separate decision if a later item needs shrinking.

## Native changes

None. No permission, plugin or build profile. V-1/V-2 run on the **installed development build** with JS from Metro (as in LM-001's device check); no new `eas build` is needed unless the installed build is gone.

## Risks

- **V-1 may fail: Hermes caches the time zone.** Hermes keeps the local-time offset cached while the app runs; a reset API was merged upstream (facebook/hermes PR #1693, 2025-06) but must be **called from native code** when the zone changes, and Callstack publishes `timezone-hermes-fix` (MIT, native module, 0.5.x for RN ≥ 0.87) for exactly this. Whether RN 0.88 / Expo 58 calls the reset on Android is not confirmed. If V-1 fails while running or after resume, the item cannot close (§7.5); **the user decides**: accept "the new zone applies after the app restarts" as a §7.6 limit (spec change), or add a native fix (new dependency, development build, own item or ADR). The adapter's one-method interface keeps either fix local to `clock.ts`.
- **Phone date before 2000 or after 9999.** `localDateOf` throws, by AC-GM-5's date range. A phone whose clock fell back to 1970 (dead battery) would make every caller throw. **Spec gap**, for the analyst: what recording a pass does when the phone's date is out of range (suggestion: the pass is recorded, the streak update is skipped). LM-032 and LM-048 must catch it either way.
- **Type stripping of `clock.ts` in the child process.** Depends on Node 26 loading an import-free `.ts` file with ESM syntax; the fallback is named above. `clock.ts` must stay import-free; the time-zone test fails loudly if it does not.
- **Tz data in Node.** Official Node builds ship full ICU; the probe's zone-name assertion catches a build without it (the zone would read as UTC).
- **Exhaustive date sweep time.** About 2.92 million days (2000–9999) checked against `Date` in UTC; expected 1–3 s. The test gets a 30 s timeout; the tester records the time. If it is over 5 s, keep the full round trip and check every day of 2000–2100 plus every 7th day after against `Date`.
- **Spec wording:** V-2 says "on the emulator"; there is no emulator on WSL2, so V-2 runs on the user's phone with zone and date set by hand. Equivalent for the adapter, but noted.

## CI concurrency and ordering

Not applicable (no workflow changes). The new tests run inside the existing `npm run verify` of `app.yml`.

## Test plan

Domain tests are in the Jest `node` project (`src/domain/**/*.test.ts`), type-checked by `tsconfig.test.json`. Test files may use `Date` as an independent oracle (the purity rule exempts tests). Local verification: `npm run verify` on WSL2. iOS: nothing to check (pure code; the adapter uses only standard `Date`).

| Criterion / rule | Test (file) | Cases |
|---|---|---|
| **AC-GM-5** (dates, offsets) | `date.test.ts` › validation | Throw (`RangeError`): "2026-02-30", "2027-02-29", "2026-2-3", "1999-12-31", "10000-01-01", each through `assertLocalDate`, `dayNumber`, `daysBetween`, `applyStreakActivity` (as date and as `lastActiveDate`) and `viewStreak` (as today). Accepted: "2028-02-29". Extra edges: "2000-02-29" and "2400-02-29" accepted; "2100-02-29", "2026-04-31", "2026-00-10", "2026-13-01", "2026-12-00", " 2026-12-01", "2026-12-01T00:00", "２０２６-12-01", `null`, `20261201` rejected; "2000-01-01" and "9999-12-31" accepted. `localDateOf`: offset 841, −721, 30.5, NaN, Infinity throw; −720 and 840 accepted; `epochMs` 1.5, NaN, Infinity throw. |
| R-GM-24 range | `date.test.ts` | `localDateOf(Date.UTC(2000,0,1), 0)` → "2000-01-01"; one ms earlier → throws; `Date.UTC(9999,11,31,23,59,59,999)` with 0 → "9999-12-31", with +840 → throws. |
| R-GM-25, civil algorithm | `date.test.ts` › day numbers | Anchors 0, 10957, 20788, 2932896 (above). Exhaustive over every day 2000-01-01…9999-12-31: `dayNumber(dateFromDayNumber(n)) === n` and `dateFromDayNumber(n) === new Date(n * 86400000).toISOString().slice(0, 10)`. `daysBetween` across month ends, 2028-02-28 → 2028-03-01 = 2, 2027-02-28 → 2027-03-01 = 1, 2026-12-31 → 2027-01-01 = 1, negative in reverse. DST: the C1 and C2 instants are 22 h apart and `daysBetween` of their dates is 1. |
| **AC-GM-17** | `date.test.ts` › table | All 13 rows of the `localDateOf` table, instant built with `Date.UTC`, offset from the table, exact date. Boundaries at ±1 ms: Kathmandu `2026-12-01T18:14:59.999Z` +345 → 2026-12-01, `18:15:00.000Z` → 2026-12-02; Berlin `2026-12-01T22:59:59.999Z` +60 → 2026-12-01, `23:00Z` → 2026-12-02; New York `2026-03-08T04:59:59.999Z` −300 → 2026-03-07. `-0` offset equals 0. |
| R-GM-24 (property) | `date.test.ts` › random | Seeded, 100 000 cases: `epochMs` uniform in the 2000–9999 range, offset integer in [−720, 840]: equals `new Date(ms + off * 60000).toISOString().slice(0, 10)` (skipping results outside the range, which must throw); for a fixed offset, non-decreasing in `epochMs`. |
| **AC-GM-16**, **AC-GM-22** (streak) | `streak.test.ts` › sequences | `STREAK_SNAPSHOTS[GAMIFICATION_VERSION]` exists and replays every row A1–A4, B1–B3, C1–C3, D1–D4, E1–E2, F1–F4, G1 exactly: new state (`toStrictEqual`), `change`, and where listed `viewStreak` (shown, `activeToday`). Rows that name a local time are driven **from the instant through `localDateOf`**: C1 `2026-03-29T00:30Z` +60; C2 `2026-03-29T22:30Z` +120; C3 `2026-11-01T05:30Z` −240, `06:30Z` −300, `2026-11-02T04:30Z` −300 (changes `extended`, `same`, `same`); D1 `2026-12-01T16:00Z` +540; D2 `2026-12-02T01:00Z` −480; D3 `2026-12-02T20:00Z` −480; D4 `2026-12-03T20:00Z` −480; E1 `2026-12-02T04:00Z` −480; E2 `2026-12-02T17:00Z` +540. The rest use the dates as given. F2 is a view only (no state change). |
| R-GM-29 (`reconciling`), AC-GM-33 streak part | `streak.test.ts` | (3, 5, 2026-12-05) + 2026-12-01: with `{ reconciling: true }` → `ignored`, state deep-equal; without → `reanchored`, (3, 5, 2026-12-01). With `reconciling: true` every other row of the table is unchanged (same changes as without). `{ reconciling: 'yes' }` throws. |
| R-GM-30 | `streak.test.ts` › view | One case per row: null → (0, 0, false, `'none'`); gap 0 → (current, true, `'doneToday'`); gap 1 → (current, false, `'notYet'`); gap 2 and gap 400 → (0, false, `'startNew'`); gap −1 and −9 → (current, `'unknown'`, null). `longest` always as stored. Input not mutated. |
| R-GM-35 | `streak.test.ts` | Inputs deep-frozen; every case returns a new object (`not.toBe(input)`), input unchanged; output JSON round trip deep-equal. `isValidStreak`: accepts `initialStreak()`, (1, 1, date), (0, 5, null); rejects (2, 1, date), (0, 0, date), (1, 1, null), (−1, 0, null), (1.5, 2, date), lastActiveDate "2026-13-01", `null`, an array, a string. `applyStreakActivity` throws on each rejected value. |
| **AC-GM-21** | `streak.property.test.ts` | Seeded mulberry32, fixed seed list (seed printed in each failure message), 2 000 sequences of 1–40 dates from a start in 2001–9998; steps drawn from gaps −3…+3 (weighted to 0 and 1) plus occasional jumps of ±2…400 days, steps leaving the range skipped. The test's expected gap comes from `Date.UTC` (independent of `dayNumber`). After each step: `longest` never decreases; after the first activity `longest ≥ current ≥ 1`; `change` is the R-GM-29 case of the gap (`started` only first); `lastActiveDate` unchanged exactly for `same` and `ignored`; output `JSON.parse(JSON.stringify(x))` deep-equals it. Same run with `reconciling: true`: never `reanchored`. `viewStreak` on random `today`: `activeToday` matches the gap sign, shown ≤ stored `current`. |
| **AC-GM-18** | `test/platform/clock-tz.test.ts` | For each zone (Europe/Berlin, America/New_York, Asia/Tokyo, America/Los_Angeles, Europe/Lisbon, Asia/Kathmandu), one child process with `TZ` set; for every table row of that zone: reported zone name equals `TZ`, `utcOffsetMinutes` equals the table's offset, `localToday` equals the table's date. Plus a Lisbon reading's offset is `0`, not `-0`. |
| R-CP-62, R-GM-24 (adapter) | `src/platform/clock.test.ts`, `today.test.ts`, `test/support/fake-clock.test.ts` | `createSystemClock(() => 1_000)` returns `epochMs` 1000 and an integer offset in [−720, 840]; `nowMs` is called once per `now()`; `systemClock.now().epochMs` is within 1 s of `Date.now()`. `localToday` with fake readings (Kathmandu boundary, Tokyo row) gives the table dates. The fake clock's `set`/`advance` change the next reading. |
| Purity (R-GM-35) | `npm run lint` | The domain-purity rule passes on every new domain file; `src/platform/clock.ts` is outside it (it reads the clock). Domain never imports `src/platform/` (rule `import/no-restricted-paths`). |
| Wording (C-08) | review | No "AI", "smart", "intelligent" in names or comments. |
| **V-1** (manual, user's phone) | `verify.md` | Development build with JS from this machine. For the session the tester adds a temporary probe to the placeholder screen (not committed; `git status` clean afterwards is recorded): it shows `systemClock.now()` and `localToday(systemClock)`, refreshed every second and on `AppState` → `active`. Steps: with automatic time zone off, change the zone in system settings (Berlin → New York) (a) with the app in the foreground, (b) with the app in the background, then resume. Pass: the offset and date shown change to the new zone in both cases without restarting the app. Record the phone model, Android version and results. |
| **V-2** (manual, user's phone) | `verify.md` | Same probe, extended to list, for the phone's current zone, `createSystemClock(() => ms).now()` and the date for every AC-GM-18 row of that zone. Set the zone to America/New_York: the five New York rows match the table; set Europe/Berlin: the four Berlin rows match. Live crossing: automatic date and time off, zone New York, clock set to 2026-03-08 01:58; after 02:00 the probe shows offset −240 (was −300) and the date stays 2026-03-08. Restore automatic date, time and zone afterwards. |

Out of this item's tests: AC-GM-19 (LM-032), AC-GM-20 and AC-GM-30 (LM-048), AC-GM-24 and AC-GM-33's `recordStepPass` part (LM-019), AC-GM-22's points part (LM-017).
