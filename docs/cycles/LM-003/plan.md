# Plan: LM-003 Translations setup and the approved English texts

- Issue: #22 · Branch: `feat/22-translations` · Size: M
- Written 2026-12-02 by the architect, against the worktree at `main` 3d28b43 (the LM-001 scaffold: `app/` with the placeholder route, `src/domain/math`, `src/ui/screens`, Jest projects `node` and `app`, no translation code or package yet).

## Gate before implementation (user decision needed)

**`capture.howItWorks` breaks its own limit.** The approved R-CP-59 draft ("Two on-device machine-learning models help: … use fixed rules.") is **175 characters**; R-CP-60 and AC-CP-39 cap every capture text at 120. Even split at the full stop, the first sentence is 128. LM-003 may not change wording, so AC-CP-39 cannot pass as written. Options (one spec amendment by the analyst, approved by the user, merged before this PR):

- **A (recommended):** keep the approved wording; capture R-CP-60 and AC-CP-39 give `capture.howItWorks` a limit of **180** (a paragraph on S-02 page 2 and S-20, not a control label). Smallest change, no new wording.
- **B:** new wording under 120 (or two keys each under 120), approved by the user. Also touches product R-PR-63 and AC-PR-2/AC-PR-60, which name the single key.

Everything else can be built first; the key is added with whatever text the amendment fixes, and the text check takes the limit from the amended spec.

**Second, smaller point (user or lead):** `gamification.points.option` ("{steps} steps · ×{multiplier} · {points} points") holds the count `{points}`, which R-GM-41 says needs plural forms, but the spec gives no `one` form. It can never be 1 (`points` ≥ `BASE_MIN` 10 × ×1, R-GM-4/R-GM-6). The plan **exempts** this key in the plural check, with that reason written in the test. Otherwise the analyst adds a one-line note to R-GM-41 saying the key needs no plural forms. A reviewer reading AC-GM-25 literally could flag this, so the user should confirm the exemption.

## Scope

Restated from [LM-003](../../backlog/LM-003-translations.md):

- i18next with `expo-localization`, English only; plural forms (`_one` / `_other`, plus `_zero` where a spec gives a "none" form); locale list formatting for `{lines}` (R-PR-4); a locale number-formatting helper for multipliers and sizes.
- The English texts: **every key a spec defines, in the spec's exact wording**, under its namespace (`product`, `capture`, `construction`, `complexity`, `gamification`, `evaluation`, `privacy`). That includes the stage titles, the line names and the three product keys from the text-draft PR (#14, merged).
- One text-check suite: the limits for each namespace, plural forms where a count appears, and the banned-word patterns of R-PR-67, R-CP-60, AC-GM-25, AC-EV-43, R-PV-37 / AC-PV-11 and AC-17, with a failing fixture for each rule.

**Not done here:**
- using keys in screens, or wiring i18n into `app/_layout.tsx` (first UI item, LM-042). `app/` and `PlaceholderScreen` are **not touched**.
- `eslint.config.js` and every lint rule (LM-002, including AC-PR-55).
- the iOS `NSCameraUsageDescription` (native config, the camera item / LM-062).
- store-listing texts (LM-067).
- refreshing the region when Android's locale changes at runtime (only number and list formatting depend on it; v1 is English only).
- **R-ST-6's "upper-case the first letter when a template starts with `{line}`"**. No backlog item owns it. It belongs to the translation layer but is not in LM-003's spec list. **Lead:** assign it to LM-053 (the result screen, which first shows findings), or widen LM-003 (about one post-processor and two tests). The formatter below is designed so it can be added in one place.
- no domain code. `src/domain/` stays free of i18n: later items return keys as plain strings.

## Versions (checked 2026-12-02 with `npm view` and `expo@58.1.1/bundledNativeModules.json`, not recalled)

