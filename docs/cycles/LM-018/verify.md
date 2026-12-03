# Verification: LM-018

Tester run on 2026-12-02, worktree `feat/27-streak-and-dates` at base `48fc61c` (changes uncommitted). Node v26.13.0, WSL2.

## Attempt 1

### Commands and results

| Command | Result |
|---|---|
| `npm run verify` (before tester additions) | pass: 16 suites, 215 tests, 0 snapshots; expo-doctor 20/20; export check passed; 1m45s wall (Jest 63 s under cold cache) |
| `npm run verify` (after tester additions, probe in place) | pass: 18 suites, 250 tests, 0 snapshots; typecheck, lint (max-warnings 0), prettier, expo-doctor 20/20, Metro export (1131 modules, Hermes bundle 2399 KiB) all pass; 59 s wall, Jest 35.6 s |
| `node harness/scripts/deps-check.mjs` | pass: "no denied dependencies" |

`package.json`, `jest.config.js` and protected paths are untouched by the implementation.

### Timings (single test files)

| File | In the full run | Alone | Note |
|---|---|---|---|
| `src/domain/gamification/streak.property.test.ts` | 44-51 s | 26 s | **Over 10 s: flagged.** Two tests (reconciling true/false), 2000 seeds each, about 8 `expect()` calls per step. Cause: `expect` per step (the same cost the implementer already found in the date sweep). Replacing the per-step `expect` with plain comparisons that throw a message with the seed would cut it to about 1-2 s. Not a failure; recommended before merge since it is more than half of the whole Jest run and will slow the CI job and every later `npm run verify`. |
| `src/domain/gamification/date.test.ts` | 15-20 s | 5.6 s | Slow only under parallel load. Under 10 s alone. |
| `src/domain/evaluation/score.test.ts` (existing) | 13-18 s | 4.9 s | Not part of this item. |
| `test/platform/clock-tz.test.ts` | 1.6-3.7 s | | Six child processes; fine. |

Time-zone test path: the plan's chosen path worked (child Node per zone, `TZ` at start, Node 26 type stripping loads `src/platform/clock.ts`); the zone-name assertion proves `TZ` took effect, including Lisbon and Kathmandu (Katmandu alias accepted).

### Criteria map

| Criterion | Test (file) |
|---|---|
| AC-GM-5 (dates, offsets) | `date.test.ts` "validation": rejected list through `assertLocalDate`, `dayNumber`, `daysBetween`; offsets 841, -721, 30.5, NaN, Infinity; epochMs 1.5, NaN, Infinity; accepted 2028-02-29, 2000-02-29, 2400-02-29, 2000-01-01, 9999-12-31; `streak.test.ts` throws via `applyStreakActivity` / `viewStreak` |
| R-GM-24 range | `date.test.ts` "range"; `edges.test.ts` "range edges", "tryLocalDateOf null paths" (to the millisecond, with offsets) |
| R-GM-25 day arithmetic | `date.test.ts` "day numbers"; `edges.test.ts` "day-number sweep gap" (see deviation 3) |
| AC-GM-17 | `date.test.ts` "localDateOf table" (13 rows), Kathmandu, Berlin, New York boundaries at +/-1 ms, `-0`; `edges.test.ts` date-line and Intl-oracle walks |
| AC-GM-16, AC-GM-22 (streak part) | `streak.test.ts` "sequences" replaying `STREAK_SNAPSHOTS[GAMIFICATION_VERSION]` rows A1-G1 |
| R-GM-29 `reconciling`, AC-GM-33 streak part | `streak.test.ts`; `edges.test.ts` "flying from Kiritimati to Pago Pago" |
| R-GM-30 | `streak.test.ts` "view"; `edges.test.ts` range-end view |
| R-GM-35 | `streak.test.ts` (frozen inputs, new objects, `isValidStreak` table); `edges.test.ts` `-0` counts |
| AC-GM-21 | `streak.property.test.ts` (2000 seeds x 2 modes) |
| AC-GM-18 | `test/platform/clock-tz.test.ts`: 6 zones, 13 rows, zone name, offset, date, Lisbon `0` not `-0` |
| R-CP-62, R-GM-24 adapter | `src/platform/clock.test.ts`, `today.test.ts`, `test/support/fake-clock.test.ts`; `clock-edge.test.ts` |
| Purity, domain/platform import rule | `npm run lint` pass |
| Wording C-08 | grep for AI / smart / intelligent in new files: none |
| V-1, V-2 | **pending, user's phone** (below) |

