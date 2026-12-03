# Review: LM-018

`reviewer` and `security-reviewer` reviewed the first implementation. The security review raised two blocking privacy findings, both in the evidence file and not in the code. They were fixed in fix round 1, together with the non-blocking code findings.

## Findings

| ID | Severity | Category | Location | Scenario | Lead verification | Outcome |
|---|---|---|---|---|---|---|
| S-1 | blocking | privacy | `verify.md` (probe section) | A local absolute scratchpad path would have shown the local username, home layout and session id in the public repo | Confirmed by grep | fixed: sentence removed; grep for `/tmp` and `/home` is clean |
| S-2 | blocking | privacy | `verify.md` (V-1 result) | The device run recorded the phone's own starting time zone and the exact time, which reveals the user's likely location and activity | Confirmed by grep | fixed: start recorded as "the phone's own zone"; only the test zones (Berlin, New York) kept, with times rounded |
| S-3 / R7 | non-blocking | content | `verify.md` | Run date was given without a time basis | — | fixed: "2026-12-03 (UTC)" |
| R1 | non-blocking | correctness | `src/platform/clock.ts` | `getTimezoneOffset` can return fractional minutes for historic zones (for example 44.5), so `tryLocalToday` would throw instead of returning a value or null | Reasoned from ECMAScript and tz history | fixed: offset rounded to whole minutes, −0 normalised; test with 44.5 |
| R2 | non-blocking | correctness | `test/platform/clock-tz.test.ts`, `tz-probe.mjs` | The −0 check could never fail, because JSON turns −0 into 0 | — | fixed: the probe checks `Object.is(x, -0)` itself and returns a flag |
| R3 | non-blocking | convention | `streak.test.ts` | `STREAK_SNAPSHOTS[1]` was protected by a comment only; `line` was not pinned | — | fixed: snapshots moved to their own file; a SHA-256 digest test bites on any edit to entry 1 (tester mutation confirmed); `line` asserted |
| R4 | non-blocking | convention | `date.ts`, `today.ts` | `tryLocalDateOf` used try/catch, and its comments set a product rule the spec has not decided | — | fixed: explicit day-number range check; comments state only "returns null outside 2000–9999". The product rule for an out-of-range phone date is left to the spec, for LM-032 and LM-048 |
| R5 | non-blocking | performance | `date.test.ts` | `expect` in a 100 000-case loop | — | fixed: plain comparison; file runs in about 6 s |
| R6 | non-blocking | dod | `verify.md` V-1 | Foreground and background cases were not separated | — | fixed: (b) background then resume passed on the Pixel 4a. (a) foreground was not run, because the phone cannot keep the app on screen while the zone changes in Settings; the plan allows (b) only in that case |

Checked and fine:
- **Date code:** a faithful Hinnant date port, valid over 2000–9999. `localDateOf` handles every offset and −0 correctly.
- **Streak rules:** every R-GM-29 transition and R-GM-30 view row is implemented as specified.
- **Clock:** it reads the time zone live on every call. The device checks V-1 and V-2 passed.
- **Child-process time-zone tests:** they use `execFileSync` with fixed arguments and a minimal environment.
- **Purity and data:** the domain is pure, with no network, logging or new dependencies, and no leftover probe.

## Summary
Blocking found: 2
Blocking fixed: 2
Blocking waived: 0
Blocking open: 0
Non-blocking: 7
