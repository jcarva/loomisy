# 2. Product: Loomisy

## 2.1 What it is

Loomisy teaches people to draw **human heads** with the **Loomis method**: start from a ball, cut the side plane, place the centre and brow lines, divide the face into thirds, then build the jaw and the features. The user picks a photo, the app turns it into a Loomis construction sketch split into steps, and the user draws it on paper one step at a time. Each step is checked from a photo of the drawing. Points, levels and a daily streak keep the user practising.

## 2.2 Core flow

1. **Pick a photo** (camera or gallery). The app checks it has one clear face at a supported angle (P-02).
2. **Rate the complexity.** The head's turn, tilt and sideways lean give the drawing its base points (P-05). The rating is computed from the fitted construction of step 3 (see [domain-complexity.md](specs/domain-complexity.md)).
3. **Generate the Loomis sketch.** On-device face landmarks give the head's position and angle; the app fits the Loomis construction to them and draws it (P-16).
4. **Choose the number of steps** (3–10, default 6, P-04). The app merges or splits the natural Loomis stages to match.
5. **Draw each step** on paper and photograph it. The app straightens the photo, keeps the pencil lines, lines them up with the step's target, and scores the **new** lines from 0 to 100 %, with a short explanation (for example "brow line too high").
6. **Pass at 70 % or more** to unlock the next step. Retries are unlimited (P-03).
7. **Finish the drawing** to earn its points; points raise the user's level, and drawing on consecutive days keeps the streak (P-06).

## 2.3 v1 decisions (confirmed by the user, 2026-11-30)

| ID | Topic | Decision |
|---|---|---|
| P-01 | Subject | **Human heads only.** Bodies (Loomis mannequin) later. Other subjects out of scope. |
| P-02 | Head angles | Front to three-quarter view: about **45° turn, 20° tilt**. Other photos are rejected with a friendly message. Harder angles can become advanced levels later. |
| P-03 | Retries | **Unlimited, full points.** Retry counts are kept for statistics. |
| P-04 | Number of steps | **3 to 10, default 6.** |
| P-05 | Points | Base points from complexity × a step multiplier (fewer steps = higher multiplier). Exact values in the gamification spec. |
| P-06 | Game mechanics | **Points, levels, daily streak.** No badges, hearts or leaderboards in v1. |
| P-07 | Accounts and backend | **None.** Everything runs and is stored on the phone ([ADR-0003](adr/0003-on-device-processing.md)). |
| P-08 | Platforms | **Android first**; iOS stays buildable in CI and ships later. |
| P-09 | Languages | **English only**, with every text in translation files from day one. |
| P-10 | Audience | **13 and up.** Not designed for or marketed to children. |
| P-11 | Test faces | **Generated faces** of people who don't exist, from a source whose licence allows redistribution, recorded per file. |
| P-12 | Calibration drawings | The user draws **3–5 heads** step by step once the sketch generator works; they tune the 70 % mark and become tests. |
| P-13 | Name and look | **Loomisy** is final. The design-system spec proposes 2–3 styles; the user picks one. Store and trademark check before publishing. |
| P-14 | Repo and identity | **`jcarva/loomisy`**, public. The user's global git identity, commits signed with `~/.ssh/id_ed25519`. |
| P-15 | Cloud builds and licence | **Free Expo account** for EAS builds, its token only in GitHub secrets (set up at the CI step). **MIT** licence. |
| P-16 | Loomis knowledge | The analyst researches the method and writes the construction spec with original diagrams; the **user approves it section by section**. |

## 2.4 Known hard problems

| Problem | Why it is hard | Where it is handled |
|---|---|---|
| Fitting the construction to a face | The Loomis ball, plane and lines must follow the head's 3D angle, not only the 2D landmarks | `domain-construction` spec, property tests |
| Photos of paper | Angle, shadow, scale and offset vary; aligning too freely can hide real proportion errors | `capture` and `domain-evaluation` specs |
| Scoring only the new lines | Each photo holds all earlier steps too | `domain-evaluation` spec |
| Meaning of "70 %" | Needs real drawings to calibrate (P-12) | Calibration item after the generator works |
| Cheating | Tracing the screen or photographing a printout | `domain-evaluation` spec: detect what is cheap to detect; not a v1 blocker |

## 2.5 Out of scope for v1

Bodies and other subjects; profile and extreme angles; accounts, sync and leaderboards; badges and hearts; other languages; drawing directly on the screen; publishing to the iOS App Store.

## 2.6 Spec areas

Written through `/spec`, one file each in `docs/specs/`, each approved by the user:

| Spec | Covers |
|---|---|
| `product.md` | Users, flow, screens, v1 scope |
| `domain-construction.md` | The Loomis construction: stages, proportions, how it follows head angle; how stages map to 3–10 steps |
| `domain-complexity.md` | Complexity factors and base points |
| `domain-evaluation.md` | Photo clean-up, alignment, line matching, the 0–100 % score and its explanation, pass mark |
| `capture.md` | Camera and gallery, paper detection, permissions, what is stored and for how long |
| `gamification.md` | Points, multipliers, levels, streak rules (time zones, missed days) |
| `privacy.md` | What stays on the phone, deletion, store privacy labels, age rating |
| `design-system.md` | Tokens, typography, components, the 2–3 style proposals |