Out of scope per plan: AC-GM-19, 20, 24, 30, 33 (recordStepPass part), AC-GM-22 points part.

### Tests added by the tester (test files only)

- `src/domain/gamification/edges.test.ts` (25 tests):
  - Hourly (and 15-minute) walks against `Intl.DateTimeFormat` as an independent oracle. For Berlin and New York around both DST changes, Lord Howe (30-minute DST) in April and October, Kathmandu, and a whole year in Berlin (365-day streak, never restarts), every local date follows the previous (gap 0 or 1) and `localDateOf` equals the Intl date. Samoa's skipped 2011-12-30 gives a gap of 2.
  - Date line: Kiritimati +840 rolls at 10:00Z, Pago Pago -660 at 11:00Z (checked against Intl); +840 and -720 can be two days apart; streak behaviour for gap -1 / -2 (`ignored`, `reanchored`, `reconciling` `ignored`, view `unknown`).
  - 2000 and 9999 edges: streak start/extend/same/view at both ends, whole-range span 2921939 days, dates just outside throw.
  - `-0`: offset, instant, a stored `-0` streak count (accepted, result has no `-0`, view shows `0`).
  - `tryLocalDateOf` null paths: both range ends at +/-1 ms with offsets, negative/1970/MIN_SAFE/MAX_SAFE instants, still throws for NaN, Infinity, 1.5, unsafe ints and bad offsets, agrees with `localDateOf` where that succeeds.
  - Two dense day-number sweeps (2101-2500 and 9600-9999; see deviation 3), about 3 s.
- `src/platform/clock-edge.test.ts` (9 tests): `getTimezoneOffset` mocked to `0` and `-0` gives `+0`; negation of -840, 720, -345, 300; `localToday` / `tryLocalToday` at 2000 and 9999 edges, `-0`, extreme-offset date difference, one clock read per call.

A planned test of a gap of -1 from a real DST transition (Asuncion) was dropped: no real zone in current ICU data moves the local date backwards at a transition, so the gap -1 path is covered with the date-line travel case instead.

### Deviations assessment

1. **1970 anchor not testable: acceptable.** 1970-01-01 is outside the 2000-9999 range, so `dayNumber` must reject it. The algorithm is anchored by 2000-01-01 = 10957, 2026-12-01 = 20788, 9999-12-31 = 2932896 and by agreement with `Date` over thousands of days. `dateFromDayNumber(0)` throwing is implied by the 10956 test. No spec change.
2. **`tryLocalDateOf` / `tryLocalToday`: acceptable, additive.** The throwing versions stay as AC-GM-5 requires; the try versions return null only for a date outside 2000-9999 and still throw on a bad offset or non-integer instant (tested). Follow-ups for the lead, not defects: (a) the plan listed "what a pass does when the phone date is out of range" as a spec gap for the analyst, and the spec is still silent, so the spec should record it; (b) LM-032 and LM-048 must use the `try` versions or catch.
3. **Sweep reduced: acceptable, but the stated reason in the code comment is wrong.** The plan itself allowed this fallback. The comment says "7 is coprime to the 146097-day cycle". It is not: 146097 = 7 x 20871 (400 years are exactly 20871 weeks). A stride of 7 therefore visits only one of seven residue classes of days inside each 400-year cycle, so after 2100 about 1/7 of the calendar positions are checked. The tester added two dense sweeps (every day of 2101-2500, a full 400-year cycle including 2400-02-29, and every day of 9600-9999), which close the gap because the algorithm is periodic in 400 years. They pass. Suggest fixing the comment in `date.test.ts` (implementer, wording only).

### Failures

None automated. Existing-file observation only: the `streak.property.test.ts` runtime above.

## Device checks (instructions)

V-1 and V-2 need the user's Android phone. The tester cannot run them.

