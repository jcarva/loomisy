# Spec: gamification (points, step multiplier, levels, daily streak)

> Status: **approved by the user, 2026-12-01.** All sections approved; open questions decided (§13). Revised once after the architect's review before approval. Amended 2026-12-01 (restart and one-transaction rules, approved with capture.md). Amended 2026-12-02 (`gamification.points.option` plural exemption in R-GM-41 and AC-GM-25, decided by the user with LM-003). Amended 2026-12-02 (text key `gamification.state.reset` and the invalid-state exception to R-GM-29 with AC-GM-35, from ADR-0006; a phone date outside 2000–9999 skips only the streak update, R-GM-26 note and AC-GM-34, from the LM-018 plan gate; open questions GQ-14 and GQ-15).

Related: [02-product.md](../02-product.md) (§2.2, P-03, P-04, P-05, P-06, P-07, P-09, P-10), [domain-complexity.md](domain-complexity.md) (approved 2026-12-01; R-CX-1, R-CX-10, R-CX-11, R-CX-13, CQ-10), [domain-construction.md](domain-construction.md) (approved 2026-12-01; R-STEP-1), [ADR-0003](../adr/0003-on-device-processing.md), constraints C-07, C-08, C-10 in [01-context.md](../01-context.md).

## 1. Purpose

Points, levels and a daily streak keep the user practising (P-06). This spec covers:

- the **step multiplier** and the **final points** of a drawing (P-05);
- **when** points are awarded, and how retries, abandoned and deleted drawings are treated (P-03);
- **levels**: how total points map to a level, and the progress shown;
- the **daily streak**: what a day is, what activity counts, and what happens with missed days, time zones, DST and clock changes;
- the gamification **state** kept on the phone, its versioning, and what the user sees.

All rules are **pure, deterministic, rule-based TypeScript functions** in the domain module (ADR-0003). They never read the clock: instants, offsets and dates are passed in. Nothing here is "AI", "smart" or "intelligent" (C-08).

## 2. Scope

**In scope (v1):** step multiplier, final points, the award of points, levels, the daily streak, the gamification state and its versioning, the gamification texts.

**Out of scope (v1):**
- Badges, hearts, lives, leaderboards, gems or any currency, purchases (P-06, §2.5 of the product doc).
- Accounts, sync, server time, any network call (C-07, P-07). There is no trusted clock (§7.6).
- Notifications in v1 (GQ-8).
- The complexity rating and `basePoints` (domain-complexity). This spec only consumes them (R-CX-13).
- How the drawing record is stored: `capture.md`. This spec lists the fields it needs (§11).
- Wiping all data and OS-level backups: `privacy.md` (§11).
- Statistics screens built on retry counts (P-03 keeps the counts; using them is a later item).

## 3. Inputs

**R-GM-1. Inputs.** Gamification receives, per drawing:
- `basePoints`: an integer from the stored rating (R-CX-1), checked against `BASE_MIN` and `BASE_MAX` imported from the complexity module (R-CX-11), never copied;
- `N`: the chosen step count, an integer in 3–10 (P-04, construction R-STEP-1);
- a `drawingId` (R-GM-3);
- local dates as `YYYY-MM-DD` strings (§7.1).

**R-GM-2. Invalid input.** Invalid input is a programming error and the function throws. The UI never offers such values. Per function:

| Function | Valid input |
|---|---|
| `finalPoints` | `basePoints` integer in [`BASE_MIN`, `BASE_MAX`]; `N` integer in 3–10 |
| `levelForPoints`, `levelProgress` | `P` integer in [0, `P_MAX`] (R-GM-20) |
| `levelThreshold` | `L` integer ≥ 1 |
| `localDateOf` | `epochMs` integer; `utcOffsetMinutes` integer in [−720, +840] |
| `awardDrawing` | `drawingId` non-empty string; `points` integer ≥ 1; `N` and `gamificationVersion` integers; `finishedOn` a valid date. No range checks on points or N here: ranges are checked once, in `finalPoints`, when the drawing starts (R-GM-7). |
| every date argument | `YYYY-MM-DD`, a real calendar date, year 2000–9999 |

**R-GM-3. Drawing IDs.** A `drawingId` is unique for the life of the install and never reused, even after the drawing is deleted. It is made outside the domain (for example a random UUID created by an adapter). The domain only checks that it is a non-empty string. Awards are kept in a `Map` or a prototype-free object, so any string (including `"__proto__"`) is a safe key.

## 4. Step multiplier and final points

### 4.1 Why fewer steps earn more

The stages of the construction are the same for every N (construction R-ST-3). With fewer steps, each step bundles more stages: more new lines to place correctly before the photo check, fewer chances to correct course. That is the extra difficulty the multiplier pays for (P-05). The number of stages per step (construction R-STEP-1):

| N | 10 | 9 | 8 | 7 | 6 | 5 | 4 | 3 |
|---|---|---|---|---|---|---|---|---|
| Largest step (stages) | 1 | 2 | 2 | 2 | 2 | 2 | 4 | 4 |
| Average stages per step (10 / N) | 1.0 | 1.11 | 1.25 | 1.43 | 1.67 | 2.0 | 2.5 | 3.33 |

### 4.2 The multiplier table

**R-GM-4. Multiplier.** `M(N)` is a fixed **table**, stored as an integer percentage `MULT_PCT[N]` so the points formula needs no floating point:

| N | 3 | 4 | 5 | 6 (default) | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|
| `MULT_PCT[N]` | 200 | 175 | 150 | 140 | 130 | 120 | 110 | 100 |
| Shown as | ×2 | ×1.75 | ×1.5 | ×1.4 | ×1.3 | ×1.2 | ×1.1 | ×1 |