| Package | Version | Licence | New Arch / dev build | Notes |
|---|---|---|---|---|
| `i18next` | `^27.2.10` | MIT | pure JS | CJS + ESM builds; peer `typescript ^5 \|\| ^6 \|\| ^7` (we have 6.0) |
| `react-i18next` | `^18.0.3` | MIT | pure JS | peers `react >= 18`, `i18next >= 27.0.1` |
| `expo-localization` | `~58.0.5` (bundledNativeModules `~58.0.5`, `latest`) | MIT | Expo module, New Architecture; **native: the next dev build includes it** | install with `npx expo install expo-localization`; ships an optional config plugin (see Native changes) |
| `@formatjs/intl-listformat` | `^9.1.2` | MIT | pure JS, no native code | **ESM only** (`"type": "module"`); dep `@formatjs/intl-localematcher` 0.10.3 (MIT). Needs `Intl.Locale` and `Intl.getCanonicalLocales`, which Hermes has |

Install `i18next`, `react-i18next` and `@formatjs/intl-listformat` with `npx expo install` too (Expo falls back to npm for packages it doesn't know). Then `npx expo install --check` must be clean and `npm ls` must show no peer conflicts. A version that moved within its range is fine; a move outside it comes back to the architect.

**ADR-0002's text proposal is confirmed:** i18next + react-i18next + expo-localization, with one addition: the ListFormat polyfill, loaded only when needed (below).

### Hermes and `Intl` (checked)

- Hermes's own Intl doc (`facebook/hermes` `doc/IntlAPIs.md`) lists only `Collator`, `NumberFormat`, `DateTimeFormat` and `getCanonicalLocales`, plus `toLocaleUpperCase`. **`ListFormat` and `PluralRules` are not mentioned.** FormatJS's React Native/Hermes guide lists `ListFormat` as **not supported** and `PluralRules`/`Locale` as supported (only older Hermes needs a polyfill). RN 0.88 ships Hermes V1 (`hermes-v260318099.0.5`). No source confirms `ListFormat` for it.
- **ListFormat:** use it when `Intl.ListFormat` exists, otherwise load `@formatjs/intl-listformat` (`polyfill-force.js` + `locale-data/en.js`) once, at i18n setup, when `shouldPolyfill('en')` says so. **Rejected:** a hand-written "a, b and c" fallback. The word "and" would be new wording, and joining fragments is what R-PR-4 forbids.
- **PluralRules: no polyfill.** i18next's plural docs say that without `Intl.PluralRules` only `_one` and `_other` resolve, which is all English needs. A test proves this with `Intl.PluralRules` removed, and that `_zero` still works. If `_zero` turns out to need PluralRules, the implementer adds `@formatjs/intl-pluralrules` (`7.1.2`, MIT, pure JS) the same conditional way and records it in `verify.md`. No new approval is needed.
- **NumberFormat** with `style: 'unit'`: Hermes says unit style fails only below Android 7 (minSdk is 29). Android 11 has "rough edges" with unit style. It is used only for `{size}`; the first screen that shows a size checks it on the phone.

## Approach

### Layout (decided)

```
src/i18n/
  locales/en/product.json        flat keys, full prefix: { "product.welcome.title": "…" }
  locales/en/capture.json        capture.* only (construction.reject.* lives in construction.json)
  locales/en/construction.json   construction.stage.*, construction.line.*, construction.reject.*
  locales/en/complexity.json
  locales/en/gamification.json
  locales/en/evaluation.json
  locales/en/privacy.json
  resources.ts      merges the seven files into one `en` object (one i18next namespace, "translation")
  keys.ts           `translationKeys`: the set of base keys (plural suffixes removed), so later items can test that their domain keys exist
  format.ts         formatNumber, formatMultiplier, formatLength, formatList (locale injected; pure apart from Intl)
  intl.ts           ensureListFormat(): the conditional polyfill
  formatter.ts      the i18next formatter module (numbers and lists, below)
  createI18n.ts     createI18n({ formatLocale }): a new, initialised i18next instance (with initReactI18next)
  formatLocale.ts   formatLocaleFor(regionCode): "en-<REGION>" if Intl supports it, else "en"
  i18next.d.ts      CustomTypeOptions: typed keys
src/platform/locale.ts   the expo-localization adapter: getDeviceRegion(): string | null
```

- **One file per spec namespace, flat keys** (`keySeparator: false`, `nsSeparator: false`). Keys are written exactly as the specs write them, so you can grep from spec to file. Line IDs contain dots (`construction.line.side.oval.l`), which flat keys handle without nesting. **Rejected:** nested JSON (dots in line IDs, leaf/prefix clashes) and i18next namespaces (keys would become `product:welcome.title`, not the spec form).
- `construction.reject.*` goes in `construction.json` because the key's namespace decides the file. Its rules are capture §6's (≤ 120, the R-CP-60 pattern), because §6 defines those texts.
- **Evaluation reject keys:** `evaluation.reject.<REASON_CODE>` (for example `evaluation.reject.LOW_CONTRAST`). This mirrors `construction.reject.<CODE>`. R-EV-45 gives only `evaluation.reject.*`, so this is a key name and not wording.
- **Placeholders keep the spec form `{name}`:** `interpolation: { prefix: '{', suffix: '}', escapeValue: false }`. The file text is then the spec text character for character, which the parity test relies on. No i18next nesting (`$t(`) or inline format syntax is used.

### Collecting the texts

The implementer copies each draft from its spec table, unchanged (same apostrophes, `…`, `×`, `·`, quotes). Shorthand rows are expanded mechanically:

- `product.common.next` / `.done` / … → one key per item, in the same order as the texts split on " / ".
- `evaluation.find.higher` / `.lower` / `.left` / `.right` | "{line} looks too high / too low / too far left / too far right" → `{line} looks too high`, `{line} looks too low`, `{line} looks too far left`, `{line} looks too far right` (the same for `.bigger` / `.smaller`).
- Line-name pairs `side.oval.l` / `side.oval.r` → the names in the same order.
- `evaluation.reject.*` → the ten R-EV-37 messages, by reason code.
- `capture.howItWorks` → the R-CP-59 draft (or the amended text, see Gate).

Sources:

| Namespace | Source | Keys | JSON entries |
|---|---|---|---|
| `product` | R-PR-68 (with the three keys added 2026-12-02) | 109 | 115 |
| `capture` | §6.1 (2), §6.2 (17), R-CP-58 (3; the iOS row is not a key), R-CP-59 (1) | 23 | 23 |
| `construction` | R-ST-4 (10 titles + 10 instructions), R-ST-6 (22 line names), capture §6.1 (9 `reject`) | 51 | 51 |
| `complexity` | R-CX-10 (3 tiers), R-CX-17 (5 reasons) | 8 | 8 |
| `gamification` | R-GM-41 | 15 | 19 |
| `evaluation` | R-EV-45 (18), R-EV-37 (10 `reject`) | 28 | 28 |
| `privacy` | R-PV-42 | 45 | 47 |
| **Total** | | **279** | **291** |

**Plural keys** (the form written in the spec; nothing invented):

- `product.home.allDrawings`: `_zero` "All drawings"; `_one` and `_other` both "All drawings ({count} unfinished)". The spec gives one non-zero form, so `_one` repeats it.
- `product.progress.total`, `product.progress.finishedCount`, `product.drawing.finished`, `product.rating.base`: `_one` and `_other` from the "(one: …)" note.
- `gamification.points.earned`, `.streak.current`, `.streak.longest`, `.streak.restart`: `_one` and `_other`.
- `privacy.deleteAll.count`, `.progress`: from the `one: … · other: …` cells.

**Call convention (documented in `createI18n.ts`):** plural selection always uses the `count` option. A template whose placeholder has another name gets that value too, for example `t('product.progress.total', { count: n, points: n })`. Identifiers that are not quantities (`{version}`, `{build}`) are passed as strings, so they are not grouped like "1,234".

### i18next setup

`createI18n({ formatLocale })` uses `i18next.createInstance()`, then `.use(formatter)` and `.use(initReactI18next)`. It calls `init` synchronously with:

- `lng: 'en'`, `fallbackLng: 'en'`, `supportedLngs: ['en']`, `resources: { en: { translation: en } }`;
- `keySeparator: false`, `nsSeparator: false`, `initAsync: false` (resources are bundled);
- `interpolation: { prefix: '{', suffix: '}', escapeValue: false, alwaysFormat: true }`;
- `react: { useSuspense: false }`; `returnNull: false`;
- turn off any console support notice, if the version has the option, so tests stay quiet.

Before init it calls `ensureListFormat()`. A separate `initAppI18n()` reads `getDeviceRegion()` from the adapter, computes the format locale and calls `createI18n`. LM-042 calls it from `app/_layout.tsx`; LM-003 does not.

**Formatter module** (`formatter.ts`, the i18next `type: 'formatter'` plugin that replaces the built-in one, with `alwaysFormat`):

- a `number` value → `formatNumber(value, formatLocale)`. This gives locale-formatted `{count}`, `{points}`, `{score}`, `{passMark}`, `{degrees}` and so on, and keeps `count` numeric for plural selection.
- an array of strings → `formatList(items, formatLocale)` (conjunction), for `{lines}` (R-PR-4). The caller passes the already translated names.
- anything else → unchanged.

If i18next 27's formatter plugin turns out not to receive array values, callers pass `formatList(...)` instead. The test below covers whichever route works, and `verify.md` records which one.

**Format locale (decided):** the text language plus the device region, for example `en-US`, `en-GB`, `en-DE`, as long as `Intl.NumberFormat.supportedLocalesOf` accepts it; otherwise `en`. *Why:* the conjunction in a list must be in the language of the sentence (never "brow line und hairline"), while decimal and grouping marks follow the user's region. One rule covers numbers and lists. **Rejected:** the device `languageTag` (a German list word inside English text) and plain `en` (ignores the region, which R-PR-4 and R-GM-37 want).

**Helpers (`format.ts`):**

- `formatNumber(value, locale, { maximumFractionDigits = 2 } = {})`.
- `formatMultiplier(multPct, locale)` = `formatNumber(multPct / 100, locale)` → `2`, `1.75`, `1.4` (R-GM-37). The `×` sign is in the template.
- `formatLength(value, unit: 'centimeter', locale, { maximumFractionDigits = 1 })`, using Intl unit style, for `{size}` (R-EV-37). How the value is rounded is the evaluation/result item's job.
- `formatList(items, locale)` using `Intl.ListFormat` (type conjunction).
- Intl formatters are cached per locale and options.

**Types:** `i18next.d.ts` declares `CustomTypeOptions` with `resources: { translation: typeof en }`, `keySeparator: false`, `nsSeparator: false`, `interpolationPrefix: '{'`, `interpolationSuffix: '}'`. `t()` then accepts only known keys. If typed interpolation misbehaves with single braces, keep the typed keys, drop the interpolation typing, and say so in `verify.md`.

### Text checks (test code only)

`test/i18n/textRules.ts` is a pure checker: `checkTexts(entries: Record<string, string>): Violation[]`, where `Violation = { key, rule, detail }`. The rules come from one table, keyed by key prefix. The most specific prefix wins, and a key that no rule covers is itself a violation (`no-rule`):

| Keys | Limit | Patterns | Extra |
|---|---|---|---|
| `product.*` | 120 (R-PR-67) | HONEST, DARK | counts: `{count}`, `{points}`, `{base}` |
| `capture.*` | 120 (R-CP-60) | HONEST | `capture.howItWorks` contains "machine-learning" and "fixed rules" (AC-CP-39); its limit follows the Gate |
| `construction.stage.*.instruction` | 140 (R-ST-4, AC-17) | C08 | |
| `construction.stage.*.title` | 24 (R-ST-4; AC-17's 140 is implied) | C08 | |
| `construction.line.*` | 45 (R-ST-6) | C08 | starts lower-case, no full stop (R-ST-6) |
| `construction.reject.*` | 120 (capture §6) | HONEST | |
| `complexity.*` | 100 (R-CX-19) | C08 (AC-CX-14) | |
| `gamification.*` | 100 (R-GM-41) | C08, DARK (AC-GM-25) | counts: `{points}`, `{days}`; exemption `gamification.points.option` (reason in the test) |
| `evaluation.*` | 120 (R-EV-45) | EVAL (AC-EV-43) | |
| `privacy.*` | 120 (R-PV-37) | HONEST, DARK, CLAIMS (AC-PV-11) | counts: `{count}` |

The patterns are copied verbatim from the specs, unescaped from the markdown tables:

- **HONEST** `/\b(ai|smart|intelligen\w*|accura\w*|perfect\w*|permanent\w*|unrecoverable)\b/i` (R-CP-60, R-PR-67, R-PV-37)
- **DARK** `/\b(lose|lost|broke|broken|hurry|last chance)\b/i` (AC-GM-25, R-PR-67, R-PV-37)
- **C08** `/\b(ai|smart|intelligen\w*)\b/i` (AC-17, AC-CX-14, AC-GM-25)
- **EVAL** `/\b(ai|smart|intelligen\w*|accura\w*|perfect)\b/i` (AC-EV-43)
- **CLAIMS** `/\b(no data (is )?(collected|shared)|nothing leaves|nothing (is )?copied off|100 ?% private|anonymous|fully offline|encrypted)\b/i` (AC-PV-11)

Each spec's pattern lives in a named constant, with the spec rule it comes from.

**How the checks measure:**

- Length is counted in code points (`[...text].length`) on the **template as written**, the way the specs count, for every plural variant separately.
- **Plural rules:**
  - a key with `_one` needs `_other` and the reverse; `_zero` needs `_other`;
  - a key whose text contains a count placeholder of its namespace needs `_one` and `_other`, unless it is exempted.
  - `{step}`, `{steps}`, `{page}`, `{pages}`, `{passed}`, `{degrees}`, `{score}`, `{passMark}` are not counts: no noun follows them, or the value is never 1. The product note on `onboardingPage` says the same.

`test/i18n/expectedKeys.ts` lists the expected base keys for each AC (R-PR-68; §6 + R-CP-58 + R-CP-59; R-ST-4 + R-ST-6 + §6.1; R-CX-10 + R-CX-17; R-GM-41; R-EV-37 + R-EV-45; R-PV-42) and which of them are plural. Tests assert **set equality** with the file: every spec key exists, **and no key exists that no spec defines** (no new wording).

`test/i18n/specParity.test.ts` checks that each English value is wording a spec approved. For every entry it reads the owning spec file(s) (read-only, from `docs/specs/`) and asserts the value appears there verbatim. The only exception is a short, explicit table of values expanded from "/" shorthand rows (the eight `evaluation.find` directions/sizes, the `product.common`/`paper`/`settings`/`step.view`/`confirm`/`result`/`a11y` items, the line-name pairs). For those it checks that each distinguishing fragment ("too low", "Cancel", "side oval on the left") appears in the spec row for that key. *Coupling, accepted:* a later spec PR that changes a draft must update the JSON in the same PR, so specs and texts never drift. Lead: check that the analyst's docs-only PRs are fine with this. Otherwise the parity test is limited to LM-003's own evidence.

## Native changes

- `expo-localization` is a native Expo module. **The next development build must be rebuilt** before any screen uses it (LM-042). Nothing in LM-003 runs on the phone.
- **No `app.json` change.** The package's config plugin only sets `supportsRTL`, `forcesRTL` and `supportedLocales`. v1 needs none of them: English only, so the per-app language picker is not wanted. If `npx expo install` adds `"expo-localization"` to `plugins`, remove that entry. `test/app-config.test.ts` stays unchanged and green, and the merged manifest still requests only `INTERNET`. If `expo-doctor` asks for the plugin, stop and come back to the architect.
- No permission, no build-profile change.

## Files

**Add:**
- the `src/i18n/` files listed under Layout;
- `src/platform/locale.ts`;
- the tests below.

**Change:**
- `package.json` / `package-lock.json`: the four dependencies.
- `jest.config.js`: both projects extend jest-expo's `transformIgnorePatterns` so the ESM-only `@formatjs/*` packages are transformed. Keep the preset's list and add `@formatjs` to its allow-list group. `jest.config.js` is not a protected path and not the ESLint config.
- `tsconfig.json` only if `resolveJsonModule` is not inherited. It is: `expo/tsconfig.base` sets it.
- `docs/cycles/LM-003/verify.md`: tester evidence.

**Not touched:** `app/`, `src/ui/screens/PlaceholderScreen*`, `src/domain/`, `eslint.config.js`, `app.json`, `eas.json`, protected paths.

## Risks

1. **The capture.howItWorks limit (Gate).** The PR cannot go green until the spec is amended. Build everything else first.
2. **Hermes Intl is unverified on the device.** The i18n module is not imported by `app/` yet, so `npm run test:export` does not bundle it. Mitigations: the polyfill test in Jest, and a test that i18next works with `Intl.PluralRules` removed. LM-042 records a phone check of one plural, one list and one number when it wires `initAppI18n` (hand-off note in `verify.md`).
3. **i18next 27 API details:** the formatter plugin with `alwaysFormat`, array values, the single-brace prefix and typed single-brace interpolation. Each has a fallback named above, and each is decided by a test, not assumed.
4. **The ESM-only polyfill in Jest:** the `transformIgnorePatterns` change. Metro handles ESM as is.
5. **Parity-test coupling to `docs/specs/`** (see the end of Text checks).
6. **Transcription mistakes** (curly vs straight apostrophes, `…` vs `...`): the parity test catches them.

## CI concurrency and ordering

Not applicable: no workflow is added or changed.

## Test plan

All tests run under `npm run test` (Jest). Pure checks are in the `node` project (`test/**`); anything that loads `react-i18next` or the formatter is in the `app` project (`src/**`).

### The real English file meets every AC (`test/i18n/texts.test.ts`)

| Case | Proves |
|---|---|
| Every R-PR-68 key exists (set equality with `expectedKeys.product`); `checkTexts` on `product.*` gives no violation (≤ 120, plural forms for the 5 count keys, no HONEST or DARK match) | **AC-PR-54** |
| Every R-CX-10 and R-CX-17 key exists; ≤ 100; no C08 match | **AC-CX-14** |
| Every R-GM-41 key exists with `_one` and `_other` for `points.earned`, `streak.current`, `streak.longest`, `streak.restart`; ≤ 100; no C08 or DARK match on any `gamification.*` | **AC-GM-25** |
| Every `evaluation.*` key of R-EV-37 (10 `reject.<CODE>`) and R-EV-45 exists; ≤ 120; no EVAL match | **AC-EV-43** |
| Every key of §6, R-CP-58 and R-CP-59 exists (including the 9 `construction.reject.*`); ≤ 120 (or the Gate's limit for `howItWorks`); no HONEST match; `capture.howItWorks` contains "machine-learning" and "fixed rules" | **AC-CP-39** |
| All 10 stage titles and instructions exist; each ≤ 140 (titles ≤ 24); none matches C08. The 22 line names exist, ≤ 45, lower-case, no full stop | **AC-17** (+ R-ST-4 titles, R-ST-6) |
| Every R-PV-42 key exists; ≤ 120; `privacy.deleteAll.count` and `.progress` have `_one` and `_other`; no HONEST, DARK or CLAIMS match | **AC-PV-11, key part** |
| No key outside the expected sets; every key has a rule; the seven files have no duplicate keys; each file holds only its own prefix | no new wording; layout |
| `specParity`: every value appears verbatim in its spec (the shorthand table aside) | exact spec wording |

### The checker fails on bad input (`test/i18n/textRules.test.ts`, fixtures as in-test objects, one per rule)

Fixtures are built in the test file, not committed as JSON, so banned words sit only in clearly marked test data.

| Fixture | Expected violation |
|---|---|
| Limits, `it.each` at boundary and boundary + 1: 120 `product`, 120 `capture`, 140 stage instruction, 24 stage title, 45 line name, 100 `complexity`, 100 `gamification`, 120 `evaluation`, 120 `privacy`, 120 `construction.reject` | boundary: none; + 1: `limit` |
| A `gamification.streak.current` with `{days}` and no `_one` | `plural-missing` |
| `x_one` without `x_other`; `x_zero` without `x_other` | `plural-incomplete` |
| A `privacy.*` with `{count}` and no forms | `plural-missing` |
| `gamification.points.option` without forms | none (exempted, reason asserted) |
| R-PR-67: a `product.*` with "smart", and one with "lost" | `banned` (HONEST), `banned` (DARK) |
| R-CP-60: a `capture.*` with "accurate" | `banned` |
| AC-GM-25: a `gamification.*` with "AI", and one with "hurry" | `banned` ×2 |
| AC-EV-43: an `evaluation.*` with "perfect" | `banned` |
| R-PV-37 / AC-PV-11: a `privacy.*` with "permanently", and one with "anonymous" | `banned` (HONEST), `banned` (CLAIMS) |
| AC-17: a stage instruction with "intelligent" | `banned` |
| Word-boundary allowed cases: "paint", "maintain", "said", "lasting", "closest", "last photo" | none |
| `capture.howItWorks` without "fixed rules" | `content` |
| A line name "Ball." | `line-format` |
| `unknown.key` | `no-rule` |

### Setup and formatting (`src/i18n/*.test.ts(x)`, `app` project)

- `createI18n({ formatLocale: 'en-US' })`:
  - `t('product.home.newDrawing')` → "New drawing";
  - plurals: `product.progress.total` with `count` 1 → "1 point in total", 1234 → "1,234 points in total";
  - `product.home.allDrawings` with 0 / 1 / 3 → "All drawings" / "All drawings (1 unfinished)" / "All drawings (3 unfinished)";
  - `privacy.deleteAll.count` with 1 → the `one` text, with no number in it;
  - a missing key returns the key.
- **No PluralRules:** with `Intl.PluralRules` deleted (restored after), the same plural and `_zero` cases still pass.
- **`{lines}`:** `evaluation.note.drewAhead` with `lines: [t(nameKey a), t(nameKey b)]` → "…from a later step (brow line and hairline). …". With three names under `en-US` → "a, b, and c"; under `en-GB` → "a, b and c" (R-PR-4).
- **Numbers:**
  - `formatMultiplier(175 | 140 | 200 | 100, 'en-US')` → "1.75", "1.4", "2", "1";
  - under `en-DE` the result equals `new Intl.NumberFormat('en-DE', …).format(1.4)`, so it is region-aware without hard-coding CLDR;
  - `formatLength(3.5, 'centimeter', 'en-US')` → "3.5 cm";
  - `t('gamification.points.option', { steps: 6, multiplier: 1.4, points: 21 })` → "6 steps · ×1.4 · 21 points".
- **Polyfill path:** with `Intl.ListFormat` deleted, `ensureListFormat()` installs the polyfill, and `formatList` gives the same three outputs (restored after).
- `formatLocaleFor('US')` → "en-US"; `(null)` → "en"; an unsupported or garbage region → "en".
- `src/platform/locale.ts`: with `expo-localization` mocked, `getLocales()` with region "GB" → "GB"; empty or null region → `null`.
- **React wiring:** a test-local component using `useTranslation()` under `I18nextProvider` renders "New drawing" (React Native Testing Library). No screen is changed.
- **Types:** `npm run typecheck` with one `// @ts-expect-error` on an unknown key in a test, which proves the typed keys.

### Verify

- `npm run verify` is green: types, lint (existing config), format, tests, `expo-doctor`, export.
- `npx expo install --check` is clean, and `npm ls` shows no peer conflicts.
- `git diff --stat main` shows no change under `app/`, `src/domain/`, `src/ui/`, `eslint.config.js`, `app.json` or protected paths.
- `verify.md` records:
  - the counts (279 keys, 291 entries per the table);
  - which formatter route was used for arrays;
  - whether the PluralRules polyfill was needed;
  - the LM-042 hand-off: the phone check of a plural, a list and a number.

There are no Maestro flows: LM-003 has no screen.