### Temporary probe (uncommitted)

- New file `src/ui/screens/ClockProbe.tsx` (untracked) and a 3-line edit to `src/ui/screens/PlaceholderScreen.tsx` (modified, tracked). `npm run verify` passes with the probe in place (lint, prettier, types, tests, export).
- It shows: app state, the zone name from `Intl` (as Hermes reports it), `systemClock.now()` as an ISO instant, the offset in minutes, and `localToday(systemClock)`, refreshed every second and whenever `AppState` changes. For V-2 it lists the AC-GM-18 rows for the current zone as `OK` or `MISMATCH` with wanted and got values (it uses `createSystemClock(() => fixedInstant)`, so it works on any real date).
- **Remove:** `git checkout -- src/ui/screens/PlaceholderScreen.tsx && rm src/ui/screens/ClockProbe.tsx`. Do not `git add` either before then.
- After removal, `git status` should list only the LM-018 files (no `ClockProbe`, no `PlaceholderScreen.tsx`).

### Setup

1. In the worktree run `npx expo start --dev-client`. Open the installed development build on the phone and connect to Metro (same Wi-Fi, or `--tunnel`). Only if the installed build is gone, a new `eas build` is needed.
2. Home screen shows "Loomisy" and the PROBE block. Note phone model and Android version.
3. In system settings turn **Automatic time zone** off (and **Automatic date and time** off where noted).

### V-1: new zone is seen while running and after resume

1. Set zone to Europe/Berlin (Android lists it as a city, for example Berlin). Open the app. Probe shows zone Europe/Berlin, the offset (60 in winter), and the Berlin date.
2. **(a) Foreground.** Use split-screen or a pop-up window if the phone allows, or the quick-settings route, so the app stays visible while you change the zone to America/New_York (New York). If the phone cannot keep the app in the foreground, note that and use (b) only. Wait up to 5 s. Pass: offset shows -300 (-240 in summer) and the date is the New York date, without restarting the app. Record the offset and zone shown.
3. **(b) Background then resume.** Set zone back to Europe/Berlin first and confirm the probe is correct. Press Home (app in the background), change the zone to America/New_York, return to the app. Pass: offset and date are the New York ones within 1-2 s, without restarting. Record.
4. Repeat 2-3 with Asia/Kathmandu (offset 345) if convenient (half-hour offsets).
5. Record: phone, Android version, zone shown by `Intl`, the offsets before and after for (a) and (b), pass or fail. If it fails (offset stays the old zone until the app is force-stopped), V-1 is failed: the plan's Risks section applies and the user decides between accepting "applies after restart" (spec change) and a native fix.

### V-2: AC-GM-18 rows and a live DST crossing

1. Set zone America/New_York. The probe's "AC-GM-18 rows for this zone" should be 5 and every line `OK` (the table has five New York rows).
2. Set zone Europe/Berlin: 3 rows (the spec table has three Berlin rows; the plan text said four), all `OK`. Also check Tokyo (1), Los Angeles (1), Lisbon (1), Kathmandu (2) if the phone lists them; all `OK`.
3. **Live crossing.** Turn automatic date and time off, zone America/New_York, set the clock to 2026-03-08 01:58 (this date is in the past, so Android may allow it; any year works if the offsets then are -300 before and -240 after, so 2027-03-14 01:58 for 2027). Watch the probe: before 02:00 offset -300; after the clock passes 02:00 it jumps to 03:00 and the probe shows offset -240 while the local date stays 2026-03-08. Pass: offset changed from -300 to -240 and the date stayed the same, without restarting the app. Record the times.
4. Optional, the fall-back: set 2026-11-01 01:58 (New York, first pass): offset -240; after the change offset -300 and date 2026-11-01.
5. **Restore** automatic date and time and automatic time zone afterwards.

Record each result (pass / fail, offsets, phone, Android version) here or tell the lead.

## Device checks (results)

Run by the user on 2026-12-03 (UTC) on a Pixel 4a, Android 13, development build with the probe.