Reasoning for the shape (this spec's own):
- **Range ×1 to ×2.** The most guided drawing (10 steps) earns its base points; the least guided (3 steps) earns double. No N earns less than the base, so choosing more help is never a penalty (GQ-1).
- **+0.1 per step removed from 10 down to 5**: in that range steps hold at most two stages, and the difficulty grows gently.
- **+0.25 per step at 4 and 3**: here the first steps bundle four stages (ball, side plane, centre and brow line at once), a clearly bigger jump.
- A table, not a formula: the values are few, readable, and easy to tune one by one (GQ-1).

**R-GM-5. Monotonic.** `MULT_PCT` strictly decreases as N grows. Every value is an integer ≥ 100, and `BASE_MIN · min(MULT_PCT[N] − MULT_PCT[N+1]) ≥ 100` (with the current values 10 · 10 = 100).

### 4.3 Final points

**R-GM-6. Formula.** `finalPoints(basePoints, N) = floor((basePoints · MULT_PCT[N] + 50) / 100)`, computed in integers. This is base × multiplier rounded half up, with no float error: for example 15 × 1.1 = 16.5 gives 17.

Consequences (checked in AC-GM-3, AC-GM-6):
- final points **strictly** increase with basePoints (N fixed): one more base point adds `MULT_PCT[N]` ≥ 100 to the exact product, so at least 1 point;
- final points **strictly** decrease as N grows (basePoints fixed): the product drops by at least `BASE_MIN` · 10 = 100, so at least 1 point;
- final points are integers from 10 to 60.

Final points per N for the edges of each tier. Base points per tier follow from R-CX-10 and R-CX-11: Easy (score 0–33) 10–17, Medium (34–66) 17–23, Hard (67–100) 23–30.

| N | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|
| Min (base 10) | 20 | 18 (17.5) | 15 | 14 | 13 | 12 | 11 | 10 |
| Top of Easy (base 17) | 34 | 30 (29.75) | 26 (25.5) | 24 (23.8) | 22 (22.1) | 20 (20.4) | 19 (18.7) | 17 |
| Top of Medium (base 23) | 46 | 40 (40.25) | 35 (34.5) | 32 (32.2) | 30 (29.9) | 28 (27.6) | 25 (25.3) | 23 |
| Max (base 30) | 60 | 53 (52.5) | 45 | 42 | 39 | 36 | 33 | 30 |

### 4.4 Points are fixed when the drawing starts

**R-GM-7. Promised points.** When the user confirms N and the drawing starts, the app computes `finalPoints` and stores with the drawing record: `N`, `multPct` (= `MULT_PCT[N]`), `points` and `gamificationVersion`. The award (R-GM-9) uses the stored `points`, never a fresh computation. *Why:* the points shown when choosing N are the points the user gets, even if the app is updated with new constants before the drawing is finished (same reasoning as complexity CQ-10).

**R-GM-8. N is locked; restart on a new sheet.** N cannot change once the drawing has started (GQ-2). To use another N, the user starts a new drawing (the photo can be reused).

An unfinished drawing can be **started again on a new sheet** (evaluation R-EV-67, capture R-CP-34; GQ-13). Restart keeps the `drawingId`, `N`, `multPct`, `points` and `gamificationVersion`, and clears the step passes and their pass dates on the drawing record. It changes nothing in the gamification state: streak days already counted stay, and there is no award to undo because the drawing is unfinished. A finished drawing cannot be restarted.

## 5. Awarding points

**R-GM-9. When.** Points are awarded only when a drawing is **finished**: every step of its N steps has passed **on the drawing's current sheet** (70 % mark, product §2.2; restart, R-GM-8). Passing a single step earns no points on its own. The award adds an entry `{ points, finishedOn, gamificationVersion, N }` under the `drawingId`; `points` is the stored promised value (R-GM-7) and `finishedOn` is the date of the final pass on that sheet (R-GM-26). The award holds no `basePoints` (GQ-12).

**R-GM-10. Exactly once, atomically.** The award is keyed by `drawingId`. Awarding a drawing that already has an award returns `awarded: false` and leaves the state unchanged. The award and its streak update are one new state object, written to storage in one atomic write, so a crash cannot award twice or apply half the update. The drawing records and the gamification state are stored in **one database**, and a step's result, its streak update and, for the finishing pass, its award are written in **one transaction** (capture R-CP-25, R-CP-36).

**R-GM-11. The finishing pass.** The pass of a drawing's last step goes only through `awardDrawing`, which applies the streak activity for `finishedOn` itself. It is never also sent through `recordStepPass`, so the streak is applied once. If `finishedOn` is earlier than `lastActiveDate`, the points are still awarded; only the streak follows its own rule for an earlier date (R-GM-29).

**R-GM-12. Reconciliation.** Normally the finishing pass and its award are one transaction (R-GM-10). Reconciliation remains a safety net, and it is the award path for finishing passes recovered at app start (capture R-CP-27), which are recorded without an award. On every app start, `reconcileAwards(state, finishedDrawings)` awards every finished drawing that has no award entry, with its stored `points` and `finishedOn`, in order of `finishedOn` then `drawingId`. It is idempotent per `drawingId`. During reconciliation the streak treats any date earlier than `lastActiveDate` as ignored (never as a clock fix, GQ-7), because the date is in the past by design.

**R-GM-13. Retries (P-03).** The number of failed attempts on any step does not change the points. Neither does the match percentage: a pass is a pass. Retry counts are kept on the drawing record for statistics, not read here.

**R-GM-14. Abandoned drawings.** A drawing that is started but not finished earns nothing. It never expires in this spec: if it is finished later, on any day, it earns its stored points then (GQ-11). Whether unfinished drawings are kept, and for how long, is `capture.md`. Restarting a drawing (R-GM-8) does not make it abandoned; it is finished when every step passes on the new sheet.

**R-GM-15. Deleted drawings.** Deleting a finished drawing keeps its award: total points, level and streak do not change (GQ-9). The award entry holds no photo, landmark, construction or rating data (R-GM-9). Deleting an unfinished drawing has no effect on gamification.

**R-GM-16. Redrawing the same photo.** A new drawing from a photo that was used before earns its full points again, with no cap and no reduction in v1 (GQ-3). Each drawing still needs every step to pass on a fresh photo of paper.

**R-GM-17. No other sources of points.** Points come only from finished drawings. There is no streak bonus, daily bonus or level-up bonus in v1 (GQ-10).

## 6. Levels

### 6.1 The curve

**R-GM-18. Thresholds.** Every user starts at level 1 with 0 points. Going from level L to L+1 costs `LEVEL_STEP · L` points, with `LEVEL_STEP` = 20 (GQ-4). So the total needed to reach level L is

`T(L) = LEVEL_STEP · L · (L − 1) / 2` (an integer; = 10 · L · (L − 1) with `LEVEL_STEP` = 20).

| Level | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 15 | 20 | 25 | 30 | 40 | 50 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| T(L) | 0 | 20 | 60 | 120 | 200 | 300 | 420 | 560 | 720 | 900 | 2 100 | 3 800 | 6 000 | 8 700 | 15 600 | 24 500 |
**R-GM-19. Level of a total.** `levelForPoints(P)` is the largest integer L ≥ 1 with T(L) ≤ P. The method must be exact in integers: either take a square-root estimate and correct it with
`while (L > 1 && T(L) > P) L--; while (T(L + 1) <= P) L++;`
or use a binary search on L. Every T(L) compared is a safe integer for P ≤ `P_MAX`.

**R-GM-20. Bounds.** `P` must be an integer in [0, `P_MAX`], `P_MAX` = 10¹² (R-GM-2). There is no top level (GQ-4); `P_MAX` is a guard on input, far above any real total (10 000 drawings at 60 points is 600 000).

**R-GM-21. Never decreases.** Total points only grow (no point is ever taken away, R-GM-15, R-GM-17), and `levelForPoints` is non-decreasing, so the level never goes down. Versions are bound by R-GM-34.

### 6.2 Sizing (assumptions)

Assumptions, to be checked with real use: a drawing at the default 6 steps takes roughly 20–40 minutes including photos and retries. Most photos are expected to rate Easy (complexity §6), which gives 10–17 × 1.4 = 14–24 points at 6 steps; near-frontal photos sit at the low end, so a typical drawing earns about **14–18 points**. The table uses 16; the Keen profile uses 22 (harder heads).

| Profile | Points per week | Level 5 | Level 10 | Level 20 | Level 30 |
|---|---|---|---|---|---|
| Light: 3 drawings a week | ~48 | ~4 weeks | ~19 weeks | ~79 weeks | ~3.5 years |
| Regular: 1 a day | ~112 | ~2 weeks | ~8 weeks | ~34 weeks | ~78 weeks |
| Keen: 3 a day | ~462 | < 1 week | ~2 weeks | ~8 weeks | ~19 weeks |

The first level-up: level 2 needs 20 points, which a first drawing reaches only with enough base points or few steps (for example base ≥ 14 at 6 steps; a frontal photo gives 14 at 6 steps and 10 at 10 steps, so often it takes two drawings).

### 6.3 Progress

**R-GM-22. Progress.** `levelProgress(P)` returns `{ level, levelStart: T(level), nextLevelAt: T(level + 1), pointsIntoLevel: P − T(level), pointsForNextLevel: T(level + 1) − T(level) }`. `pointsIntoLevel` is in [0, pointsForNextLevel).

## 7. Daily streak

### 7.1 What a day is

**R-GM-23. Local date.** A day is a **local calendar date** on the phone, written `YYYY-MM-DD`, in the phone's UTC offset at the moment of the event. Domain functions that decide the streak only receive date strings.

**R-GM-24. Local date from an instant.** The domain has a pure `localDateOf(epochMs, utcOffsetMinutes)`: `days = floor((epochMs + utcOffsetMinutes · 60000) / 86400000)`, then a civil-from-days conversion gives `YYYY-MM-DD`. A thin clock adapter outside the domain supplies `Date.now()` and `−new Date().getTimezoneOffset()`. Only the adapter reads the clock and the time zone.

**R-GM-25. Day arithmetic.** The gap between two dates is computed on the calendar dates themselves (days since 1970-01-01 by a civil-calendar formula), never by subtracting timestamps and dividing by 24 hours. So a 23-hour or 25-hour day (DST) is still exactly one day.

**R-GM-26. Event time.** The date of a qualifying activity is the local date when the user **submits the step photo** for checking, not when the result arrives. A photo submitted at 23:59:50 that passes at 00:00:03 counts for the earlier date. The drawing record keeps this submit date for a pending attempt (§11).

*Phone date out of range (user, 2026-12-02, LM-018 plan gate).* If the phone's local date at a step pass is outside 2000–9999 (the date range of R-GM-2), for example a clock reset to 1970, the pass is still recorded and points and awards proceed as usual (R-GM-9, R-GM-10); only the streak update is skipped, so the streak state stays unchanged. The caller detects this (`localDateOf` throws, R-GM-2) and never shows an error for it. Which date the record and award then store is open (GQ-14).

**R-GM-27. "Today" stays current.** The app recomputes "today" (through the adapter) when it returns to the foreground and at the next local midnight while a screen that shows the streak is open, so the streak view never shows yesterday's state.

### 7.2 What counts

**R-GM-28. Qualifying activity.** A day counts for the streak when the user **passes at least one step** of any drawing on that date (GQ-5). Failed attempts, opening the app or browsing do not count. Finishing a drawing always counts, because its last step passed (R-GM-11). A step passed again after a restart (R-GM-8) is a new pass on that date and counts like any other; passes made before the restart keep the days they already counted.

### 7.3 The streak rule

State: `{ current, longest, lastActiveDate }`, with `lastActiveDate` null and `current` 0 before the first activity.

**R-GM-29. Update.** `applyStreakActivity(streak, date)` returns `{ streak, change }`, with `gap = days(date) − days(lastActiveDate)`:

| Case | current | longest | lastActiveDate | change |
|---|---|---|---|---|
| lastActiveDate is null | 1 | max(longest, 1) | date | `started` |
| gap = 0 (same day) | unchanged | unchanged | unchanged | `same` |
| gap = 1 (next day) | current + 1 | max(longest, current + 1) | date | `extended` |
| gap ≥ 2 (a day was missed) | 1 | unchanged | date | `restarted` |
| gap = −1 (time zone moved back, for example flying west) | unchanged | unchanged | unchanged | `ignored` |
| gap ≤ −2 (the clock was put back, most often to fix a wrong forward clock) | unchanged | unchanged | date | `reanchored` (GQ-7) |

During reconciliation (R-GM-12) the last row is always `ignored`. The same holds for `recordStepPass` called with the option `reconciling: true`: a date earlier than `lastActiveDate` is always `ignored`. Capture uses it for step passes recovered at app start (capture R-CP-27). A missed day resets the streak to 1 at the next activity; there is no protected or rest day in v1 (GQ-6). `longest` never decreases. The one exception is the invalid-state rebuild ([ADR-0006](../adr/0006-on-device-storage.md) §7): when the stored state is invalid, the awards are rebuilt from the finished drawings still on the phone and the streak restarts at the initial `{ current: 0, longest: 0, lastActiveDate: null }`, with the notice `gamification.state.reset` (R-GM-41). `recordStepPass` and `awardDrawing` pass `change` on to the caller.

**R-GM-30. View.** `viewStreak(streak, today)` gives what the UI shows today, without changing the state:

| Case (gap = days(today) − days(lastActiveDate)) | Shown streak | `activeToday` | Line shown (R-GM-41) |
|---|---|---|---|
| lastActiveDate is null | 0 | false | `streak.none` |
| gap = 0 | current | true | `streak.doneToday` |
| gap = 1 | current (still alive; today not done yet) | false | `streak.notYet` |
| gap ≥ 2, longest > 0 | 0 | false | `streak.startNew` |
| gap < 0 (clock or time zone behind the last activity) | current | `'unknown'` | neither done nor not-yet |

`longest` is always shown as stored.

### 7.4 Time zones and DST

- **DST** never matters: dates are calendar dates (R-GM-25). The hour that repeats in autumn falls on one date; the hour skipped in spring does not skip a date.
- **Changing time zone** uses the local date at the offset the phone has at the event (R-GM-23). Travelling east can skip a local date: a user who draws in the evening and lands after the next local midnight may miss a day. Travelling west can repeat a date or move back one date; that is `same` or `ignored`, so it never breaks or inflates the streak.

### 7.5 To verify on a device

These depend on the engine and the OS, not on the domain, and are checked by hand on an Android phone or emulator before the streak item is closed:
- **V-1.** Hermes reports the new offset (`getTimezoneOffset`) after the time zone is changed in the system settings, both while the app is running and after it returns from the background.
- **V-2.** On the emulator, across a DST change (set the date and zone by hand), the adapter gives the dates of AC-GM-18.

### 7.6 No trusted time (accepted limits)

The app has no server and makes no network call (C-07, P-07), so it cannot know the true date. It trusts the phone's clock and time zone. Stated honestly:
- A user who changes the clock can extend the streak by up to one day per date they set. Only the user's own numbers change: there are no leaderboards (P-06).
- If the clock is set **forward** by mistake and a step passes, the streak restarts (gap ≥ 2) and `lastActiveDate` lands in the future. The first pass after the clock is fixed re-anchors to the real date (gap ≤ −2, GQ-7), and the streak counts again from there.
- Setting the clock **back** never lowers `current` or `longest`.

## 8. State and persistence

**R-GM-31. State.** Gamification owns one state object, stored on the phone only (C-07, ADR-0003):

```
{
  stateVersion,        // integer schema version of this object, starts at 1
  awards: {            // Map or prototype-free object, keyed by drawingId (R-GM-3)
    [drawingId]: { points, finishedOn /* YYYY-MM-DD */, gamificationVersion, N }
  },
  streak: { current, longest, lastActiveDate /* YYYY-MM-DD | null */ }
}
```

- Total points are **derived**: `totalPoints(state) = Σ awards[*].points`. They are not stored, so they cannot disagree with the awards. The level is derived from the total (R-GM-19).
- The state holds no photo, landmark, construction or rating data: only integers, dates and IDs. Whether OS backups include it, and the full data wipe, are `privacy.md` (§11).
- *Note for the storage design:* each award adds about 100–150 bytes (ID, points, date, versions). A user with thousands of drawings could approach AsyncStorage's per-value limit on Android (about 2 MB by default). Keep awards compact or use SQLite; the architect decides.

**R-GM-32. Loading.** `loadState(raw)` is pure. It takes the parsed stored value and returns a valid state or `'invalid'`. A state is valid when: `stateVersion` is known (older versions are migrated); every award key is a non-empty string and every award has `points` integer ≥ 1, a valid `finishedOn`, integer `gamificationVersion` ≥ 1 and integer `N`; Σ points ≤ `P_MAX`; the streak has integers `0 ≤ current ≤ longest`, and `lastActiveDate` is null exactly when `current` is 0 and otherwise a valid date. A missing value (first run) gives the initial state. What the app does with `'invalid'` (recovery, backup copy, message) belongs to the storage design, decided in [ADR-0006](../adr/0006-on-device-storage.md) §7.

**R-GM-33. Version.** `GAMIFICATION_VERSION` is an integer, starting at 1. It covers `MULT_PCT`, the final points formula, `LEVEL_STEP` and the level formula, and the streak rules (R-GM-28, R-GM-29). Any change to one of them bumps it. A change to translation texts only does not.

**R-GM-34. Never reduce.** Before the first public release, all constants can be tuned freely: there are no users yet. From the first public release:
- stored awards are never recomputed, and a drawing started before an update keeps its stored `points` (R-GM-7);
- every released level curve is added to a committed list `LEVEL_CURVES` (one entry per `GAMIFICATION_VERSION`), and a new curve must satisfy T_new(L) ≤ T_old(L) for every L and every older curve, so no user's level drops;
- a new streak rule must migrate the stored `current` and `longest` without lowering them.

*Consequence:* after release the level curve can only stay or become flatter, never steeper. If levels come too fast, the only lever is to lower future earnings (the multiplier for new drawings), which never touches stored points.

## 9. Determinism and API

**R-GM-35. Pure.** Every function below is pure: no randomness, no clock, no time zone lookup, no I/O, no global state. The same input gives the same output. State updates return a new object.

**R-GM-36. API** (names are a proposal for the architect):

| Function | Returns |
|---|---|
| `stepMultiplierPct(N)` | `MULT_PCT[N]` |
| `finalPoints(basePoints, N)` | integer (R-GM-6) |
| `levelThreshold(L)` | T(L) |
| `levelForPoints(P)` | level (R-GM-19) |
| `levelProgress(P)` | R-GM-22 object |
| `totalPoints(state)` | Σ award points (R-GM-31) |
| `localDateOf(epochMs, utcOffsetMinutes)` | `YYYY-MM-DD` (R-GM-24) |
| `applyStreakActivity(streak, date)` | `{ streak, change }` (R-GM-29) |
| `viewStreak(streak, today)` | `{ current, longest, activeToday: true \| false \| 'unknown' }` (R-GM-30) |
| `recordStepPass(state, date, options?)` | `{ state, change }`, for passes that do not finish a drawing; `options.reconciling` (default false) applies the reconciliation rule of R-GM-29 |
| `awardDrawing(state, { drawingId, points, N, gamificationVersion, finishedOn })` | `{ state, awarded, levelBefore, levelAfter, change }`; `change` is null when `awarded` is false (R-GM-10, R-GM-11) |
| `reconcileAwards(state, finishedDrawings)` | `{ state, awardedIds }` (R-GM-12) |
| `loadState(raw)` | state or `'invalid'` (R-GM-32) |

## 10. What the user sees and wording

**R-GM-37. Screens** (layout belongs to `product.md` and `design-system.md`):
- **Choosing N:** each option shows its final points and multiplier, for example "6 steps · ×1.4 · 21 points", plus one line explaining that fewer, bigger steps earn more. The multiplier is formatted from `multPct / 100` with the locale's number formatting (×1.75, ×1.4, ×2).
- **Finishing a drawing:** "+21 points", the breakdown (base × multiplier), the level progress, a level-up line if the level rose, and the streak with its `change` (for example "New streak started" for `restarted`).
- **Home or profile:** level, a progress bar with "35 / 80 points to level 5", total points, current streak, longest streak, and the line from R-GM-30. After an invalid-state rebuild, the home screen shows `gamification.state.reset` once ([ADR-0006](../adr/0006-on-device-storage.md) §7).

**R-GM-38. Honest wording (C-08).** Texts say points come from fixed rules: base points from the head's estimated angle, times a step multiplier. They never use "AI", "smart" or "intelligent".

**R-GM-39. No dark patterns.** For a 13+ audience (P-10) and in line with the product's tone:
- no guilt or loss messages (no "you lost your streak", no sad characters), no countdown timers, no "last chance";
- "Pass a step today to keep your streak going." is shown only when gap = 1 (R-GM-30), never with a timer;
- a reset is stated neutrally and points to `longest`, which is kept;
- no notifications in v1 (GQ-8);
- nothing can be bought, and nothing replaces practice (no paid streak repair).

**R-GM-40. Mechanics, not branding (C-10).** Streaks, levels and points are generic mechanics. No names, icons, mascots or texts copied from other apps (for example no flame mascot, and no feature name taken from another product for a protected day).

**R-GM-41. Texts.** Every text is a translation key (P-09), at most 100 characters in English. Keys with a count (`{points}`, `{days}`) have plural forms (one / other). Exemption: `gamification.points.option` has no `one` form, because points per drawing are at least `BASE_MIN` × `MULT_PCT[10]` / 100 = 10, so a count of 1 never occurs (user, 2026-12-02). Draft texts:

| Key | Draft (English) |
|---|---|
| `gamification.points.earned` | +{points} points (one: +{points} point) |
| `gamification.points.breakdown` | {base} base points × {multiplier} for {steps} steps |
| `gamification.points.option` | {steps} steps · ×{multiplier} · {points} points |
| `gamification.multiplier.explain` | Fewer steps means bigger steps, so each drawing earns more. |
| `gamification.points.rules` | Fixed rules: the head's estimated angle sets the base, the step count sets the multiplier. |
| `gamification.level.label` | Level {level} |
| `gamification.level.progress` | {into} / {needed} points to level {next} |
| `gamification.level.up` | You reached level {level}. |
| `gamification.streak.current` | {days}-day streak (one: 1-day streak) |
| `gamification.streak.none` | No streak yet. Pass a step to start one. |
| `gamification.streak.startNew` | Pass a step to start a new streak. |
| `gamification.streak.longest` | Longest streak: {days} days (one: 1 day) |
| `gamification.streak.doneToday` | You drew today. |
| `gamification.streak.notYet` | Pass a step today to keep your streak going. |
| `gamification.streak.restart` | New streak started. Your longest is {days} days (one: 1 day). |
| `gamification.state.reset` | Your points were rebuilt from your saved drawings. Your streak starts again. |

`gamification.state.reset` is added to the translation files with the item that shows the notice (LM-033 or LM-048); AC-GM-25 checks it from then on.

## 11. Requirements on other specs

**Fields `capture.md` must store on each drawing record:**

| Field | Used by |
|---|---|
| `drawingId`, unique for the install, never reused (R-GM-3) | awards, reconciliation |
| rating `{ version, score, tier, basePoints, reasons }` | R-CX-1; `basePoints` feeds `finalPoints` |
| `N`, `multPct`, `points`, `gamificationVersion`, set when the drawing starts | R-GM-7, R-GM-8 |
| per step, on the current sheet: passed flag and pass date (local submit date of the passing attempt) | R-GM-26, R-GM-28 |
| `sheet` and the restart list (capture R-CP-29) | R-GM-8 |
| for a pending attempt: its local submit date | R-GM-26 |
| retry counts per step, over all sheets | P-03 statistics |
| finished flag and `finishedOn` (the R-GM-26 date of the final pass, not the date the award was written) | R-GM-9, R-GM-12 |

**Also for `capture.md`:** make the drawing IDs (R-GM-3); give `reconcileAwards` the list of finished drawings at app start (R-GM-12); keep N fixed after start (R-GM-8); decide whether unfinished drawings are kept (GQ-11).

**For `privacy.md`:** awards stay after a drawing is deleted and hold no face-derived data (no `basePoints`, GQ-12); whether OS backups (Android Auto Backup) include the gamification state and the drawing records; a full data wipe resets the gamification state to its initial value.

## 12. Acceptance criteria

Domain tests call the functions directly with integers, instants and date strings. No faces are involved.

| ID | Given | When | Then |
|---|---|---|---|
| AC-GM-1 | N = 3…10 | `stepMultiplierPct` | 200, 175, 150, 140, 130, 120, 110, 100 |
| AC-GM-2 | The worked point examples below | `finalPoints` | Exactly the listed values |
| AC-GM-3 | Every basePoints in 10–30 and N in 3–10 | `finalPoints` | finalPoints(b, N) > finalPoints(b, N + 1) for N < 10; finalPoints(b + 1, N) > finalPoints(b, N) for b < 30; every value is an integer in 10–60 |
| AC-GM-4 | basePoints 10, 17, 23, 30, every N | `finalPoints` | The rows of the §4.3 table |
| AC-GM-5 | Invalid inputs: `finalPoints` with base 9, 31, 15.5, NaN or N 2, 11, 6.5; `levelForPoints`/`levelProgress` with P −1, 1.5, NaN, `P_MAX` + 1; `levelThreshold` with L 0, −1, 1.5; `localDateOf` with offset 841 or 30.5; `awardDrawing` with drawingId "", points 0 or 2.5; any date "2026-02-30", "2027-02-29", "2026-2-3", "1999-12-31" or "10000-01-01" | the function | Throws in each case. "2028-02-29" is accepted |
| AC-GM-6 | The imported constants `BASE_MIN`, `MULT_PCT` | read | `BASE_MIN · min(MULT_PCT[N] − MULT_PCT[N+1]) ≥ 100` and every `MULT_PCT[N]` ≥ 100 |
| AC-GM-7 | P = 0, 19, 20, 59, 60, 150, 899, 900 (`LEVEL_STEP` 20) | `levelProgress` | Levels 1, 1, 2, 2, 3, 4, 9, 10; for 150: into 30 of 80, next at 200; for 899: into 179 of 180; for 900: into 0 of 200 |
| AC-GM-8 | Every L from 2 to `levelForPoints(P_MAX)`; random P in [0, `P_MAX`]; P = `P_MAX` | `levelForPoints` | levelForPoints(T(L)) = L and levelForPoints(T(L) − 1) = L − 1; non-decreasing over sorted random P; T(result) ≤ P < T(result + 1) |
| AC-GM-9 | State whose awards sum to 110 (level 3, 50 / 60) | `awardDrawing` with drawingId "d1", points 21 | Total 131, levelBefore 3, levelAfter 4, progress 11 / 80, awarded true |
| AC-GM-10 | The state after AC-GM-9 | `awardDrawing` again with "d1" | awarded false, change null; state deep-equal to before |
| AC-GM-11 | A drawing with 7 failed attempts across its steps, stored points 28 | finished | Award is 28 points |
| AC-GM-12 | A finished drawing with an award | the drawing is deleted | Total, level and streak unchanged; the award entry stays and has exactly the fields points, finishedOn, gamificationVersion, N |
| AC-GM-13 | A fixture drawing record with base 15, N 6 and stored points 25 (current `finalPoints` gives 21) | the drawing is finished | Award is 25 |
| AC-GM-14 | Two finished drawing records "a" (finishedOn 2026-12-01, points 21) and "b" (2026-12-02, points 14); the state has an award only for "a" | `reconcileAwards` twice | First call: awardedIds ["b"], total + 14, streak updated for 2026-12-02. Second call: awardedIds [], state unchanged |
| AC-GM-15 | Streak (2, 2, 2026-12-03); then streak (2, 2, 2026-12-01) | `awardDrawing` with finishedOn 2026-12-02 | First: points awarded, change `ignored`, streak unchanged. Second: points awarded, change `extended`, streak (3, 3, 2026-12-02), applied once |
| AC-GM-16 | The streak sequences below | `applyStreakActivity` / `viewStreak` | Exactly the listed states, changes and views |
| AC-GM-17 | The `localDateOf` cases below | `localDateOf` | Exactly the listed date |
| AC-GM-18 | The adapter cases below, in Node with the `TZ` environment variable set to each named zone | adapter "today" for a fixed instant | Exactly the listed date |
| AC-GM-19 | App-service test with a fake clock: a step photo submitted at local 2026-12-01 23:59:50, its pass result returned at 2026-12-02 00:00:03 | the pass is recorded | The activity date passed to the domain is 2026-12-01 |
| AC-GM-20 | App test with a fake clock: home screen open at 23:59 on 2026-12-01 with the streak done that day; and the app sent to the background on 2026-12-01 and resumed on 2026-12-02 | the clock passes 00:00 / the app resumes | In both cases the screen shows the not-yet line for 2026-12-02 without a restart (R-GM-27) |
| AC-GM-21 | Property test: random sequences of dates (forward, repeated, backward) | `applyStreakActivity` | longest never decreases; longest ≥ current ≥ 1 after the first activity; change matches the gap as in R-GM-29; output is JSON-serialisable |
| AC-GM-22 | A snapshot stored with `GAMIFICATION_VERSION`: the full `finalPoints` table (basePoints 10–30 × N 3–10, 21 × 8 values), T(1)…T(50), and the results of the AC-GM-16 sequences | the test runs | Fails if any output differs while `GAMIFICATION_VERSION` is unchanged |
| AC-GM-23 | The committed `LEVEL_CURVES` list (from the first public release, R-GM-34) | the test runs | For every older curve and every L from 1 to 200 and up to the older curve's level at `P_MAX`: T_current(L) ≤ T_old(L) |
| AC-GM-24 | Raw values: undefined; a valid v1 state; a state with an award of points 0; with longest < current; with lastActiveDate "2026-13-01"; with an unknown `stateVersion`; a string | `loadState` | Initial state; the same state; `'invalid'` for the rest |
| AC-GM-25 | The English translation file | scanned | Every key in R-GM-41 exists with its plural forms where it has a count (except `gamification.points.option`, exempt per R-GM-41), is ≤ 100 characters, and no `gamification.*` text matches `/\b(ai\|smart\|intelligen\w*)\b/i` or `/\b(lose\|lost\|broke\|broken\|hurry\|last chance)\b/i` |
| AC-GM-26 | The domain module source | static check (review or lint rule) | Gamification functions use no `Date`, `Intl`, `Math.random` or I/O and import nothing outside `src/domain/` |
| AC-GM-27 | Awards with drawingIds `"__proto__"`, `"constructor"` and `"toString"` | `awardDrawing`, then `totalPoints` and `loadState` round trip | Each is a normal award; the total counts all three; no prototype is changed |
| AC-GM-28 | On a phone: a photo rated with base 15 | the N picker is shown | Each N shows its points: 3 → 30, 4 → 26, 5 → 23, 6 → 21, 7 → 20, 8 → 18, 9 → 17, 10 → 15, with multipliers ×2 … ×1 as in R-GM-4 |
| AC-GM-29 | On a phone: total 110, a drawing worth 21 is finished | the finish screen | "+21 points", the breakdown, "Level 4" with the level-up line, "11 / 80 points to level 5" |
| AC-GM-30 | On a phone (clock set by hand): streak states of R-GM-30 with gap 0, 1, ≥ 2 (longest > 0) and < 0 | home screen | The done line, the not-yet line, the start-new line, and neither line, in that order; never a timer |
| AC-GM-31 | The app config, `package.json` and the generated Android manifest | static check | No `expo-notifications` dependency and no `POST_NOTIFICATIONS` permission |
| AC-GM-32 | A drawing with N = 6 and stored points 21; steps 1–3 passed on 2026-12-01 and 2026-12-02 (streak (2, 2, 2026-12-02)); restarted on 2026-12-02 | steps 1–6 pass on the new sheet, all submitted on 2026-12-03 | No award exists before the last pass; the award is 21 with `finishedOn` 2026-12-03 and N 6; the streak is (3, 3, 2026-12-03); `reconcileAwards` afterwards awards nothing |
| AC-GM-33 | Streak (3, 5, 2026-12-05) | `recordStepPass` with date 2026-12-01 and `{ reconciling: true }`; and without the option | With the option: change `ignored`, state unchanged. Without: change `reanchored`, `lastActiveDate` 2026-12-01 (as G1 of AC-GM-16) |
| AC-GM-34 | App-service test with a fake clock at local 1970-01-01 (and again at 10000-01-01); streak (2, 2, 2026-12-01); a drawing with N = 3, stored points 30, step 1 passed | step 2 is submitted and passes (non-finishing), then step 3 is submitted and passes (finishing) | Both passes are recorded; the drawing is finished and awarded 30 points; the streak stays (2, 2, 2026-12-01); no error is shown (R-GM-26 note) |
| AC-GM-35 | App test: a stored gamification state that `loadState` rejects; finished drawings "a" (points 21) and "b" (points 14) on the phone | app start, then a second start | Total 35; streak (0, 0, null); the home screen shows `gamification.state.reset` at the first start and not at the second (R-GM-29 note, [ADR-0006](../adr/0006-on-device-storage.md) §7) |

### Worked point examples (AC-GM-2)

`floor((b · pct + 50) / 100)`:

| basePoints | N | pct | Exact | Final |
|---|---|---|---|---|
| 10 | 10 | 100 | 10 | 10 |
| 10 | 4 | 175 | 17.5 | 18 |
| 15 | 9 | 110 | 16.5 | 17 |
| 15 | 6 | 140 | 21 | 21 |
| 11 | 4 | 175 | 19.25 | 19 |
| 13 | 4 | 175 | 22.75 | 23 |
| 21 | 6 | 140 | 29.4 | 29 |
| 23 | 6 | 140 | 32.2 | 32 |
| 25 | 4 | 175 | 43.75 | 44 |
| 30 | 3 | 200 | 60 | 60 |

The base-15 row of AC-GM-28: 30, 26.25 → 26, 22.5 → 23, 21, 19.5 → 20, 18, 16.5 → 17, 15.

### Streak sequences (AC-GM-16)

Each row applies to the state of the row before, within one sequence. State is (current, longest, lastActiveDate). Rows F3 and G1 show the clock-fix rule (GQ-7).

| # | Start state | Activity date | New state | change | `viewStreak` on | Shown, activeToday |
|---|---|---|---|---|---|---|
| A1 | (0, 0, null) | 2026-12-01 | (1, 1, 2026-12-01) | started | 2026-12-01 | 1, true |
| A2 | | 2026-12-01 (again) | (1, 1, 2026-12-01) | same | 2026-12-02 | 1, false |
| A3 | | 2026-12-02 | (2, 2, 2026-12-02) | extended | 2026-12-04 | 0, false |
| A4 | | 2026-12-04 | (1, 2, 2026-12-04) | restarted | 2026-12-04 | 1, true |
| B1 | (4, 9, 2026-12-31) | 2027-01-01 | (5, 9, 2027-01-01) | extended | | |
| B2 | (1, 1, 2028-02-28) | 2028-02-29 (leap day) | (2, 2, 2028-02-29) | extended | | |
| B3 | (1, 1, 2027-02-28) | 2027-03-01 | (2, 2, 2027-03-01) | extended | | |
| C1 DST spring (Berlin) | (3, 3, 2026-03-28) | 2026-03-29 (01:30 CET) | (4, 4, 2026-03-29) | extended | | |
| C2 | | 2026-03-30 (00:30 CEST; 22 h elapsed, the wall clock reads 23 h) | (5, 5, 2026-03-30) | extended | | |
| C3 DST autumn (New York) | (2, 2, 2026-10-31) | 2026-11-01 (01:30 EDT), then 2026-11-01 (01:30 EST), then 2026-11-01 (23:30 EST) | (3, 3, 2026-11-01) after all three | extended, same, same | | |
| D1 West (Tokyo → Los Angeles) | (5, 5, 2026-12-01) | 2026-12-02 (Tokyo 01:00) | (6, 6, 2026-12-02) | extended | | |
| D2 | | 2026-12-01 (Los Angeles 17:00, 9 h later) | (6, 6, 2026-12-02) | ignored | 2026-12-01 | 6, 'unknown' |
| D3 | | 2026-12-02 (Los Angeles) | (6, 6, 2026-12-02) | same | | |
| D4 | | 2026-12-03 (Los Angeles) | (7, 7, 2026-12-03) | extended | | |
| E1 East (Los Angeles → Tokyo) | (5, 5, 2026-11-30) | 2026-12-01 (Los Angeles 20:00) | (6, 6, 2026-12-01) | extended | | |
| E2 | | 2026-12-03 (Tokyo 02:00, 13 h later) | (1, 6, 2026-12-03) (accepted limit, §7.4) | restarted | | |
| F1 Clock forward by mistake | (10, 10, 2026-12-01) | 2026-12-10 | (1, 10, 2026-12-10) | restarted | | |
| F2 Clock fixed, before any pass | | (no activity) | | | 2026-12-02 | 1, 'unknown' |
| F3 | | 2026-12-02 | (1, 10, 2026-12-02) | reanchored | 2026-12-02 | 1, true |
| F4 | | 2026-12-03 | (2, 10, 2026-12-03) | extended | | |
| G1 Clock set back | (3, 5, 2026-12-05) | 2026-12-01 | (3, 5, 2026-12-01) | reanchored | | |

### `localDateOf` cases (AC-GM-17) and adapter cases (AC-GM-18)

The domain test uses the instant (converted to ms in the test) and the offset; the adapter test uses the instant and the named zone.

| Instant (UTC) | Offset (min) | Named zone (adapter test) | Local time | Date |
|---|---|---|---|---|
| 2026-03-29T00:30Z | +60 | Europe/Berlin | 01:30 CET | 2026-03-29 |
| 2026-03-29T22:30Z | +120 | Europe/Berlin | 00:30 CEST | 2026-03-30 |
| 2026-03-08T06:59Z | −300 | America/New_York | 01:59 EST | 2026-03-08 |
| 2026-03-08T07:00Z | −240 | America/New_York | 03:00 EDT | 2026-03-08 |
| 2026-11-01T05:30Z | −240 | America/New_York | 01:30 EDT | 2026-11-01 |
| 2026-11-01T06:30Z | −300 | America/New_York | 01:30 EST | 2026-11-01 |
| 2026-11-02T04:30Z | −300 | America/New_York | 23:30 EST | 2026-11-01 |
| 2026-12-01T16:00Z | +540 | Asia/Tokyo | 01:00 JST | 2026-12-02 |
| 2026-12-02T01:00Z | −480 | America/Los_Angeles | 17:00 PST | 2026-12-01 |
| 2026-12-01T23:30Z | 0 | Europe/Lisbon | 23:30 WET | 2026-12-01 |
| 2026-12-01T23:30Z | +60 | Europe/Berlin | 00:30 CET | 2026-12-02 |
| 2026-12-01T18:14Z | +345 | Asia/Kathmandu | 23:59 | 2026-12-01 |
| 2026-12-01T18:15Z | +345 | Asia/Kathmandu | 00:00 | 2026-12-02 |

DST rules used: the EU switches on the last Sunday of March and October at 01:00 UTC; the US on the second Sunday of March and the first Sunday of November at 02:00 local time. In 2026 these are 03-29, 10-25, 03-08 and 11-01. These dates were worked out by hand from the published rules; the adapter tests confirm them in Node.

## 13. Decisions (user, 2026-12-01)

| ID | Question | Decision | Rationale |
|---|---|---|---|
| GQ-1 | Multiplier values | **Table ×1 at 10 steps to ×2 at 3 steps** (R-GM-4) | Asking for more help is never punished; the bigger jump at 3–4 matches the four-stage steps. Can be tuned after the calibration drawings (P-12). |
| GQ-2 | Can N change after starting? | **No, N is locked** (R-GM-8) | Passed steps belong to one step plan and the points are promised at start; the photo can be reused for a new drawing. |
| GQ-3 | Redrawing the same photo | **Full points every time, no cap** (R-GM-16) | Each repeat is real practice that must pass every step; no leaderboards, so nobody is harmed. |
| GQ-4 | Level curve | **`LEVEL_STEP` = 20, no top level** (R-GM-18) | After release the curve can only get flatter (R-GM-34), so 20 leaves room to move to 10 later. The faster alternative, 10 (T(L) = 5·L·(L−1), first drawing always reaches level 2), was considered and not chosen. |
| GQ-5 | What keeps the streak | **Passing at least one step** (R-GM-28) | One passed step is real drawing practice; a whole drawing every day is a lot. |
| GQ-6 | Missed day | **Strict reset to 1; longest streak kept** (R-GM-29) | Protected or rest days would add a mechanic beyond P-06. |
| GQ-7 | Activity dated earlier than the last active date | **Ignore at gap = −1; re-anchor at gap ≤ −2** (R-GM-29) | A fixed forward clock no longer freezes real practice; westward travel is untouched, and clock gaming is already accepted (§7.6). |
| GQ-8 | Notifications | **None in v1** (R-GM-39) | No permission prompt and no pressure; the in-app not-yet line is enough. |
| GQ-9 | Points of a deleted drawing | **Kept** (R-GM-15) | Points reward practice that happened; levels never drop (R-GM-21). |
| GQ-10 | Bonus points | **None** (R-GM-17) | P-05 defines points as base × multiplier only; bonuses add streak pressure. |
| GQ-11 | Unfinished drawings expire for points? | **Never** (R-GM-14) | Whether unfinished drawings are kept at all is `capture.md`. |
| GQ-12 | Keep `basePoints` in awards | **No** (R-GM-9) | It is face-derived (from the head's pose) and not needed once the points are fixed. |
| GQ-13 | Restart on a new sheet (adopted from evaluation EQ-8, with capture.md) | **Keep `drawingId`, N and promised points; clear step passes; streak days stay** (R-GM-8). Result, streak and award in one transaction (R-GM-10) | A way out of sheets that can no longer be checked, without losing the promised points. |

### Open questions

| ID | Question | Why it is open | Needed by |
|---|---|---|---|
| GQ-14 | When the phone's date is outside 2000–9999 at a pass (R-GM-26 note), which date do `submittedOn`, the step's `passedOn`, `finishedOn` and the award's `finishedOn` store, and how does the finishing pass award points without the streak update (R-GM-11 applies the streak inside `awardDrawing`)? | Capture R-CP-42 and R-GM-2 require a valid date in 2000–9999 for each of them. The user decided the behaviour, not the stored value. | LM-032 |
| GQ-15 | What does the streak view (R-GM-30, `viewStreak(streak, today)`) show when "today" is outside 2000–9999? | Not covered by the 2026-12-02 decision; the caller must catch the error either way (LM-018 plan). | LM-048 |

## Sources

No external text is used. The multiplier, the level curve, the sizing and the streak rules are this spec's own reasoning, built on the approved construction and complexity specs. Points, levels and daily streaks are common game mechanics (C-10); nothing is taken from any app's names, texts or visuals. The DST dates follow the published EU and US daylight-saving rules. The AsyncStorage size note reflects the library's documented default limit on Android and is to be confirmed by the architect for the chosen version.
