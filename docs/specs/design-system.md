# Spec: design-system (tokens, typography, components, style)

> Status: **approved by the user, 2026-12-01.** All sections approved; open questions decided (§13). Revised once after the architect's review. The user chose style **C "Playful"** and decided the other open questions (§13); C's values in §5 are the app's tokens. One open question added on 2026-12-02 from LM-004 (§13 DQ-11). The proposals not chosen are kept for the record in Appendix A.

Related: [02-product.md](../02-product.md) (§2.6, P-06, P-09, P-10, P-13), [product.md](product.md) (approved 2026-12-01; R-PR-10, R-PR-17, R-PR-29, R-PR-36…R-PR-40, R-PR-45, R-PR-47…R-PR-52, R-PR-56, R-PR-70…R-PR-78, PRQ-4, PRQ-7, §17 item 3, AC-PR-17, AC-PR-46…AC-PR-50), [domain-construction.md](domain-construction.md) (approved 2026-12-01; §5, §6, R-OUT-7), [domain-evaluation.md](domain-evaluation.md) (approved 2026-12-01; R-EV-31, R-EV-46, R-EV-66), [domain-complexity.md](domain-complexity.md) (approved 2026-12-01; R-CX-10, CQ-3), [capture.md](capture.md) (approved 2026-12-01; R-CP-17, R-CP-18, R-CP-19, R-CP-22, R-CP-56, §14), [gamification.md](gamification.md) (approved 2026-12-01; R-GM-30, R-GM-37, R-GM-39, R-GM-40), [privacy.md](privacy.md) (approved 2026-12-01; R-PV-39…R-PV-41, §13), [ADR-0002](../adr/0002-expo-managed-workflow.md), constraints C-07…C-10 in [01-context.md](../01-context.md). §11 traces every requirement those specs place on this one.

## 1. Purpose

This spec gives Loomisy one consistent look that serves the drawing practice. It owns:

- the design principles;
- the design tokens: colour roles for a light and a dark theme, typography, spacing, sizes, radii, elevation, motion, sketch-line styles, icons;
- the contrast rules and the computed ratio of every token pair;
- the component inventory, with states, sizes and accessibility roles;
- the layout patterns other specs ask for (the step canvas, the confirm screen, the privacy screens);
- the chosen style (P-13) and the direction for the app icon and the name lockup.

It does **not** design screens: what each screen shows, its texts and its navigation belong to `product.md` and `privacy.md`.

## 2. Scope

**In scope:** everything listed in §1, for the Android phone app of v1, with layouts that also work on large screens (R-PR-77).

**Out of scope:**
- screen content, order and navigation (`product.md`, `privacy.md`);
- texts and translation keys (owned by each spec; this spec adds none, §10);
- final artwork for the app icon, the illustrations and the store listing (later items; §8 gives the direction);
- the store and trademark check of the name and icon (P-13, a separate task before publishing);
- the icon rendering package (decided in the first UI item, §13 DQ-6);
- an in-app theme switch, sounds and haptics (none in v1, §13 DQ-7, DQ-8).

## 3. Design principles

**R-DS-1. The sketch comes first.** On every screen that shows a sketch, the canvas is the largest element, and chrome around it (buttons, text, legend) uses neutral surfaces so the lines stand out. Accent colour on the step screen is reserved for the current step's new lines and the one primary action.

**R-DS-2. Calm, paper-and-pencil friendly.** Colours outside the accent are quiet, motion is short. The user looks from phone to paper and back for minutes at a time (PRQ-8), so nothing blinks, loops or moves on S-13.

**R-DS-3. Game elements are present, not loud.** Points, level and streak use the `reward` colour and original glyphs (§4.7), in normal text sizes, with no full-screen celebrations, confetti, characters, sounds or countdown visuals (R-GM-39, R-PR-56, R-PR-70). One size step up (the `display` style) is allowed for "+N points" on S-18.

**R-DS-4. Honest visuals (C-08).** The score is shown as text only ("Line match: about 80 %", R-EV-31): no gauge, ring, bar, star rating or colour-graded number that suggests more precision than "about". No sparkle, magic-wand, brain or robot icon anywhere, since those suggest "AI". "Not yet" is never shown in an alarm red (R-DS-9).

**R-DS-5. Original and generic (C-09, C-10).** No mascot or character of any kind in v1. No names, icons, sounds, visuals or texts copied from other apps. In particular none of the following, which belong to Duolingo's identity or to common game currencies: an owl or bird character, a yellow-green brand colour like Duolingo's "Feather Green", buttons with a thick darker bottom edge, the Feather Bold or DIN Next Rounded typefaces, a flame or an orange "streak" colour, gems, lingots, crowns, hearts or lives, "XP" or league names (R-GM-40, R-PR-71). Illustrations are drawn for this project and never copied or traced from Loomis's books or from photos of real people (C-09).

**R-DS-6. Accessible by construction.** Contrast (§4.2), touch targets (§4.5), text scaling (R-PR-72), reduced motion (§4.6) and "not colour alone" (R-PR-75) are properties of the tokens and components, so screens get them without extra work. Each is checked by a test where possible (§12).

## 4. Token system

Tokens are named roles, never raw values. Components use roles only (R-DS-40). §5 gives the values.

### 4.1 Colour roles

**R-DS-7. Roles.** Each theme (light and dark) defines every role below.

| Role | Use |
|---|---|
| `bg` | Screen background |
| `surface` | Cards, dialogs, sheets, list rows, menus, the top app bar |
| `surfaceSunken` | Recessed areas: chip backgrounds, progress tracks, the info note, disabled buttons (R-DS-8) |
| `text` | Main text and icons; labels of secondary and tertiary buttons; the focus ring; the Fit chip outline |
| `textMuted` | Secondary text (captions, hints, metadata), also on container colours |
| `textDisabled` | Labels and icons of disabled controls (R-PR-10) |
| `border` | Decorative dividers and card outlines (no contrast requirement) |
| `borderControl` | Outlines that identify a control: secondary buttons, radio rings, switch track, segmented control |
| `primary`, `onPrimary` | Primary button fill and its label; selected states; the level progress fill |
| `primaryText` | Links and accent text on `bg`, `surface` or `surfaceSunken` |
| `pass`, `passContainer`, `onPassContainer` | "Passed" outcome, passed step marks |
| `notYet`, `notYetContainer`, `onNotYetContainer` | "Not yet" outcome. A calm slate blue, never red |
| `warning`, `warningContainer`, `onWarningContainer` | Rejections and problems the user can act on (R-DS-9) |
| `error`, `errorContainer`, `onErrorContainer` | The three real failures of R-DS-9 and destructive actions |
| `reward` | Points, level and streak numbers and glyphs. A teal, distinct in hue from `error`, `warning` and `pass` (§5.3) |
| `sketch.paper` | Canvas background in "sketch only" mode and outside the photo (R-PR-36 item 4); also the halo colour |
| `sketch.new` | The current step's new lines (R-PR-37) |
| `sketch.earlier` | Earlier steps' lines, and every line in full-sketch views (R-DS-15) |
| `sketch.scrim`, `sketch.scrimOpacity` | The dim layer over the face photo in "sketch on photo" (R-DS-14) |
| `overlay.new`, `overlay.earlier`, `overlay.halo` | Target lines over the user's scanned page on S-17 (R-DS-16) |

**R-DS-8. Pressed and disabled states.**
1. **Pressed:** a pressed control lays `text` at 12 % opacity over its fill. On a **filled primary** button this darkens the fill under a light label (light theme) or lightens it under a dark label (dark theme), so the label's contrast **rises**. On surfaces (secondary and tertiary buttons, list rows, cards, menu items, destructive buttons) it **lowers** the label's contrast a little; those pressed-surface pairs are listed in §5.4 and stay ≥ 4.5 : 1.
2. **Disabled:** a disabled button has a `surfaceSunken` fill, no outline, and its label and icon in `textDisabled`, whatever its variant. A disabled menu item or list row keeps its `surface` and shows its label in `textDisabled`. Both pairs are ≥ 3 : 1 (§5.4). The reason is given as an accessibility hint (`product.common.loading`, R-PR-10).