- **V-1 (zone change without restart).** Start: the phone's own zone; probe correct. Europe/Berlin at about 01:48Z: offset 60, localToday 2026-12-03. After switching to America/New_York with the app running (no restart), at about 01:49Z: offset -300, localToday 2026-12-02.
  - (a) zone change while the app is in the foreground: not run. The phone cannot keep the app on screen while the zone changes in Settings, so the plan allows (b) only. The app re-reads the zone on every `now()` call and when AppState returns to `active`, so (b) covers the code path.
  - (b) zone change in the background, then resume: PASS. Berlin changed to New York with no restart, and the probe showed the new offset and date on return.
- **V-2 (AC-GM-18 rows): PASS.** Berlin 3 of 3 rows OK (2026-03-29T00:30Z -> 60 / 03-29; 2026-03-29T22:30Z -> 120 / 03-30; 2026-12-01T23:30Z -> 60 / 12-02). New York 5 of 5 rows OK.
- **Live DST crossing: PASS.** New York, clock 2026-03-08 01:58 past 02:00: offset went from -300 to -240, date unchanged. Automatic date, time and zone were restored.

The probe was then removed: `PlaceholderScreen.tsx` and `tsconfig.json` (rewritten by Expo while Metro ran) were restored to their `HEAD` content, and `ClockProbe.tsx` deleted (the tester's role cannot run `git checkout`, so the files were rewritten from `git show HEAD:<path>`). `git status` shows only LM-018 files: `docs/backlog/LM-018-...md` (modified), `docs/cycles/LM-018/`, `src/domain/gamification/`, `src/platform/`, `test/platform/`, `test/support/`.

## Attempt 2 (after the probe was removed, implementer's speed-up and comment fix)

| Command | Result |
|---|---|
| `npm run verify` | pass: 18 suites, 250 tests, 0 snapshots; typecheck, lint, prettier, expo-doctor 20/20, Metro export all pass; Jest 23.1 s, 1m17s wall |
| `node harness/scripts/deps-check.mjs` | pass: no denied dependencies |

`streak.property.test.ts` is no longer among the slowest files. The machine was loaded during the per-file timing run (`date.test.ts` 42.9 s, `score.test.ts` 39.2 s, `domain-purity.test.ts` 21.9 s, `edges.test.ts` 20.1 s, all inflated by parallel load and the concurrent runs; whole Jest run only 23 s). Not a failure.

## Attempt 3 (after fix round 1)

| Command | Result |
|---|---|
| `npm run verify` | pass: 18 suites, 252 tests, 0 snapshots; typecheck, lint, prettier, expo-doctor 20/20, Metro export all pass; Jest 33.5 s, 1m29s wall |
| `node harness/scripts/deps-check.mjs` | pass: no denied dependencies |
| `date.test.ts` alone | 55 tests, 6.4 s (under 10 s) |

Fix-round checks, each against its test:

- R1, integer offsets from the clock: `clock.test.ts` and `clock-edge.test.ts` assert `Number.isInteger` on the offset; `clock-edge.test.ts` also covers `0` and `-0` from `getTimezoneOffset`. Pass.
- R2, `-0` flag in the probe: `test/support/tz-probe.mjs` computes `offsetsAreNotNegativeZero` in the child process; `clock-tz.test.ts` asserts it for Lisbon. Pass.
- R3, snapshots in their own file: `streak.snapshots.ts` holds `STREAK_SNAPSHOTS`, and `streak.test.ts` imports it. Every view carries `line`. The digest test bites: with entry 1 mutated (`shown: 1` changed to `2` in row A1) `streak.test.ts` failed with "STREAK_SNAPSHOTS[1] changed: changing entry 1 requires a GAMIFICATION_VERSION bump and a new entry." (2 failed, 40 passed). The file was restored; the rerun passed 42 of 42.
- R4, `tryLocalDateOf`: no try/catch in `date.ts`; it still throws `RangeError` on offsets 841, -721, 30.5, NaN, Infinity (`date.test.ts`). Pass.
- R5, monotonic loop: the loop in `date.test.ts` throws with the epoch and dates on a decrease. Pass.

Privacy check on this file: a search for local absolute paths returns nothing, and no mention of the previous start zone remains.

Result: PASS