**R-DS-9. Tones.**
1. **Pass** uses a muted green, not a bright yellow-green (R-DS-5). **Not yet** uses a slate blue. Each outcome carries its icon and its text as well (R-PR-51, R-PR-75).
2. **Warning** is used for rejections the user can fix by acting: face photo rejections on S-09 (`construction.reject.*`, `capture.face.*`), capture rejections on S-15 (`capture.page.*`, R-CP-17), step-check rejections on S-17 (`evaluation.reject.*`, never accusing, R-EV-46), the start-retry banner, `evaluation.warn.room`, scanner download or unsupported messages, camera unavailable and pending lost.
3. **Error** (red) is used only for `capture.storage.full`, `capture.scan.failed` and `capture.storage.unavailable`, and for destructive actions. A destructive button or menu item always shows the delete icon as well as its red label.
4. Secondary and tertiary button labels use `text`, never `primary`, `error` or a tone colour (destructive excepted).

### 4.2 Contrast

**R-DS-10. Formula.** Contrast follows WCAG 2.1. For an sRGB colour with 8-bit channels: each channel c = value / 255 is linearised as c / 12.92 when c ≤ 0.04045, else ((c + 0.055) / 1.055)^2.4. The relative luminance is L = 0.2126 R + 0.7152 G + 0.0722 B (linearised channels). The contrast ratio of two colours is (L1 + 0.05) / (L2 + 0.05), with L1 the lighter. Thresholds are compared on the unrounded value. (WCAG 2.1's text quotes 0.03928 as the threshold; the sRGB standard uses 0.04045; no 8-bit value falls between the two, so the result is the same.)

**R-DS-11. Thresholds.**

| Kind | Minimum | Source |
|---|---|---|
| Any text on its background, **including large text**, in every state except disabled | **4.5 : 1** | WCAG 1.4.3; this spec does not use the 3 : 1 large-text allowance, so one rule covers every size and font scale |
| Text and icons of a disabled control on its disabled container (R-DS-8) | 3 : 1 | WCAG exempts inactive controls; this spec keeps them readable |
| Non-text: control outlines, icons that carry meaning, focus ring, progress fill on its track, sketch and overlay lines against what is next to them, the Fit chip outline against the dimmed photo | **3 : 1** | WCAG 1.4.11 |
| Decorative borders, `surfaceSunken` against `bg` | none | Decorative |

**R-DS-12. Pair list.** The tokens module exports the list of pairs that must be checked, with each pair's minimum; §5.4 computes every pair. Adding a colour role without adding its pairs, or listing it as decorative, fails the test (AC-DS-1).

### 4.3 Sketch lines

**R-DS-13. Line styles.** Every line on a canvas is drawn in one of three groups. Within each group, construction lines are exactly twice as wide as guide lines (R-OUT-7, R-PR-36 item 6). Widths are in screen dp.

| Group | Used for | Colour | Guide width | Construction width | Halo |
|---|---|---|---|---|---|
| **new** | S-13: lines of the current step (`newLineIds`) | `sketch.new` | **2.5 dp** | **5 dp** | `sketch.paper`, 1.5 dp each side |
| **earlier** | S-13: lines of steps 1..k−1 | `sketch.earlier` | **1 dp** | **2 dp** | none |
| **plain** | Full-sketch views: S-06, S-10, S-18 and the Welcome illustration | `sketch.earlier` | 1.5 dp | 3 dp | none |

**New lines are strictly wider than earlier lines** (decided, DQ-4): the thinnest new line (2.5 dp) is at least 1.25 × the widest earlier line (2 dp). Width is therefore the non-colour property of R-PR-37, and it holds for every pair of roles; colour (`sketch.new` vs `sketch.earlier`) is the second cue. The halo has the paper colour, so in "sketch only" it is invisible: it exists only to keep new lines readable over the photo (R-DS-14) and is **never** the cue that tells new from earlier. Strokes use round caps and joins. There are no dashed lines, since the construction has no dashed hidden lines (construction §5). Draw order: photo, scrim, earlier lines, all halos of new lines, then all new lines, so crossing new lines are not cut by each other's halo.

**R-DS-14. Dim layer and contrast on the photo** (PRQ-7, decided DQ-5). In "sketch on photo" (the default view, R-PR-38) the face photo is covered by `sketch.scrim` at `sketch.scrimOpacity`: white at 65 % in the light theme (the photo is washed out toward paper), black at 60 % in the dark theme. Wherever lines are drawn over a face photo (S-06, S-10, S-13, S-18) the photo is dimmed this way; "photo only" shows it undimmed.
1. **Blending assumption:** source-over blending of gamma-encoded sRGB values (blended = α · scrim + (1 − α) · photo, per 8-bit channel, before linearising). The canvas item pins the canvas to this (Skia surface in sRGB, no linear-space blending) and checks it by reading pixels back (AC-DS-3).
2. **Worst case:** a pure black photo pixel in the light theme (pure white in the dark theme). Every channel of the blended pixel then sits at its extreme, so no real photo gives a lower contrast. Light: blended range `#A6A6A6`…`#FFFFFF`; dark: `#000000`…`#666666`.
3. `sketch.earlier` meets 3 : 1 against both ends of the range, and its luminance lies **outside** the range (darker than every blended pixel in the light theme, lighter in the dark theme), so it meets 3 : 1 against every pixel in between.
4. `sketch.new` meets 3 : 1 against its halo (`sketch.paper`), which is the colour next to it whatever the photo shows. Against the bare blended photo it does not (2.67 light, 2.89 dark), which is why new lines carry a halo.
5. Both colours meet 3 : 1 against `sketch.paper` ("sketch only") and `surface` (legend samples).

**R-DS-15. Full-sketch views** (S-06, S-10, S-18) have no "new" group: all lines are drawn in the **plain** group, over the dimmed photo of R-DS-14.

**R-DS-16. Target overlay on the scanned page** (R-PR-52). The scanned page is white paper in both themes, so the overlay uses fixed values in both themes:
1. `overlay.new` (the light theme's `sketch.new`) at the new group's widths, with `overlay.halo` (white) 1.5 dp each side;
2. `overlay.earlier`, a lighter violet at the earlier group's widths ("faint", R-PR-52: thinner, so lighter in weight), with a thin white halo of 0.5 dp each side;
3. both colours meet 3 : 1 against a stated **worst-case page grey `#C8C8C8`** (paper in shadow) and against white (§5.4). The halos keep the target lines readable where they cross the user's pencil;
4. the page is not dimmed, so the user's own pencil lines stay as scanned. The overlay colours are violet, not grey, so they do not look like pencil.

**R-DS-17. Width does not change with zoom or photo size** (decided, DQ-3). Stroke and halo widths are screen dp at every zoom (1× to 4×, R-PR-39) and for every photo resolution: the canvas divides each width by the current content-to-screen scale. Zooming in shows thin lines over a larger face, which helps the user see where a line sits.

### 4.4 Typography

**R-DS-18. Type scale** (sizes in sp, so they follow the system font size, R-PR-72; all in Lexend, §5.1).

| Style | Size / line height | Weight | Used for |
|---|---|---|---|
| `display` | 34 / 40 | 700 | "+N points" on S-18 only |
| `headline` | 26 / 32 | 600 | Screen titles; the score line on S-17 |
| `title` | 20 / 28 | 600 | Card titles, section headings (S-21), dialog titles, top app bar title |
| `bodyLarge` | 18 / 26 | 400 | Stage instructions on S-13, findings on S-17 |
| `body` | 16 / 24 | 400 | Default text |
| `label` | 16 / 20 | 600 | Buttons, chips, segmented control |
| `caption` | 14 / 20 | 400 | Metadata, hints, legend labels |

No text is smaller than 14 sp at the default font size.

**R-DS-19. Scaling.** Every text style scales with the system font size up to the largest setting (200 % on Android 14+, R-PR-72). No component disables font scaling or caps it with a multiplier. Containers use minimum heights, never fixed heights, so they grow with their text; labels wrap rather than truncate.

**R-DS-20. Font licence and naming.** The only embedded font is **Lexend**, under the SIL Open Font License 1.1 (copyright 2018 The Lexend Project Authors), whose Reserved Font Name is **"RevReading Lexend"**. Its licence file is committed next to the font files and it appears in the open-source notices (R-PR-66). Fonts are embedded as **static instances at 400, 600 and 700** (decided, DQ-10); a variable font file is used only from Expo SDK 58 on and with Android 10+ as the floor (already the floor, R-PR-2), after the first UI item confirms it renders correctly. Any file the project modifies (subset, instanced or renamed) must not carry the reserved name "RevReading Lexend" in its name tables or file name, as the OFL requires for modified versions.

### 4.5 Spacing, sizes, radii, elevation

**R-DS-21. Spacing** on a 4 dp grid: `space.1` 4, `space.2` 8, `space.3` 12, `space.4` 16, `space.5` 24, `space.6` 32, `space.7` 48 dp. Screen side margins are 16 dp on phones and 24 dp from 600 dp width.

**R-DS-22. Touch targets.** Every interactive element has a hit area of at least **48 × 48 dp** (R-PR-73), with at least 8 dp between the hit areas of adjacent targets. An icon can be 24 dp as long as its padding or hit slop makes the target 48 dp. Buttons are at least 48 dp tall (primary buttons 56 dp) and at least 64 dp wide.

**R-DS-23. Content width.** Content is a single column. From 600 dp width (large screens, R-PR-77) it is limited to 600 dp and centred; the step canvas may use up to the full height.

**R-DS-24. Radii and elevation.** `radius.s` 12, `radius.m` 16, `radius.l` 24 dp, `radius.full` for pills and round marks; primary buttons are pills. Elevation: level 0 flat; level 1 (cards) a soft violet-tinted shadow; level 2 (dialogs, menus) a stronger one. In the dark theme elevation is shown by a lighter surface, not by shadow alone.

### 4.6 Motion

**R-DS-25. Motion tokens.** `duration.fast` 100 ms (press feedback), `duration.standard` 200 ms (cross-fades, the Turn rotation, switches, the Fit jump), `duration.slow` 300 ms (the level bar fill on S-18). No transition lasts longer than 300 ms. Easing: one standard curve (fast start, gentle end) for all movement. The only looping animations are the checking indicator on S-16 and small progress spinners; their cycle is calm (about 1.2 s) and nothing flashes more than 3 times per second.

**R-DS-26. Reduced motion** (R-PR-76). When the system's "remove animations" setting is on:
1. every duration token resolves to 0: state changes, the Turn rotation and the Fit jump are instant;
2. no looping animation runs: S-16 and every progress spinner show a static indicator with their text (`product.checking`, `product.common.loading`);
3. the app follows the setting when it changes while the app runs, not only at start;
4. **one app-owned motion hook** reads the setting through React Native's `AccessibilityInfo` (the reduce-motion query, which maps to Android's animation scale setting, and its change event) and is the only source. Every Reanimated animation receives an explicit `ReduceMotion.Always` or `ReduceMotion.Never` from it; nothing relies on `ReduceMotion.System` or Reanimated's `useReducedMotion`, which reads the setting only at app start. The first UI item checks the Android change event on a device.

Pinch, pan and double-tap on the canvas follow the finger, which is not an animation.

### 4.7 Iconography and original glyphs

**R-DS-27. One icon set: Tabler Icons** (MIT, copyright Paweł Kuna), outline style, 2 dp stroke, at 24 dp. Its licence is in the open-source notices (R-PR-66) and committed next to any icon files copied into the repo. Icons take the colour of their text; an icon that carries meaning meets 3 : 1 (R-DS-11).

**R-DS-28. Icon semantics.** An icon never replaces a text label on its own, except for the icon buttons of §6 (back, close, menu, switch camera, Fit), which each have a spoken label (R-PR-74). Decorative icons are hidden from screen readers. Required meanings: back, close, more (menu), camera, photos, switch camera, scan page, tips, check (passed), not yet (a curved "try again" arrow), info, warning, error, delete, turn clockwise, fit to screen, show target (overlay), settings, chevron, add (new drawing), paper.

**R-DS-29. Original game glyphs** (R-GM-40, R-PR-71). Points, level and streak use three glyphs drawn for this project, not from the icon set and not resembling another app's. They are drawn at 20 dp or more with strokes of at least 2 dp, in `reward`; their shape identifies them as rewards as much as their colour does.
- **points:** a sharpened graphite cone (the cut wood and the lead tip of a pencil point), not the "edit" pencil;
- **level:** the Loomis ball (a circle with its side-plane oval);
- **streak:** three short upright tally strokes with a base line, in three shapes (R-PR-75):
  - `streak.doneToday`: tallies filled, with a **solid** base bar closing them;
  - `streak.notYet`: tallies outlined, with a **dotted** base line (an open slot for today);
  - `streak.unknown` (when `activeToday` is `'unknown'`, R-GM-30): tallies outlined, **no** base line, in `textMuted`.

### 4.8 Illustrations

**R-DS-30. Original illustrations** (R-PR-17, R-PR-45, C-09). The Welcome page shows a Loomis head built from a ball, **rendered from the app's own construction module** for a fixed synthetic pose (no face photo, no traced plate). The Tips page shows a sheet of paper flat on a darker surface. Empty states may use a small line drawing. All are vector files drawn for the project in C's illustration style (bold lines, flat violet and teal fills), decorative for screen readers (the texts carry the meaning), and recorded in a sources file with author, method and licence (the project's MIT licence).

## 5. The tokens: style C "Playful" (chosen)

### 5.1 Character

More game-forward but still original: a lavender-tinted background, a bright violet accent, a teal for rewards, generous rounded corners and a friendly geometric sans-serif. Points and streak are visible (teal glyphs, `title`-size numbers on Home), while the step screen stays calm (R-DS-1, R-DS-2). No character or mascot; the fun comes from colour and shape.

- **Font:** Lexend, all styles (SIL OFL 1.1; R-DS-20). Its letter ends are plain, not rounded.
- **Icons:** Tabler Icons (MIT; R-DS-27).
- **Radii and elevation:** R-DS-24. **Illustrations:** R-DS-30.

### 5.2 Values

| Role | Light | Dark |
|---|---|---|
| `bg` | `#FBF8FF` | `#17121F` |
| `surface` | `#FFFFFF` | `#221B2E` |
| `surfaceSunken` | `#F1EAFB` | `#100C16` |
| `text` | `#221A33` | `#F0EBF7` |
| `textMuted` | `#5C5470` | `#B9AFCB` |
| `textDisabled` | `#7F7792` | `#7B7290` |
| `border` | `#E4DCF2` | `#352B45` |
| `borderControl` | `#857C99` | `#8A80A0` |
| `primary` / `onPrimary` | `#6A3FD0` / `#FFFFFF` | `#B69CFF` / `#1E1238` |
| `primaryText` | `#5B33BD` | `#C2ABFF` |
| `pass` / `passContainer` / `onPassContainer` | `#2F6B4A` / `#E0F2E8` / `#1E4D34` | `#8FD3AE` / `#183025` / `#BDE8D0` |
| `notYet` / `notYetContainer` / `onNotYetContainer` | `#3F5378` / `#E6ECF7` / `#2F3F5E` | `#B8C6E6` / `#222A3B` / `#D2DCF0` |
| `warning` / `warningContainer` / `onWarningContainer` | `#7A4F00` / `#FFF0CC` / `#5C3B00` | `#F2C26B` / `#35290C` / `#F8DCA0` |
| `error` / `errorContainer` / `onErrorContainer` | `#B3261E` / `#FBE4E2` / `#8C1D18` | `#F2B8B5` / `#3C1D1B` / `#F9D3D1` |
| `reward` | `#00687F` | `#67D3E8` |
| `sketch.paper` (also the halo) | `#FFFFFF` | `#1A1522` |
| `sketch.new` | `#6A3FD0` | `#C2ABFF` |
| `sketch.earlier` | `#4A4458` | `#CFC8DA` |
| `sketch.scrim` / `sketch.scrimOpacity` | `#FFFFFF` / 0.65 | `#000000` / 0.60 |
| `overlay.new` / `overlay.earlier` / `overlay.halo` | `#6A3FD0` / `#7656CC` / `#FFFFFF` | same as light |

Derived (not separate roles): pressed `primary` `#613BBD` / `#BDA5FE`; pressed `surface` `#E4E4E7` / `#3B3446`; pressed `bg` `#E1DDE7` / `#312C39` (R-DS-8).

Changes from the proposal as first written: `reward` was coral (`#C2410C` / `#FF9F6B`), too close to `error` (1.26 : 1) and to a common "streak orange"; it is now teal. `textDisabled` light was `#8E86A0`, which reached only 2.95 on the disabled container; it is now `#7F7792`. `overlay.earlier` was `#9171E3`, which fails against a grey page; it is now `#7656CC`.

### 5.3 Hue separation

Hues (HSL, degrees) of the coloured roles. Each tone is at least 28° from every other; `reward` is 188° from `error` and 152° from `warning`, and its glyph shapes (R-DS-29) identify it as well.

| Role | Light | Dark |
|---|---|---|
| `error` | 3° | 3° |
| `warning` | 39° | 39° |
| `pass` | 147° | 147° |
| `reward` | 191° | 190° |
| `notYet` | 219° | 222° |
| `primary` / `primaryText` / `sketch.new` | 258° / 257° | 256° / 256° |

`primary` and `primaryText` are 105° from `error` the short way round the wheel (258° and 257° vs 3° = 363°), so violet and red never read as one family.

### 5.4 Computed contrast

Computed with the formula of R-DS-10 from the hex values of §5.2. Minimum: 4.5 for text rows, 3 for the others.

| Pair | Min | Light | Dark |
|---|---|---|---|
| `text` / `bg` | 4.5 | 15.81 | 15.69 |
| `text` / `surface` | 4.5 | 16.62 | 14.18 |
| `text` / `surfaceSunken` | 4.5 | 14.17 | 16.51 |
| `textMuted` / `bg` | 4.5 | 6.75 | 8.80 |
| `textMuted` / `surface` | 4.5 | 7.10 | 7.96 |
| `textMuted` / `surfaceSunken` | 4.5 | 6.05 | 9.26 |
| `textMuted` / `passContainer` | 4.5 | 6.10 | 6.76 |
| `textMuted` / `notYetContainer` | 4.5 | 5.99 | 6.88 |
| `textMuted` / `warningContainer` | 4.5 | 6.29 | 6.82 |
| `textMuted` / `errorContainer` | 4.5 | 5.85 | 7.27 |
| `onPrimary` / `primary` | 4.5 | 6.49 | 7.66 |
| `onPrimary` / pressed `primary` | 4.5 | 7.32 | 8.32 |
| `primaryText` / `bg` | 4.5 | 7.53 | 9.24 |
| `primaryText` / `surface` | 4.5 | 7.92 | 8.36 |
| `primaryText` / `surfaceSunken` | 4.5 | 6.75 | 9.72 |
| `pass` / `bg` | 4.5 | 6.01 | 10.59 |
| `pass` / `surface` | 4.5 | 6.32 | 9.57 |
| `onPassContainer` / `passContainer` | 4.5 | 8.33 | 10.49 |
| `notYet` / `bg` | 4.5 | 7.34 | 10.73 |
| `notYet` / `surface` | 4.5 | 7.72 | 9.70 |
| `onNotYetContainer` / `notYetContainer` | 4.5 | 8.88 | 10.42 |
| `warning` / `bg` | 4.5 | 6.78 | 11.12 |
| `warning` / `surface` | 4.5 | 7.13 | 10.05 |
| `onWarningContainer` / `warningContainer` | 4.5 | 8.93 | 10.68 |
| `error` / `bg` | 4.5 | 6.22 | 10.76 |
| `error` / `surface` | 4.5 | 6.54 | 9.73 |
| `onErrorContainer` / `errorContainer` | 4.5 | 7.51 | 11.03 |
| `reward` / `bg` | 4.5 | 6.08 | 10.55 |
| `reward` / `surface` | 4.5 | 6.39 | 9.54 |
| `reward` / `surfaceSunken` | 4.5 | 5.45 | 11.10 |
| `text` / pressed `surface` | 4.5 | 13.10 | 10.16 |
| `textMuted` / pressed `surface` | 4.5 | 5.60 | 5.70 |
| `text` / pressed `bg` (tertiary button) | 4.5 | 12.42 | 11.57 |
| `error` / pressed `surface` (destructive) | 4.5 | 5.15 | 6.97 |
| `textDisabled` / `surfaceSunken` (disabled button) | 3 | 3.61 | 4.28 |
| `textDisabled` / `surface` (disabled menu item, row) | 3 | 4.24 | 3.68 |
| `textDisabled` / `bg` | 3 | 4.03 | 4.07 |
| `primary` / `bg` | 3 | 6.17 | 8.04 |
| `primary` / `surface` | 3 | 6.49 | 7.27 |
| `primary` / `surfaceSunken` (progress fill on track) | 3 | 5.53 | 8.46 |
| `borderControl` / `bg` | 3 | 3.74 | 4.97 |
| `borderControl` / `surface` | 3 | 3.93 | 4.49 |
| `text` (focus ring) / `bg` | 3 | 15.81 | 15.69 |
| `text` (Fit chip outline) / dimmed photo, worst (`#A6A6A6` / `#666666`) | 3 | 6.83 | 4.90 |
| `text` (Fit chip outline) / dimmed photo, best (`#FFFFFF` / `#000000`) | 3 | 16.62 | 17.93 |
| `sketch.new` / `sketch.paper` (= halo) | 3 | 6.49 | 9.00 |
| `sketch.earlier` / `sketch.paper` | 3 | 9.30 | 11.01 |
| `sketch.earlier` / dimmed photo, worst | 3 | 3.82 | 3.53 |
| `sketch.earlier` / dimmed photo, best | 3 | 9.30 | 12.93 |
| `sketch.new` / `surface` (legend) | 3 | 6.49 | 8.36 |
| `sketch.earlier` / `surface` (legend) | 3 | 9.30 | 10.23 |
| `overlay.new` / page grey `#C8C8C8` | 3 | 3.88 | = light |
| `overlay.new` / white page | 3 | 6.49 | = light |
| `overlay.earlier` / page grey `#C8C8C8` | 3 | 3.16 | = light |
| `overlay.earlier` / white page | 3 | 5.29 | = light |
| *For information:* `sketch.new` / dimmed photo, worst, without halo | — | 2.67 | 2.89 |

Luminance check for R-DS-14 item 3: light `sketch.earlier` L = 0.063, below the blended range 0.381…1.000; dark `sketch.earlier` L = 0.596, above the range 0.000…0.133.

**Highlights.** Every required pair passes in both themes. The tightest are `overlay.earlier` on grey paper (3.16), the disabled button label (3.61 light), `sketch.earlier` on the dimmed photo (3.53 dark) and `textDisabled` on a dark surface (3.68). The lowest text pair is `error` on a pressed surface (5.15). The last row shows why new lines need their halo.

## 6. Components

Each component takes roles from §4, never raw values; each has a story in the components catalogue (Storybook, ADR-0002) in both themes and in every state listed (AC-DS-17). Labels are translation keys owned by the screen's spec (R-PR-74); "role" is the accessibility role exposed to TalkBack (AC-DS-18).

| Component | Used on (product.md) | Variants and states | Size | Role and label |
|---|---|---|---|---|
| **Top app bar** | Every screen except S-01, S-02, S-08, S-16 | title, back icon button, optional menu trigger; `surface`, no elevation until content scrolls under it | min height 56 dp; title wraps | title has the header role; back button `product.a11y.back` (§10) |
| **Button** | All screens | Variants: primary (filled `primary`, pill), secondary (outlined `borderControl`, `text` label), tertiary (`text` label only), destructive (`error` label and outline, **always with the delete icon**). States: enabled, pressed, focused (`text` ring, 2 dp), disabled (R-DS-8), busy (small indicator, label kept) | height ≥ 48 dp (primary 56), width ≥ 64 dp; full width for the screen's main action; labels wrap | button; the text label; disabled reason as hint |
| **Icon button** | Back, close, menu, switch camera, Fit | enabled, pressed, focused, disabled | 24 dp icon in a 48 dp target | button; spoken label |
| **Shutter** | S-08 | enabled, pressed, busy | 72 dp circle, original shape | button; `product.a11y.shutter` |
| **Card** | Home progress summary, Continue card, last-result card | static or tappable (whole card one target); pressed; with or without thumbnail | min height 72 dp; padding 16 dp | button when tappable, with one combined label |
| **List row** | S-05, S-06 step list, S-19 entries | default, pressed, disabled (R-DS-8), checking (`product.drawing.checkingLast`), quarantined (no thumbnail, warning text), passed step (pass mark) | min height 56 dp (72 with thumbnail); thumbnail 56 dp, memory-only image (R-PR-13) | button; one combined label (title and state) |
| **Radio option list** | S-11 N options, S-12 paper sizes | unselected (outline ring), selected (ring with filled centre: shape and colour), pressed, focused, disabled | row ≥ 56 dp | radio group of radios; each label the full option text (`gamification.points.option`) |
| **Switch** | S-17 overlay switch | off, on (thumb position plus fill), disabled | 48 dp target | switch; `product.result.overlay` |
| **Segmented control** | S-13 view mode | three options; selected has a filled background **and** a check mark; stacks vertically when labels do not fit at large font sizes | each segment ≥ 48 dp tall | radio group named `product.step.view.label`; one radio per mode |
| **Progress bar** | Home, S-04, S-18 (level) | fill `primary` on `surfaceSunken`; animated only on S-18 (R-DS-25) | 8 dp tall, full width | progress bar; its text value (`gamification.level.progress`) is always shown next to it |
| **Step progress row** | S-13 | per mark: passed (filled `pass` circle with check), current (`primary` ring with centre dot, larger), to do (`borderControl` outline ring); 3 to 10 marks | marks 14 dp (current 18 dp), 8 dp apart; not interactive | one element with `product.a11y.stepProgress` |
| **Score display** | S-17 live and read-only | text only, `headline`, `text` colour (R-DS-4); no gauge, bar or colour coding | — | text |
| **Outcome chip** | S-17, last-result card | passed (check icon, pass container), not yet (curved-arrow icon, not-yet container) | min height 32 dp, non-interactive | text with `evaluation.score.passed` / `.notYet` |
| **Findings list** | S-17 | 0–2 findings or "all good"; neutral bullet glyph, `bodyLarge`; never error colour | — | list of texts |
| **Note** | S-17 notes, S-07 notes, `product.redraw.note` | info (`surfaceSunken`, info icon), warning (warning container, warning icon) | padding 12 dp | text; icon decorative |
| **Banner** | S-01, S-03, S-09, S-13, S-15, S-17 messages | tone by R-DS-9 (warning or error, with its icon); optional action button; stays until the state changes, never auto-dismissed | full width | text announced politely when it appears; action is a button |
| **Dialog** | D-1, D-2, S-22 confirmation, camera explanation, "How was this checked?" | title, body, buttons of equal size and weight; confirm is destructive where it deletes or clears; buttons stack when they do not fit; Cancel is a neutral word (R-PR-70) | max width 560 dp; elevation 2 | dialog with its title; focus moves into it and returns on close |
| **Camera explanation** | S-07, first tap on "Take a photo" (R-CP-56, R-PR-30) | a dialog with `capture.permission.cameraWhy`, a continue button that then opens the system prompt, and Cancel | as dialog | dialog; button keys from `product.md` (§10) |
| **"How was this checked?"** | S-17 (`product.result.howChecked`), S-13 menu (`product.step.howChecked`) | a dialog with `evaluation.score.howChecked` and OK (`product.common.ok`); chosen over an expandable section so S-17's layout stays fixed | as dialog | link-styled button opens it; dialog title is the trigger's text |
| **Menu** | Drawing menu (S-06, S-13) | items with icons; enabled, pressed, **disabled** (`textDisabled`, reason as hint; e.g. while writes are disabled, R-PR-10); an item is **hidden** only when its R-PR-29 "Shown when" condition fails; "Delete drawing" in `error` with the delete icon | item ≥ 48 dp | menu of menu items; trigger label `product.drawing.menu` |
| **Sketch canvas** | S-06, S-10, S-13, S-18, S-17 overlay | modes: sketch on photo, sketch only, photo only (R-PR-38); line groups (R-DS-13); zoom 1–4, pan; draws through `viewTransform` (R-PR-39) | fills the available width; never rotates or mirrors (R-EV-66) | image with `product.a11y.canvas` on S-13 |
| **Legend** | S-13 (and the S-17 overlay) | two rows: a short sample stroke drawn with the group's real style from `lineStyle()` and its label; one row at step 1 (R-PR-37) | sample 24 × 12 dp; text `caption` | texts `product.step.legendNew` / `.legendEarlier`; samples decorative |
| **Fit control** | S-13, S-17 overlay | icon button on a `surface` chip outlined 1 dp in `text` (≥ 3 : 1 on the dimmed photo, §5.4); always enabled; returns to fit in 200 ms (instant under reduced motion) | 48 dp target, top-right corner of the canvas | button; `product.step.fit` |
| **Turn control** | S-15 | secondary button with the turn-clockwise icon and "Turn"; each tap rotates the preview by 90° or 180° (R-CP-18, R-CP-19), 200 ms (instant under reduced motion), and announces `product.a11y.turned` | standard button | button; `product.confirm.turn` |
| **Page preview** | S-15, S-16 | the straightened page, fitted, `border` outline, no crop | fills the width | image, decorative (the screen text explains it) |
| **Tier chip** | S-05, S-06, S-10 | one neutral style for all tiers (`text` on `surfaceSunken`); no traffic-light colours, so "hard" never looks bad | min height 28 dp, non-interactive | text with the tier label (R-CX-10) |
| **Points display** | S-11 options, S-18, S-04 | points glyph (R-DS-29) and the text; `display` only for "+N points" on S-18 | — | text; glyph decorative |
| **Level display** | Home, S-04, S-18 | level glyph, "Level N", progress bar, progress text; level-up line as plain text | — | text; glyph decorative |
| **Streak display** | Home, S-04, S-17, S-18 | glyph shape by state (R-DS-29), the count and the day's line (R-GM-30); a reset is shown in neutral text, never in red | — | text; glyph decorative |
| **Progress indicator** | S-01, S-09, S-13 pending, S-16, busy buttons | running; static under reduced motion (R-DS-26); S-16 uses an original "line drawing itself around a ball" loop | 24 dp (inline) or 64 dp (S-16) | progress bar (indeterminate) with its text |
| **Empty state** | S-03, S-05 | text, primary action, optional small original illustration | centred, max 600 dp | texts; illustration decorative |
| **Page indicator** | S-02 | 4 marks, current one filled and wider | 8 dp marks | decorative unless `product.md` adds a key (§10) |
| **Section header** | S-21, S-20, S-04 | `title` style | — | header |
| **Link** | S-02 page 3, S-21, S-23 | `primaryText`, underlined; opens an in-app screen or the system browser | 48 dp target (padding) | link; hint where the spec gives one (`privacy.screen.policyHint`) |

## 7. Layout patterns required by other specs

**R-DS-31. Step canvas (S-13).** Canvas first, then the legend directly under it, then the step text, then the actions. The view-mode control sits above the canvas; the Fit control in its top-right corner. The canvas keeps the framing of R-PR-36 item 4 (union of the photo and all segments, with a 16 dp margin) and the stroke rules of §4.3. "Scan this step" stays reachable without scrolling at the default font size; at larger sizes the screen scrolls (R-PR-72).

**R-DS-32. Face photo with sketch** (capture §14, R-EV-66). The photo and the sketch share one uniform scale and position (R-PR-36); the dim layer of R-DS-14 covers the photo only, not the margin outside it, which is `sketch.paper`.

**R-DS-33. Confirm screen (S-15)** (capture §14, R-CP-22). The page preview fills the width. While the drawing is `created`, the hint `capture.confirm.turnHint` sits directly above the preview. Under it, a row with "Turn" (secondary) and "Scan again" (tertiary); "Check this step" (primary, full width) at the bottom. On a capture rejection the message replaces the preview as a warning banner and the actions of R-PR-48 follow.

**R-DS-34. Privacy screens** (privacy §13). S-02 page 3 is a single screen of short paragraphs under one headline, with the link at the end; it scrolls at large font sizes. S-21 is one long scrolling page with a section header per section of R-PV-40, `body` text and a line length set by the content width (R-DS-23). S-22 lists what will be removed and what is not touched as two headed lists, then the destructive button; its confirmation is the standard dialog with a destructive confirm and a neutral Cancel (R-PV-41, R-PR-70); while it runs the button shows the busy state with `privacy.deleteAll.working`.

**R-DS-35. Gamification screens** (R-GM-37). S-11's options are a radio option list with each option's full points text; S-18 shows "+N points" in `display`, then the breakdown, the level display and the streak line, in one calm column with no animation beyond the level bar fill; Home's progress summary is one card with the level display and the streak display.

## 8. App icon and name lockup

**R-DS-36. App icon direction** (decided DQ-9; no final art). The mark is the Loomis ball: a circle with its side-plane oval and the crossing centre and brow lines, drawn as lines, with one line in the new-line violet (the current step). It is built from the app's own construction geometry, not from any book plate (C-09), and has no face, eyes or character (R-DS-5). As an Android adaptive icon: a 108 × 108 dp canvas, the mark inside the 66 dp safe zone, a flat `bg`-coloured background, and a monochrome layer for themed icons (Android 13+). Expo's config generates the icon layers. The decision depends on the store and trademark check (R-DS-38).

**R-DS-37. Name lockup.** "Loomisy" set in Lexend SemiBold, sentence case, with the ball mark to its left at cap height. The OFL allows using the font to make a logo image; the art sources file records the font and its licence (OFL 1.1) for the lockup. The lockup is used on S-01, S-23 and the store listing, never with a slogan that calls the app "smart" or "AI" (C-08).

**R-DS-38. Before publishing.** The name and icon go through the store and trademark check of P-13. If the check finds a conflict with the mark, the direction is revised here.

## 9. Implementation guidance

**R-DS-39. Tokens as a typed module.** The tokens live in one TypeScript module that exports both themes (typed so that both define every role), the type scale, spacing, sizes, radii, elevation, motion durations, sketch widths and the contrast pair list of R-DS-12. A `lineStyle(group, role, theme)` function returns colour, width and halo for a line, and is used by the canvas and the legend alike.

**R-DS-40. No raw values in components.** Components read the theme through one hook. Colour literals (hex, `rgb()`, `rgba()`, named colours, including Skia `color` props) and numeric font sizes or heights outside the tokens module fail lint, except an explicit allow-list (AC-DS-8, AC-DS-16).

**R-DS-41. Theme follows the system** (decided DQ-8). The app follows the system's light or dark setting and updates when it changes while the app runs. Expo documents that this needs `userInterfaceStyle: "automatic"` and, on Android, the `expo-system-ui` package; the first UI item confirms this, together with the system bars of R-DS-44. There is no in-app theme setting in v1.

**R-DS-42. No styling library.** ADR-0002 names none, so v1 uses React Native's own style sheets with the theme hook. Adopting a styling or component library needs an ADR first.

**R-DS-43. Fonts and icons.** Lexend is embedded at build time with Expo's font config plugin (Expo's recommended way for Android and iOS), as static instances (R-DS-20). The icon package and its rendering are decided in the first UI item (decided DQ-6), preferring no new native module: an icon font through `expo-font` adds none; SVG components need `react-native-svg`, which is not in ADR-0002; drawing icons with Skia needs one canvas per icon, which is costly in lists. Expo's blog advises moving from `@expo/vector-icons` to per-set packages.

**R-DS-44. System bars and edge-to-edge** (R-PR-78). The status and navigation bars are transparent and the app draws edge to edge; content respects the safe-area insets; the bar icon style (light or dark) follows the active theme; the root background colour behind the app is set through `expo-system-ui` to `bg`, so no white flash shows on start or rotation in the dark theme. Confirmed in the first UI item with R-DS-41.

**R-DS-45. Bundled assets only** (C-07). Fonts, icons and illustrations are bundled at build time and never fetched at runtime: no font service, CDN or remote image URL.

## 10. Requirements on other specs and ADRs

| To | Requirement |
|---|---|
| `product.md` | Keys for: the back icon button's label (e.g. `product.a11y.back`); the camera explanation dialog's continue button (e.g. `product.common.continue`, or reuse `product.common.next`); optionally a spoken S-02 page indicator (e.g. `product.a11y.onboardingPage`, "Page {page} of {pages}"). Without the last one the indicator stays decorative (each page's title is announced). |
| First UI item (architect) | `expo-system-ui`, `userInterfaceStyle: "automatic"` and the system bars (R-DS-41, R-DS-44); the font config plugin with static Lexend instances (R-DS-20, R-DS-43); the icon package (DQ-6); the motion hook and the Android reduce-motion change event on a device (R-DS-26); the Skia colour space for the canvas (R-DS-14). |
| ADR (only if needed) | A styling or component library (R-DS-42); a new native dependency for icons (R-DS-43). |
| Art item (later) | Final app icon, lockup and illustrations to R-DS-29, R-DS-30, R-DS-36, R-DS-37, with the sources file. |

## 11. Traceability of requirements placed on this spec

| Source | Requirement on `design-system.md` | Satisfied by |
|---|---|---|
| 02-product §2.6, P-13 | Tokens, typography, components, 2–3 style proposals; the user picks one | §4, §5, §6, Appendix A, DQ-1 |
| product R-PR-17 | Original Welcome illustration of a Loomis head built from a ball (C-09) | R-DS-30, AC-DS-15 |
| product R-PR-45 | Original Tips illustration: a sheet flat on a darker surface | R-DS-30, AC-DS-15 |
| product R-PR-36 item 6, construction R-OUT-7 | Pixel widths; guide 1 : construction 2 within each group | R-DS-13, R-DS-17, AC-DS-9, AC-DS-10 |
| construction §6 | Construction lines firm, guide lines light | R-DS-13 (weight carries the role) |
| construction §5 | No dashed hidden lines | R-DS-13 (no dashes) |
| product R-PR-37, R-PR-75, AC-PR-17 | New lines differ in colour and a non-colour property; legend | R-DS-13, legend (§6), AC-DS-9 |
| product R-PR-38, PRQ-7 | Sketch on a dimmed photo by default; three modes | R-DS-14, sketch canvas (§6), AC-DS-2, AC-DS-3 |
| product R-PR-39 | "Fit" control for users who cannot pinch | Fit control (§6), R-DS-22, AC-DS-14 |
| product R-PR-10, R-PR-29 | Disabled writes with a reason; menu items shown by condition | R-DS-8, menu (§6), AC-DS-22 |
| product R-PR-40, R-PR-75 | Progress row marks with shape as well as colour | Step progress row (§6), AC-DS-11 |
| product R-PR-47, capture §14, R-CP-18, R-CP-19, R-CP-22 | Confirm screen and its Turn control | R-DS-33, Turn control (§6), AC-DS-13 |
| product R-PR-48, capture R-CP-17 | Capture rejections shown on S-15 | R-DS-9, banner (§6), AC-DS-21 |
| product R-PR-30, capture R-CP-56 | Camera explanation before the system prompt | Camera explanation (§6) |
| product R-PR-49, R-PR-76, AC-PR-49 | Motion respects "remove animations"; static S-16 | R-DS-25, R-DS-26, AC-DS-7 |
| product R-PR-51, R-PR-75 | Outcome as text, not only colour or icon | Outcome chip (§6), R-DS-9, AC-DS-11 |
| product R-PR-52 | Overlay: checked new lines emphasised, earlier faint | R-DS-16, AC-DS-4 |
| product R-PR-56, R-PR-70, gamification R-GM-39 | No screen-blocking celebration, no dark-pattern visuals | R-DS-3, R-DS-35, dialog (§6), AC-DS-19 |
| product R-PR-71, gamification R-GM-40, C-10 | Original streak, level and points visuals; no flame mascot or copied branding | R-DS-5, R-DS-29, AC-DS-19 |
| gamification R-GM-30 | The streak's "today" state, including unknown | R-DS-29, streak display (§6), AC-DS-11 |
| product R-PR-72 | Text scales to the largest system size | R-DS-18, R-DS-19, AC-DS-8 |
| product R-PR-73, AC-PR-46, AC-PR-47 | WCAG AA for every text/background token pair; 48 × 48 dp targets | R-DS-10…R-DS-12, §5.4, R-DS-22, AC-DS-1, AC-DS-5, AC-DS-6 |
| product R-PR-74, AC-PR-50 | Labels and roles for every control | §6 (role column), R-DS-28, AC-DS-18 |
| product R-PR-77, PRQ-4 | Usable layouts on large screens in landscape | R-DS-21, R-DS-23 |
| product R-PR-78 | Edge-to-edge display | R-DS-44, AC-DS-20 |
| product §17 item 3 | New vs earlier styles, stroke widths, Turn control, contrast pairs and targets, original illustrations | R-DS-13, R-DS-17, R-DS-33, §5.4, R-DS-22, R-DS-30 |
| evaluation R-EV-66 | Sketch drawn from `segments`, roll kept, not mirrored, uniform scale, no crop, no rotation | Sketch canvas (§6), R-DS-32 |
| evaluation R-EV-31, C-08 | Score shown as "about", never more precise | R-DS-4, score display (§6), AC-DS-12 |
| evaluation R-EV-46 | Never accuse the user | R-DS-9 (warning tone, not error) |
| gamification R-GM-37 | Layout of the N choice, finish screen and home progress | R-DS-35 |
| privacy §13 | Layout of S-02 page 3, S-21 (long, scrolling, headed sections), S-22 with its dialog | R-DS-34 |
| complexity R-CX-10, CQ-3 | Generic tier labels | Tier chip (§6, neutral style) |
| C-07 | Nothing leaves the phone | R-DS-45, AC-DS-15 |
| C-09 | No Loomis book illustrations; no real faces | R-DS-5, R-DS-30, R-DS-36 |

## 12. Acceptance criteria

"Manual" = checked by hand on a phone or emulator and recorded in the item's `verify.md`. Others are unit, component or static checks.

| ID | Given | When | Then |
|---|---|---|---|
| AC-DS-1 | The tokens module (both themes) and its pair list | unit test | Every pair of §5.4 meets its minimum of R-DS-11, computed with R-DS-10, including the pressed and disabled pairs of R-DS-8; every colour role appears in at least one pair or in the decorative list; the formula is checked against known values (`#767676` on white = 4.54, black on white = 21.00) (covers AC-PR-46) |
| AC-DS-2 | Both themes | unit test | Blending `sketch.scrim` at `sketch.scrimOpacity` over black and over white (source-over, gamma-encoded sRGB, R-DS-14) gives the stated range; `sketch.earlier` meets 3 : 1 against both ends and its luminance lies outside the range; `sketch.new` meets 3 : 1 against `sketch.paper`; both sketch colours meet 3 : 1 against `surface` |
| AC-DS-3 | An offscreen render of the canvas: black and white photo patches under the scrim, with an earlier line and a new line (with halo) across them, both themes | component test reading pixels back; or, if offscreen rendering is not available in the test runner, manual sampling of a device screenshot recorded in `verify.md` | The sampled blended patches match the computed range within ±2 per channel; sampled line and neighbour pixels meet the 3 : 1 of AC-DS-2 |
| AC-DS-4 | The overlay tokens | unit test | `overlay.new` and `overlay.earlier` meet 3 : 1 against `#C8C8C8` and `#FFFFFF`; `overlay.halo` is white; both groups have a halo of the stated width; the dark theme returns the same overlay values as the light theme |
| AC-DS-5 | Every interactive component in the catalogue | component test | Declared `minHeight` and `minWidth` plus `hitSlop` give at least 48 × 48 dp (covers AC-PR-47) |
| AC-DS-6 | Manual: S-03, S-07, S-11, S-13, S-15, S-17, S-18 and a dialog, in both themes, with Android's Accessibility Scanner | scan each screen | No touch-target or text-contrast finding; adjacent targets are at least 8 dp apart (measured on the screenshot) |
| AC-DS-7 | Reduce motion on (fake `AccessibilityInfo`), then turned off while mounted | component tests of the motion hook, the progress indicator, S-16's indicator, the Turn control and the Fit control | With it on: every duration resolves to 0, every Reanimated call receives `ReduceMotion.Always`, no looping animation runs, indicators are static with their text; turning it off is picked up without a restart (`ReduceMotion.Never`). Static check: no `ReduceMotion.System` and no `useReducedMotion` in the source (covers AC-PR-49). Manual: the change event on an Android device |
| AC-DS-8 | The app source | lint rule in `npm run verify` | No `allowFontScaling={false}`, no `maxFontSizeMultiplier`, and no numeric `height` in component styles outside an allow-list (canvas, marks, thumbnails, icons). Manual: AC-PR-45 at the largest font and display size shows no truncated button label and the segmented control stacks |
| AC-DS-9 | `lineStyle` for every group and role, both themes | unit test | min(new widths) ≥ 1.25 × max(earlier widths); within each group construction width = 2 × guide width; new and earlier colours differ; the halo colour equals `sketch.paper`; the plain group has no halo; the legend sample renders through the same `lineStyle()` (covers AC-PR-17's style part) |
| AC-DS-10 | The canvas stroke-width helper | unit test | At zoom 1 and 4 and for two photo sizes, the on-screen stroke and halo widths equal the token values in dp |
| AC-DS-11 | Outcome chip, step progress row, streak display (all three glyph states), segmented control, radio option | component test | Each state differs from the others in a shape, icon or text property, not only in colour (covers AC-PR-48) |
| AC-DS-12 | The score display | component test | Renders the score text only: no progress bar, ring or gauge element, and no colour that depends on the score |
| AC-DS-13 | The Turn control | component test | Label from `product.confirm.turn`, role button, declared size ≥ 48 dp; each tap calls the rotate handler once and announces `product.a11y.turned` |
| AC-DS-14 | The canvas zoomed to 3× and panned | tap Fit; also with reduce motion on | The transform equals `viewTransform` at zoom 1 centred; with reduce motion on it is reached in one frame (no intermediate transform), otherwise within 200 ms |
| AC-DS-15 | The repo and the app source | static check | The Lexend licence file sits next to the font files and no font file or name table contains "RevReading Lexend" unless it is the unmodified upstream file; the Tabler licence is in the notices; every illustration file is listed in the sources file with author, method and licence; no font, icon or image is loaded from a URL (no `http(s)` sources in font or image props, no remote font loading) |
| AC-DS-16 | The app source outside the tokens module and tests | ESLint `no-restricted-syntax` in `npm run verify` | No hex, `rgb()`/`rgba()` or named colour literals in styles, props or Skia `color` props; no numeric `fontSize` |
| AC-DS-17 | The components catalogue | manual review of the stories | Every component of §6 has stories for each listed state in both themes |
| AC-DS-18 | Every component of the catalogue that is interactive or carries text | component test | It exposes the role of §6 and a label taken from a translation key (covers AC-PR-50's component part) |
| AC-DS-19 | The app's screens, icons, glyphs, illustrations and app icon | manual review against R-DS-4, R-DS-5 and R-DS-29, recorded in `verify.md` | No mascot or character; no owl or bird, flame, gem, crown, heart or lives imagery; no yellow-green primary; no orange used for the streak or rewards; no Feather Bold or DIN Next Rounded typefaces; no thick-bottom-edge buttons; no sparkle, wand, brain or robot icon; no confetti or full-screen celebration; the points glyph is a pencil point, not an edit pencil; nothing traced from Loomis's books or real photos |
| AC-DS-20 | Manual: the system theme switched light → dark → light with the app open on S-13 and S-17; app start in the dark theme | — | The app follows each change without a restart; bar icons follow the theme; content clears the system bars; no white flash at start; the S-17 overlay colours stay the same in both themes |
| AC-DS-21 | Banners and messages for each code of R-DS-9 | component test | `capture.storage.full`, `capture.scan.failed` and `capture.storage.unavailable` render in the error tone; S-09, S-15 and S-17 rejections and the other messages render in the warning tone, each with its icon |
| AC-DS-22 | The drawing menu while writes are disabled (R-PR-10), and for a drawing whose R-PR-29 condition fails | component test | While writes are disabled the items show in the disabled state with `product.common.loading` as hint; an item whose "Shown when" condition fails is absent; "Delete drawing" shows the delete icon |

## 13. Decisions (user, 2026-12-01)

| ID | Question | Decision | Rationale |
|---|---|---|---|
| DQ-1 | Which style? (P-13) | **C "Playful"**, with fixes: teal `reward` distinct from `error` and `warning`; darker `textDisabled` and `overlay.earlier`; neutral labels on secondary and tertiary buttons; destructive actions always with the delete icon (§5). A and B kept in Appendix A | The user's choice: more inviting for daily practice, distinctive, no mascot needed |
| DQ-2 | Sketch canvas in the dark theme | **Follows the theme**: dark paper, light lines | A bright canvas in a dark UI glares; the dim layer already differs per theme |
| DQ-3 | Stroke width when zooming | **Fixed in screen dp** (R-DS-17) | Lines stay thin and precise when the user zooms in |
| DQ-4 | Non-colour property for new lines | **Strictly wider new lines** (new 2.5 / 5 dp, earlier 1 / 2 dp); the halo stays only for contrast over the photo (R-DS-13) | Width holds for every role pair; dashes read as hidden lines; opacity is a colour change |
| DQ-5 | Dim level for "sketch on photo" | **65 % white (light), 60 % black (dark)** (R-DS-14) | The face stays visible and earlier lines meet 3 : 1 without halos |
| DQ-6 | Icon package and rendering | **Decided in the first UI item**, preferring no new native module (R-DS-43) | An icon font adds no native module; Skia needs one canvas per icon, costly in lists; SVG needs `react-native-svg` |
| DQ-7 | Sounds and haptics | **None in v1** | Calm tone, nothing to copy by accident (R-PR-71), no setting needed |
| DQ-8 | In-app light/dark override | **None; follow the system** (R-DS-41) | `product.md` lists no such setting |
| DQ-9 | App icon mark | **The Loomis ball** (R-DS-36), subject to the P-13 trademark check | Shows what the app teaches; ties to the level glyph |
| DQ-10 | Font files | **Static instances at 400, 600 and 700 by default; variable fonts only with Expo SDK 58+ and Android 10+** (R-DS-20). The original question (A's two families) is moot, since C uses one family | Static files render the same everywhere; variable support is confirmed before use |

### Open questions

| ID | Question | Raised | Decide before |
|---|---|---|---|
| DQ-11 | Three token values are not set yet: the **shadow (elevation) tokens** for levels 1 and 2 (colour, opacity, offset, blur, Android `elevation`; R-DS-24 gives only the intent), the **dark theme's elevated surface colour** (R-DS-24 says "a lighter surface" but names no value or contrast pairs in §5.4), and the **easing curve** for motion (R-DS-25 says "fast start, gentle end" but gives no curve). LM-004 therefore exports only the elevation levels and the durations (R-DS-39; [LM-004 plan](../cycles/LM-004/plan.md) readings R5, R6) | LM-004 (2026-12-02) | The first UI items that need them, LM-042 onward; the LM-042 plan proposes values and the user approves them here |

## Appendix A. Proposals considered (not normative)

Two other styles were proposed with full token sets and computed contrast (all required pairs passed at the time, under the rules as first written). They are not maintained; they would need re-checking against the revised rules (disabled container, page grey, line widths) if ever revived.

| | A "Sketchbook" | B "Studio" |
|---|---|---|
| Character | Warm paper, graphite, one red-chalk accent; flat surfaces with hairlines | Neutral cool greys, one cobalt accent, the phone's own font |
| Fonts, icons | Fraunces (headings) and Atkinson Hyperlegible Next (OFL 1.1); Phosphor (MIT) | System font; Material Symbols (Apache 2.0) |
| `bg` / `surface` / `text` (light) | `#F7F3EA` / `#FFFDF8` / `#2B2824` | `#F5F6F8` / `#FFFFFF` / `#1B1F24` |
| `bg` / `surface` / `text` (dark) | `#1E1B18` / `#282420` / `#EDE7DC` | `#121417` / `#1C1F24` / `#E8EAED` |
| `primary` = `sketch.new` (light / dark) | `#9A4329` / `#E08A6B` (lines `#F09A7B`) | `#1F5FBF` / `#7EAAF2` (lines `#8DB4F5`) |
| `sketch.earlier` (light / dark) | `#4A4744` / `#C9C2B6` | `#4A4F57` / `#C4C9D0` |
| Key ratios (light / dark) | text/bg 13.25 / 13.93; earlier on dimmed photo 3.58 / 3.25 | text/bg 15.31 / 15.31; earlier on dimmed photo 3.39 / 3.45 |
| Why not chosen | The user preferred C. Also: two font families; `primary` and `error` were warm reds of equal lightness (1.00 : 1) | The user preferred C. Also: least distinctive; looks like any utility app |

## Sources

Paraphrased in this spec's own words; no text or figures copied. Colour values, glyphs, layouts and the style are this spec's own.

- W3C, WCAG 2.1, success criterion 1.4.3 (contrast minimum) and the definitions of relative luminance and contrast ratio: <https://www.w3.org/TR/WCAG21/#contrast-minimum>, <https://www.w3.org/TR/WCAG21/#dfn-relative-luminance>, <https://www.w3.org/TR/WCAG21/#dfn-contrast-ratio>
- W3C, Understanding 1.4.3 (thresholds are not rounded): <https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum>
- W3C, Understanding 1.4.11 (non-text contrast 3 : 1 against adjacent colours; inactive controls exempt): <https://www.w3.org/WAI/WCAG21/Understanding/non-text-contrast>
- Android design, accessibility foundations (4.5 : 1 text, 3 : 1 non-text; large text): <https://developer.android.com/design/ui/mobile/guides/foundations/accessibility>
- Android accessibility help, touch target size (48 × 48 dp, 8 dp apart; padding counts): <https://support.google.com/accessibility/android/answer/7101858>
- Android, adaptive icons (108 dp canvas, 66 dp safe zone, monochrome layer from Android 13): <https://developer.android.com/develop/ui/views/launch/icon_design_adaptive>
- React Native, AccessibilityInfo (reduce-motion query and change event): <https://reactnative.dev/docs/accessibilityinfo>
- Reanimated, accessibility guide and `useReducedMotion` (per-animation `ReduceMotion` values; the hook reflects the setting at app start): <https://docs.swmansion.com/react-native-reanimated/docs/guides/accessibility>, <https://docs.swmansion.com/react-native-reanimated/docs/device/useReducedMotion>
- Expo, fonts (config plugin embeds fonts at build time; variable fonts accepted): <https://docs.expo.dev/develop/user-interface/fonts/>
- Expo, color themes (`userInterfaceStyle`, `expo-system-ui` on Android): <https://docs.expo.dev/develop/user-interface/color-themes/>
- Expo, icons guide and the blog post on moving away from `@expo/vector-icons`: <https://docs.expo.dev/guides/icons/>, <https://expo.dev/blog/moving-away-from-expo-vector-icons>
- SIL Open Font License FAQ (fonts may be used in logos and apps; Reserved Font Names apply to modified versions): <https://openfontlicense.org/ofl-faq/>
- Lexend licence (OFL 1.1, copyright 2018 The Lexend Project Authors, Reserved Font Name "RevReading Lexend"): <https://github.com/googlefonts/lexend/blob/main/OFL.txt>
- Tabler Icons licence (MIT, copyright Paweł Kuna): <https://github.com/tabler/tabler-icons/blob/main/LICENSE>
- Duolingo design guidelines, colour (consulted only to know what to avoid: the green core colour, the owl, the Feather Bold and DIN Next Rounded typefaces): <https://design.duolingo.com/identity/color>
- Fonts and icons of the proposals not chosen (Appendix A): Atkinson Hyperlegible Next <https://fontsource.org/fonts/atkinson-hyperlegible-next/about>, Fraunces <https://fontsource.org/fonts/fraunces/about>, Phosphor <https://github.com/phosphor-icons/core>, Material Symbols <https://developers.google.com/fonts/docs/material_symbols>
