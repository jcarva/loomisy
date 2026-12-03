# Spec: domain-evaluation (checking a step from a photo of the paper drawing)

> Status: **approved by the user, 2026-12-01.** All sections approved; open questions decided (§20). Rules are final; numeric constants are provisional until the real-paper spike and calibration (§19). Revised twice after the architect's review before approval. Amended 2026-12-01 (placement output for the result overlay, approved with product.md). Amended 2026-12-02 (wide marks: R-EV-11 wording and AC-EV-25 (b) and (c) match what disc reconstruction can do, decided by the user in LM-024; the AC-EV-25 (c) joint zone was then narrowed to a disc after review, at the user's decision; the input size check of §5 and a distance-transform reference were added).

Related: [02-product.md](../02-product.md) (§2.2 steps 5–6, §2.4, P-02, P-03, P-04, P-12), [domain-construction.md](domain-construction.md) (approved 2026-12-01; R-STEP-2, R-ST-5, R-OUT-1…10), [gamification.md](gamification.md) (approved 2026-12-01; R-GM-8, R-GM-9, R-GM-13, R-GM-26, R-GM-28), [domain-complexity.md](domain-complexity.md) (approved 2026-12-01), [ADR-0002](../adr/0002-expo-managed-workflow.md), [ADR-0003](../adr/0003-on-device-processing.md), constraints C-07, C-08, C-09, C-12 in [01-context.md](../01-context.md). Camera, paper detection and storage belong to `capture.md` (not written yet); §15 lists what this spec needs from it and from other specs.

## 1. Purpose

After each step the user photographs the paper. The app checks the **new** lines of that step against the step's target and gives:

- a **line-match score** from 0 to 100 %;
- **pass or not yet**, against the pass mark (70 % by default, P-12);
- a **short explanation** naming at most two lines that were missed or are off, in plain words ("brow line looks too high").

This spec covers everything from the **rectified page image** onward: ink extraction, alignment to the target, isolating the new lines, matching, the score, the pass mark and its calibration, failure messages, determinism, performance and tests.

The checker is **rule-based**: fixed geometric rules over pixels and the construction's lines. No machine-learning model is used in this spec. It is never called "AI", "smart" or "intelligent" (C-08).

## 2. Scope

**In scope (v1):**
- One rectified page per attempt, holding one head drawing in graphite pencil or dark pen on light plain paper.
- Every step of every N (3–10) and every pose the construction accepts.
- Retries: unlimited (P-03); each attempt is checked on its own.
- Rejections with a reason when a photo cannot be checked.

**Out of scope (v1):** see §18. In short: the camera, paper detection, perspective correction and storage (`capture.md`); judging style, line quality or shading; lined or coloured paper (EQ-11); detecting cheating beyond what §12 lists.

## 3. Where evaluation sits, and its frames

```
capture.md                              this spec (pure, on the phone)
──────────────────────────              ──────────────────────────────────────────────────────────
camera ─► paper found ─► rectified ─►   ink map ─► frame ─► new ink ─► match ─► score + explanation
          (corners,      page image     (§5)       (§6)     (§7)       (§8)     (§8, §11)
          paper size)    + metadata                  ▲
                                                     │ step 1: the drawn ball
                                                     │ step k ≥ 2: the stored reference (all earlier accepted ink)
construction: lines, steps, frame (R-OUT-1…6) ───────┘
```

**R-EV-1. Boundary.** Evaluation starts from the rectified page delivered by capture (R-EV-55). It never reads the camera, files, the network or the clock. Everything it needs is passed in (R-EV-53).

**R-EV-2. Consumed construction outputs, by name.** Evaluation reads only:
- `model.frame` = { c, r, roll } (R-OUT-2): c and r build the sketch frame; roll is used for direction words (R-EV-42);
- `lines[*]` with `id`, `stageId`, `role`, `nameKey`, `closed`, `segments` (R-OUT-3);
- the step list from `planSteps` with `stageIds`, `newLineIds` and `targetLineIds` (R-OUT-6, R-STEP-2);
- the design coincidences of R-ST-5, handled geometrically (R-EV-22).

**R-EV-3. Frames.** Four coordinate frames are used:

| Frame | Definition | Used for |
|---|---|---|
| **Sketch** | `q = (p − c) / r` for every point p of `segments`: ball radii, origin at the ball centre, y down, **roll kept** (the user copies the sketch as shown on screen, R-EV-66). Not mirrored (construction OQ-11). | Targets |
| **Drawing (D)** | Origin at the drawn ball's centre, unit = the drawn ball's radius, axes = the page's axes at step 1, y down | Stored reference ink (R-EV-18) |
| **Page** | Pixels of the current rectified page | Ink |
| **Head** | The sketch frame turned by roll: `rotCCW(roll)(q)` (as `segmentsHead`, construction R-OUT-3) | Direction words only (R-EV-42) |

Two transforms link them:
- **H_k** (drawing → page of photo k): a similarity with centre C_k, scale R_k (the drawn ball radius in this photo's pixels) and page rotation φ_k. Found by the ball fit at step 1 (R-EV-14) and by registration later (R-EV-17).
- **δ** (sketch → drawing): a rotation about the origin, the **head lean**. It is 0 until fitted once (R-EV-16).

A target point q is placed on the page at `H_k(rot(δ) · q)`. Distances are in units of R_k ("R" below), so tolerances do not depend on resolution or on drawing size.

## 4. Pipeline overview

| # | Stage | What it does | Section |
|---|---|---|---|
| 1 | Ink extraction | Rectified page → ink map, pruned skeleton, distance fields; paper grain, shadows, specks and wide marks removed | §5 |
| 2 | Quality checks | Contrast, glare, smudges | §10 |
| 3 | Frame | H_k from the ball (step 1) or from the stored reference (later); δ once | §6 |
| 4 | New ink | Ink added since the earlier accepted photos | §7 |
| 5 | Match | For each new target line: how much of it has its own ink nearby, and how far off | §7, §8 |
| 6 | Score, pass | 0–100 % from line coverage and extra marks; pass at the mark | §8, §9 |
| 7 | Explanation | Up to two findings in plain words, plus notes | §11 |

## 5. Ink extraction (pencil lines on paper)

### 5.1 Approaches compared

| Approach | How it works (own words) | Strengths | Weaknesses for this use |
|---|---|---|---|
| Global threshold (for example Otsu) | One grey level splits ink from paper for the whole image | Simplest, fastest | Fails under uneven light and shadows, which phone photos of paper always have |
| **Background flat-field, then threshold** | Estimate the paper's brightness at every point with a large window that ignores thin dark strokes (a running maximum, then smoothing), divide by it, then threshold the darkness that remains | Removes light gradients and soft shadows; one threshold then works across the page; O(1) per pixel with running max filters (van Herk; Gil and Werman); easy to do in integers | A hard-edged shadow leaves a false dark band along its edge (removed as a wide mark, R-EV-11) |
| Local adaptive threshold (Bradley and Roth; Sauvola and Pietikäinen) | Compare each pixel with the mean (Bradley–Roth) or mean and spread (Sauvola) of its neighbourhood, in constant time with integral images | Well tested on documents; robust to uneven light | Light guide lines inside dense areas can drop out; window size must suit stroke size |
| Edge detection (for example Canny) | Find intensity edges | Mature; its two-threshold "hysteresis" idea keeps weak edges connected to strong ones | A pencil stroke has two edges, so every line is found twice |
| Learned sketch clean-up (for example Simo-Serra et al., 2016) | A neural network turns a rough sketch into clean lines | Very clean output | A machine-learning model (changes the honest-wording story, C-08), heavy on a phone, and it may straighten or invent the lines it should judge |

**R-EV-4. Chosen approach.** Flat-field normalisation, then a **two-level (hysteresis) threshold** (Canny's idea applied to normalised darkness, this spec's choice). Three derived maps are used:
- the **skeleton** (one-pixel centre lines, Zhang–Suen thinning, then spur pruning): ink positions and ink *length*, so a thick stroke is not counted as more marks than a thin one;
- the **outer distance field** (each pixel → nearest skeleton pixel; exact Euclidean transform in linear time, Felzenszwalb and Huttenlocher): ball search, registration, coverage;
- the **inner distance field** (each ink pixel → nearest paper pixel): stroke width (R-EV-11).

*Tuning option (not v1 default):* thresholds taken fully from the page's darkness histogram, beyond the noise floor of R-EV-8. The spike (§19) decides whether the floor-plus-noise rule holds across real pages.

### 5.2 Rules

**Input size.** Ink extraction accepts only a page of integer size with a long side of at most 1600 px (R-EV-55) and a short side of at least 100 px. A larger or smaller page is a programming error and throws, as for invalid input to `evaluateStep` (R-EV-53).

**R-EV-5. Integer reference pipeline.** Stages R-EV-6 to R-EV-11 are defined in integer arithmetic so every CPU implementation can match bit for bit (R-EV-52):
- window sums are integers; a mean is `floor((sum + n/2) / n)`;
- windows at the image edge use **replicate padding** (the nearest edge pixel is repeated);
- darkness and thresholds are per-mille integers, and tests are integer comparisons (R-EV-8);
- squared Euclidean distances are integers.

**R-EV-6. Luma.** `Y = (77·R + 150·G + 29·B + 128) >> 8` (BT.601 weights in 8-bit fixed point). Alpha is ignored.

**R-EV-7. Border.** A border of `BORDER_FRAC` × the page's short side on every edge is ignored (paper edge, punch holes near the edge, edge shadow).

**R-EV-8. Background and ink.**
- Window side W = the odd integer nearest to `BG_WINDOW_FRAC` × short side.
- Background `B` = the integer box mean of Y over `PREBLUR` × `PREBLUR` (so single grain pixels do not set the maximum), then the running maximum over W × W, then the integer box mean over W × W.
- **Paper noise.** Darkness per mille `D_pm = max(0, 1000 − floor(1000·Y / max(B, 1)))`. `σ_pm` = floor((1483 · MAD + 500) / 1000), where MAD is the median absolute deviation of D_pm from its median over the interior (the robust estimate of a standard deviation; ink is a small minority of pixels, so it barely moves the median). The real-paper spike (§19) measures typical σ.
- **Thresholds per page:** `T_LOW = max(INK_T_LOW_PM, NOISE_K · σ_pm)` and `T_HIGH = max(INK_T_HIGH_PM, T_LOW + 20)`. *Why `NOISE_K` = 3:* for roughly normal grain, about 0.1 % of paper pixels pass 3σ, and they only count when they join a strong pixel in a component larger than a speck; a higher k would start to lose light guide lines on grainy paper.
- A pixel is **strong** when `D_pm ≥ T_HIGH` and **weak** when `D_pm ≥ T_LOW` (darkness ≥ 0.10 and ≥ 0.05 on clean paper).
- **Ink** = the pixels of every 8-connected component of weak pixels that contains at least one strong pixel.
- Components whose bounding box is smaller than `SPECK_FRAC` × short side in both directions are dropped (specks, paper fibres).

**R-EV-9. Skeleton.** Zhang–Suen thinning of the ink map, then one pass of spur pruning: every branch from an end point to a junction that is shorter than `SPUR_FRAC` × short side is removed (thinning leaves such spurs on stroke edges, and they would look like extra marks or new ink).

**R-EV-10. Paper level and glare.** Paper level = the median of B inside the border. Clipped share = the share of interior pixels with Y ≥ `CLIP_LEVEL`. Both feed check 1 of R-EV-37.

**R-EV-11. Wide marks.** Solid shading, smudges, hard shadow edges and punch holes are not lines.
- Width at a skeleton pixel s = `2 · inner(s) − 1` px, where inner(s) is the inner distance (R-EV-4).
- The page's median stroke width w_med = the median width over all interior skeleton pixels.
- A skeleton pixel is **wide** when its width > max(`WIDE_REL` · w_med, `WIDE_FLOOR_FRAC` × short side). The test is per skeleton pixel, so a thin stroke that touches a shaded patch keeps its thin part. A stroke that joins two marks keeps its thin part, and the marks it joins keep theirs; only the removed pixels of the wide part may shift (AC-EV-25).
- Removed: every wide skeleton pixel, and every ink pixel inside the disc of radius inner(s) around a wide skeleton pixel s (the shape the wide part reconstructs). `wideArea` = the number of removed ink pixels.
- Discs cannot reach the corners of a solid patch, so a patch's corners can stay as ink. Later stages see them as short marks; LM-058 checks the effect on real paper.
- Because the threshold follows w_med, a drawing done entirely in thick strokes (for example a 3 mm marker) is kept.

**R-EV-12. Outputs of this stage.** Ink map, skeleton, the outer distance field with its nearest-point index over the **whole page** (needed by the ball search, R-EV-14, and by registration, R-EV-17, which can land anywhere on the page), w_med, `wideArea`, paper level and clipped share.

## 6. Alignment: where the head sits on the page

### 6.1 Why only a similarity transform, anchored on the ball and the centre line

The target is defined in ball radii from the ball centre (R-EV-3). The Loomis method works the same way: the ball sets the size and position of everything else, and the centre line sets the head's axis (construction R-OUT-5 names `ball.outline`, `centre.ball` and `centre.face` as the alignment anchors). So the **only** free parameters are those the user cannot be wrong about, or a small, bounded lean:

| Parameter | Fixed by | Why |
|---|---|---|
| Centre C, scale R | The drawn ball (step 1) | A ball of any size, anywhere on the page, is right (above a minimum size, R-EV-15) |
| Page rotation φ | 0 at step 1; then registration | Undoes how the sheet lies in each photo; uses the user's own earlier strokes only |
| Head lean δ | Fitted once on the centre lines, within ±`ROT_FREE`; provisional per attempt on the side plane before that (R-EV-16) | The paper may lie crooked; a small lean is tolerated |

**Not allowed:** non-uniform scale, shear, perspective or local warping. Each could stretch the drawing until a brow line drawn too high, or a chin too long, lines up with the target, hiding exactly the proportion errors the user is learning to fix (product §2.4). Perspective is removed **before** evaluation, from the paper's edges and its known size (capture, R-EV-55), never from the drawing.

**R-EV-13. One drawing frame per drawing.** The drawing frame D is set by the ball at step 1 and never re-fitted. Lines of later steps never move it, so they cannot hide their own errors.

### 6.2 Step 1: the ball

**R-EV-14. Ball fit.** At step 1, H_1 has φ_1 = 0, and C_1 and R_1 are the circle that covers the most ink length:
- search: coarse to fine on the outer distance field (1/8 resolution, then 1/2, then full), over centres on the page and radii from `R_SEARCH_MIN_FRAC` × short side to half the short side. Hough-style voting may replace the coarse levels if it yields the same final circle on the fixture set;
- a candidate's value = the number of points, sampled every 1 px along the circle, with skeleton within `TAU_IN` × its radius. Counting covered length, not the covered fraction, makes the outer ball win over the smaller side oval drawn inside it (N = 3–7 draw both at step 1);
- the best candidate is refined by trimmed least squares (algebraic circle fit, then `FIT_ITER` geometric iterations) over skeleton pixels within `TAU_OUT` × the radius;
- ties go to the larger radius, then the smaller y, then the smaller x.

The ball is then scored like any other line (§8). Because the frame comes from the ball, its score measures only how round and closed it is.

**R-EV-15. Ball found, big enough.** The ball is **not found** when fewer than `BALL_MIN_IN` of the refined circle's samples have skeleton within `TAU_IN` · R (a hard in-band share, not the soft coverage). It is **too small** when R < `R_MIN_FRAC` × short side.

### 6.3 Head lean

**R-EV-16. Head lean δ.** Every δ fit picks the value in [−`ROT_FREE`, +`ROT_FREE`], on a grid of `ROT_STEP`, that gives the highest weighted coverage of the named anchor lines, with H_k fixed (the ball centre does not move). Ties go to the smallest |δ|, then to the negative value. If no anchor line is checked (R-EV-23), the fit gives 0.
- **Centre-line step** (the first step whose stages include S3: step 1 for N = 3–4, step 2 for N = 5–7, step 3 for N = 8–10): anchors `centre.ball` and `centre.face` (construction R-OUT-5). When this step passes, δ is stored in the reference and fixed for the rest of the drawing.
- **Steps before it** that hold S2 (step 1 for N = 5–7, step 2 for N = 8–10): a **provisional** δ is fitted per attempt, with anchors `side.oval.*` and `side.earLine.*`. It is used only to score that attempt; it is never stored or carried.
- A step holding only the ball needs no δ (a circle has no direction).
- *What ±5° implies:* a lean of up to 5° between the drawing and the on-screen sketch is absorbed, provisionally on the side plane and then for good on the centre lines. A larger lean costs points on lines far from the ball centre: at 2 R from it, each extra degree moves a line by about 0.035 R. So a 7° lean leaves 2° (about 0.07 R at 2 R) and still passes (AC-EV-10); a 15° lean leaves 10° and fails (AC-EV-11). Decided in EQ-4.

### 6.4 Steps k ≥ 2: registration against the stored reference

**R-EV-17. Registration.** For step k ≥ 2, evaluation receives the **reference** (R-EV-18). It finds H_k, the similarity that maps the reference points (drawing frame) onto the current skeleton.
- **Cost:** the mean outer-distance value at the mapped reference points, over the best `REG_TRIM` share of them (a rank-based partial match, after Huttenlocher et al.), so erased lines and newly added lines do not pull the fit. This is chamfer matching (Barrow et al.), coarse to fine as in Borgefors.
- **Seeds:** H_{k−1} (stored in the reference) with an extra page rotation of 0° and of 180°. 90° and 270° are tried only if the page's width and height are swapped relative to the stored page size.
- **Search** around each seed: translation within ±`REG_SHIFT_MAX` of the page's width and height, scale within [`REG_SCALE_MIN`, `REG_SCALE_MAX`], rotation within ±`REG_ROT_MAX`; on the distance field at 1/8, then 1/2 resolution; then `REG_ITER` closest-point iterations at full resolution, each a least-squares similarity fit (Umeyama).
- **Seed choice:** the 0° result is kept unless another seed's cost is below (1 − `SEED_MARGIN`) × the 0° cost.
- **Success:** at least `REG_MIN_MATCH` of the reference points lie within `REG_TOL` · R of the current skeleton.
- δ is unchanged by registration: H_k carries the page's rotation, δ the head's lean.

*Why this cannot hide errors:* H_k is fitted to the user's **own earlier strokes** on the same sheet, so it only undoes how the page lies in the photo. New lines play no part beyond the trimmed share.

**R-EV-18. The reference (against drift).** When a step passes, its skeleton points inside the head region (R-EV-28) are mapped into the drawing frame with H_k and **added** to the reference, so the reference is the union of all accepted photos' ink. Points are stored on a grid of `REF_GRID` R (one point per occupied cell, at the cell centre). Each step registers against this union, not only against the last photo, so small errors do not add up from step to step (AC-EV-15). The reference also stores δ and whether it is fixed, H_k (the next seed), the page size and paper size (R-EV-55), the drawn-ahead line IDs (R-EV-40), `EVALUATION_VERSION` and a schema version.

**R-EV-19. Retries.** Every retry of step k registers against the same reference. The reference changes only when a step passes.

## 7. Isolating the new lines, and whose ink is whose

### 7.1 Options compared

| Option | How | Strengths | Weaknesses |
|---|---|---|---|
| A. Mask the earlier target | Ignore ink near the target lines of steps 1..k−1 | Needs no stored ink | Ignores new lines that cross or touch earlier lines; counts the user's own earlier *wrong* strokes as new |
| B. Difference against the earlier accepted ink | New ink = current ink not explained by the registered reference | Uses what is really on the paper; old mistakes stay old | A new stroke drawn over an old stroke is invisible |
| **C. B, plus skipping what cannot be seen** | B for the ink; target samples that fall on earlier lines (by design or by the user's drawing) or off the page are skipped | Fixes B's blind spot | Slightly more rules |

**R-EV-20. Chosen: C.**

### 7.2 Rules

**R-EV-21. New ink.** At step 1, all skeleton pixels are new. At step k ≥ 2, a skeleton pixel is **new** when its distance to the mapped reference points is > `NEW_SEP`, where `NEW_SEP` = max(`NEW_SEP_R` · R, `NEW_SEP_PX`) px. The pixel floor keeps skeleton jitter between photos from looking like new ink on small drawings.

**R-EV-22. Skipped target samples.** A sample of a new target line (R-EV-23) is **skipped**, that is left out of coverage, `found` and offsets, in numerator and denominator alike, when:
- **shared:** it lies within `SHARE_SEP` = `NEW_SEP` + `TAU_IN` · R of a target line of an **earlier step** (the design coincidences of R-ST-5, for example the front edge of an ear on `side.earLine`). The margin is wider than the new-ink margin so a slightly offset earlier stroke still hides the shared part;
- **occluded:** it lies within `NEW_SEP` of the mapped reference points (the user's own earlier ink lies there, wherever it was drawn). Not applied to drawn-ahead lines (R-EV-40);
- **off page:** it falls outside the page interior (R-EV-7).

**R-EV-23. Target sampling and checked lines.** Each new target line is resampled in the sketch frame at an arc-length spacing of `SAMPLE_STEP`, end points included, per polyline of `segments`. A line is **checked** only when its non-skipped length is ≥ `MIN_LINE_LEN` **and** at most `SKIP_MAX` of its non-shared samples are occluded or off page. `SKIP_MAX` applies only to those user-caused skips: samples shared by design just shrink the line, which stays checked while its remaining length is ≥ `MIN_LINE_LEN`. Other lines are listed in `notChecked` with no weight. *Examples:* at yaw = 0, `browLine.side.{l,r}` project to a point, so they are not checked; each ear loses its front edge to `side.earLine` but keeps well over `MIN_LINE_LEN` (about 0.64 R at yaw 0), so it stays checked (AC-EV-32); `nose.base` lies largely along `noseLine.face` and may drop below `MIN_LINE_LEN`, while `mouth.line` keeps the step checked (AC-EV-48).

**R-EV-24. Ink attribution.** Each new-ink skeleton pixel is attributed to the **nearest checked new line** of the step, if that line is within `SEARCH` · R; ties go to the line whose stage comes first, then to the line listed first in `lines`. A line's coverage, `found` and offsets use **only its own attributed ink**, with one exception:
- **Same-step coincidence:** a sample of line ℓ that lies within `TAU_IN` of another checked new line of the **same step** takes credit (and offsets) from ink attributed to either line, because one stroke there legitimately draws both. Examples: at yaw = 0, `side.oval.s` and `side.earLine.s` (the oval is a thin sliver around the ear line); at pitch = 0, `noseLine.face` and the front of `noseLine.ball`; `browLine.ball` where it crosses `centre.ball` and `centre.face` (AC-EV-47).

*Why nearest-line attribution rather than a direction check:* it is deterministic, needs no tangent estimate on noisy skeletons, and stops one line's ink from covering a neighbour (for example the ball's ink covering the front of the side oval at large yaw, AC-EV-39). Coincidences with **earlier** steps are handled by R-EV-22.

## 8. Matching and the score

### 8.1 Tolerance in physical terms

All distances are in units of R, the drawn ball radius. For a typical pencil ball of 4 cm radius (a pencil line is about 0.5–1 mm wide):

| Constant | Value | At R = 4 cm | Meaning |
|---|---|---|---|
| `TAU_IN` | 0.06 R | 2.4 mm | Ink centre lines within this distance are fully **on the line** |
| `TAU_OUT` | 0.15 R | 6 mm | Beyond this, ink earns nothing; between, credit falls linearly |
| `SEARCH` | 0.40 R | 16 mm | Ink this close is attributed to the line as the user's attempt at it (R-EV-24, R-EV-42) |

*Reasoning for the starting values (this spec's own):* one third of the face is about 0.67 R (construction R-MOD-1). An error of 0.06 R is under a tenth of a third and hard to see by eye; at 0.15 R (over a fifth of a third) a brow line looks clearly misplaced. The soft band between them avoids a cliff where a fraction of a millimetre decides pass or fail, and it absorbs rectification error. Tuned in calibration (§9, EQ-3).

**R-EV-25. Credit and coverage.** For a non-skipped target sample, d = distance (in R) to the nearest skeleton pixel attributed to its line (∞ if none):

`credit(d) = 1 if d ≤ TAU_IN; 0 if d ≥ TAU_OUT; else (TAU_OUT − d) / (TAU_OUT − TAU_IN)`.

The **coverage** c_ℓ of a checked line is the mean credit over its non-skipped samples, in [0, 1].

### 8.2 The score

**R-EV-26. Line weights.** Each checked line has weight w_ℓ = 2 for role `construction` and 1 for `guide` (the stroke weights of construction R-OUT-7). Every line counts once, whatever its length (EQ-2). *Why not by length:* the ball would dominate step 1, and its coverage is near-certain because the frame comes from it; a step could then pass with its side oval missing.

**R-EV-27. Recall.** `Rc = Σ w_ℓ · c_ℓ / Σ w_ℓ` over the checked new lines. Σ w_ℓ = 0 never reaches this rule: it is rejected as `LINES_HIDDEN` (R-EV-37 check 6).

**R-EV-28. Extra marks (precision).** The **head region** is the bounding box of every line of every stage (the whole construction) in the sketch frame, grown by `HEAD_MARGIN` and placed on the page. Ink outside it is ignored (notes, a signature, other sketches). For each new-ink skeleton pixel inside it, take its distance to the nearest target line of steps 1..k (redrawing an earlier line is not an extra mark) and the credit function. `Pr` = the mean credit, in [0, 1]; `Pr` = 1 when there is no new ink in the head region.

**R-EV-29. Score.** `S = 100 · Rc · (1 − EXTRA_PENALTY · (1 − Pr))`, then `score = floor(S + 0.5 + EPS)`, an integer in 0–100.

With `EXTRA_PENALTY` = 0.5, extra marks can cost at most half the score: drawing everything asked matters more than a clean page, because Loomis practice uses light searching strokes. Scribbling is stopped by `TOO_MANY_MARKS` (R-EV-37) and the precision term. Decided in EQ-1.

**R-EV-30. Pass.** `passed = score ≥ PASS_MARK`, comparing the **integer** score. With `PASS_MARK` = 70 (product §2.2) this means S ≥ 69.5 passes.

**R-EV-31. Displayed score.** The UI shows `displayScore = 5 · floor(score / 5)` as "about {displayScore} %". Rounding down to a multiple of 5 keeps the number from looking more precise than it is (C-08) and never shows a failing score as 70 or more, as long as `PASS_MARK` is a multiple of 5 (R-EV-33). The exact `score` is stored for statistics and calibration (EQ-6).

**R-EV-32. Points do not depend on the score.** A pass is a pass (gamification R-GM-13). The score never changes points, levels or the streak.

### 8.3 Worked examples (exact)

With the provisional constants (§17.2): `TAU_IN` 0.06, `TAU_OUT` 0.15, `EXTRA_PENALTY` 0.5, `PASS_MARK` 70.

**Credit:** d = 0.06 → 1; d = 0.105 → 0.5; d = 0.087 → (0.15 − 0.087) / 0.09 = 0.7; d = 0.15 → 0.

| # | Step | Checked new lines (weight: coverage) | Rc | Pr | S | score | shown | passed |
|---|---|---|---|---|---|---|---|---|
| E1 | N = 6, step 1, yaw 20° | `ball.outline` (2: 0.98), near `side.oval` (2: 0.60), near `side.earLine` (1: 1.0) | 4.16 / 5 = 0.832 | 0.95 | 83.2 · 0.975 = 81.12 | 81 | 80 | yes |
| E2 | N = 6, step 2, yaw 0° (`browLine.side.*` not checked) | `centre.ball` (1: 1.0), `centre.face` (1: 1.0), `browLine.ball` (1: 0) | 2/3 | 0.90 | 66.67 · 0.95 = 63.33 | 63 | 60 | no |
| E3 | N = 10, step 6 (chin) | `chin.line` (2: 0.75) | 0.75 | 0.84 | 75 · 0.92 = 69.0 | 69 | 65 | no |
| E4 | N = 6, step 4, yaw 30° (far jaw and far ear hidden) | near `jaw` (2: 0.9), near `ear` (2: 0.5) | 2.8 / 4 = 0.70 | 1.0 | 70.0 | 70 | 70 | yes |
| E5 | Same as E4 | near `jaw` (2: 1.0), near `ear` (2: 1.0) | 1.0 | 0.40 | 100 · 0.70 = 70.0 | 70 | 70 | yes |

E2 shows why lines count once each: the main brow line missing fails the step. E5 is near the most extra ink a complete step can carry and still pass: with Rc = 1 the limit is Pr ≥ 0.39 (S = 69.5 → 70); at Pr = 0.38, S = 69.0 → fail (EQ-1).

## 9. Pass mark and calibration (P-12)

**R-EV-33. Mark.** `PASS_MARK` is an integer multiple of 5, one value for all steps, part of `EVALUATION_VERSION`. Per-step marks are used only if calibration shows a stage that is systematically harder (EQ-5).

**R-EV-34. Calibration procedure** (after the construction constants are frozen, construction OQ-9, and after the real-paper spike, §19):
1. **Drawings.** The user draws 3–5 heads from generated test faces (P-11), on plain paper, at N = 10 (one stage per step gives the most data), photographing every attempt. On some steps the user adds a deliberate error (a line clearly too high, a missing line), so both outcomes are present.
2. **Labels.** For every attempt the user records, without seeing the score, "I'd accept this step" or "not yet".
3. **Synthetic anchors.** The synthetic suite (§16) adds attempts whose outcome is fixed by design: a clean render must pass; a step with one checked line moved by 0.25 R must fail.
4. **Choose.** Run the checker. Pick the multiple of 5 that best agrees with the labels (highest balanced accuracy), with every synthetic anchor holding. If agreement is below 80 %, or one stage disagrees much more than the others, tune `TAU_IN`, `TAU_OUT`, `EXTRA_PENALTY` or the ink thresholds first, and repeat.
5. **Record.** The chosen values, the agreement table and the score distribution go into an ADR; `EVALUATION_VERSION` is bumped; the calibration photos become golden fixtures (§16). Before they are committed: the photos show only the paper (no hands, faces or personal items), **EXIF and other metadata are stripped**, and source and licence are recorded per file (C-09).

## 10. Failure modes and rejections

**R-EV-35. Rejected vs. scored.** A photo that cannot be checked is **rejected**: no score, a reason code and a message. A rejection is not a failed attempt (EQ-12). Only scored attempts pass or fail.

**R-EV-36. Owned elsewhere.** Capture finds these before evaluation runs (R-EV-58): page not found, several pages, page cut off, raw-photo blur and exposure.

**R-EV-37. Checks in order.** The first one that fails gives the reason. Comparisons use `EPS` (R-EV-48).

| Order | Check | Reason code | Draft message (English, ≤ 120 characters) |
|---|---|---|---|
| 1 | Paper level < `PAPER_MIN`, or clipped share > `CLIP_MAX` (R-EV-10) | `LOW_CONTRAST` | The photo is too dark or has glare, so your lines can't be seen. Try even light. |
| 2 | Skeleton length inside the border < `INK_MIN_FRAC` × short side | `NO_DRAWING` | No pencil lines found on the page. Make sure the drawing is on the page you photographed. |
| 3 | `wideArea` > `WIDE_MAX_FRAC` of the page interior | `UNCLEAR_LINES` | The lines look smudged, blurry or crossed by a shadow. Retake the photo in even light. |
| 4a | Step 1: ball not found (R-EV-15) | `BALL_NOT_FOUND` | Couldn't find the circle for the ball. Draw it as one clear circle, then retake the photo. |
| 4b | Step 1: ball too small (R-EV-15) | `DRAWING_TOO_SMALL` | The ball is too small to check. Draw it at least about {size} across. |
| 4c | Step k ≥ 2: registration not successful (R-EV-17) | `PREVIOUS_LINES_NOT_FOUND` | Couldn't find your earlier lines. Photograph the same sheet, or start this drawing again on a new sheet. |
| 5 | Off-page skipped samples > `OFF_PAGE_MAX` of the step's new target samples | `OFF_PAGE` | This step's lines would run past the edge of the paper. You can start this drawing again on a new sheet. |
| 6 | No checked new line (Σ w = 0) | `LINES_HIDDEN` | This step's lines fall on marks you drew before, so they can't be checked. Erase those marks or start again. |
| 7 | New-ink length in the head region < `NEW_MIN_FRAC` × the checked length of the step's lines that were not drawn ahead (skipped when all were drawn ahead, R-EV-40) | `NOTHING_NEW` | No new lines found since the last step. Draw this step's lines, then take the photo. |
| 8 | New-ink length in the head region > `INK_MAX_FACTOR` × the checked new target length, or the dense cells' total area > `SHADE_AREA_K` × the checked new target length × `SHADE_CELL` (a cell of side `SHADE_CELL` R is dense when it holds ≥ `SHADE_LEN` of new skeleton; tying the limit to the step's length keeps crossings of sketchy multi-pass lines in big steps from counting as shading) | `TOO_MANY_MARKS` | Too many new marks to check. Draw only this step's lines, without shading or hatching. |

`{size}` = 2 · `R_MIN_FRAC` × the paper's short side, from the paper size (R-EV-55), formatted for the locale (about 3.5 cm on A4 or Letter).

A blank page with paper grain has no strong-pixel components larger than a speck, so it gives `NO_DRAWING`, not `LOW_CONTRAST` (AC-EV-20).

**R-EV-38. How each situation is handled.**

| Situation | Handling |
|---|---|
| No drawing found | `NO_DRAWING` |
| Page not found | capture (R-EV-36) |
| Too dark, glare, blurry | capture first; `LOW_CONTRAST` and `UNCLEAR_LINES` as fallbacks on the rectified page |
| Drawing too small | `DRAWING_TOO_SMALL` (step 1) |
| Drawing runs off the page | Off-page samples are skipped up to `OFF_PAGE_MAX`; beyond it `OFF_PAGE` with the restart offer (R-EV-41); the step-1 warning R-EV-39 comes first |
| Alignment failed | `BALL_NOT_FOUND` (step 1) or `PREVIOUS_LINES_NOT_FOUND` with the restart offer. For N = 8–10 the step-2 reference is only the ball, and a circle cannot tell two sheets apart (AC-EV-29 covers N ≤ 7). Likewise a reference that looks the same turned by 180° (a lone ball, or the ball with both side slivers at yaw 0) cannot tell a page turned by 180° from an upright one; the 0° seed then wins, so capture's upright page (R-EV-56) is what protects these early steps (AC-EV-13 uses an asymmetric reference) |
| Nothing new drawn | `NOTHING_NEW` |
| Extra stray lines | Lower `Pr` (R-EV-28) and the `extraMarks` note (R-EV-43) |
| Erasures | Erased earlier lines: the trimmed registration ignores them unless too much is gone (`PREVIOUS_LINES_NOT_FOUND`, AC-EV-28). Erasure smudges: low contrast and wide, so mostly removed by R-EV-8 and R-EV-11; the rest counts as extra marks |
| Shading or hatching | Solid shading: removed as wide marks (R-EV-11), or `UNCLEAR_LINES` if large. Hatching: `TOO_MANY_MARKS` |
| Coffee rings, punch holes, paper damage | Punch holes near the edge fall in the border; dark holes and rings are mostly wide marks; what remains in the head region counts as extra marks |
| Drew more than the step asked | `drewAhead` note; the lines are carried to their own step (R-EV-40) |
| Earlier lines cover this step's target | Occluded samples are skipped (R-EV-22); if nothing is left, `LINES_HIDDEN` |

**R-EV-39. Step-1 room warning.** When step 1 is scored, evaluation places the whole construction (all stages) with δ = 0. If any part falls outside the page interior, the result carries the warning `ROOM`. The warning never changes the score or the pass (AC-EV-36).

**R-EV-40. Drawn-ahead lines.** When a step is scored, a checked line of a **later** step whose coverage by new ink is ≥ `AHEAD_MIN_COVER` is reported in the `drewAhead` note (up to two names) and counts as extra marks now (EQ-7). When the step passes, those line IDs are stored in the reference. At their own step, drawn-ahead lines are matched against **all** current ink (earlier and new) and are not occluded by the reference, so the user is never stuck with lines that can no longer be seen as new. Earlier ink used for them is attributed exactly like new ink (R-EV-24): each such skeleton pixel goes to the nearest checked new line of the step within `SEARCH`.

**R-EV-41. Restart offer.** `OFF_PAGE`, `PREVIOUS_LINES_NOT_FOUND` and `LINES_HIDDEN` carry `action: 'restartDrawing'`. The UI offers to start this drawing's steps again on a new sheet (R-EV-67, EQ-8).

## 11. Explanation and honest wording

**R-EV-42. Per-line finding.** For each checked new line, over its non-skipped samples, with only its own attributed ink (R-EV-24):
- `found` = the share of samples with attributed ink within `SEARCH`;
- for found samples, the signed offset o along the line's normal to the nearest attributed ink. Offsets and normals are expressed in the **head frame** (R-EV-3: page rotation, δ and roll removed), so "higher" means toward the top of the head even when the head is rolled;
- normals: for open lines, the tangent turned by +90°; for closed lines, the normal points **away from the enclosed area**, using the sign of the polyline's shoelace (signed) area;
- the finding is, in this order:
  1. `missing` if `found` < `FOUND_MIN`;
  2. `shifted` if the median |o| > `TAU_IN` and at least `SHIFT_AGREE` of the found samples share the median's sign. Open lines: the median offset times the mean normal gives a vector; its larger component names it **higher / lower** or **left / right** (as seen on the screen with the head upright). Closed lines: **too big** (outward) or **too small** (inward); if the signs disagree but the mean offset vector is longer than `TAU_IN`, it is `shifted` in that vector's direction;
  3. `incomplete` if c_ℓ < `OK_COVER`;
  4. `ok` otherwise.

**R-EV-43. What the user sees.**
- The score line (R-EV-31) and pass or not yet.
- At most `EXPLAIN_MAX` (2) findings: the lines with the largest weighted loss w_ℓ · (1 − c_ℓ), skipping `ok` lines and losses below `EXPLAIN_MIN_LOSS` of Σ w. Each finding names the line with its construction `nameKey`.
- Notes: `extraMarks` when `Pr` < `EXTRA_NOTE_PR`; `drewAhead` (R-EV-40); the warning `ROOM` (R-EV-39).
- If there is no finding: "All new lines are close to the target."
- Findings are computed in the pure function and only displayed by the UI (as complexity R-CX-17).

**R-EV-44. Honest wording (C-08).**
- The check is described as **rule-based and geometric**: "Checked by fixed rules that compare where your new lines are with this step's target lines. It measures position, not style."
- The score is "line match", never "accuracy", "quality", "talent" or a grade. It is shown rounded down to 5 % with "about" (R-EV-31).
- Findings say "looks" ("Brow line looks too high"), because the photo or the ink extraction can be wrong. A not-yet result always offers a retake.
- No text calls the check "AI", "smart" or "intelligent", and no text claims it cannot be wrong.

**R-EV-45. Texts.** Every text is a translation key (P-09), ≤ 120 characters in English. Draft keys:

| Key | Draft (English) |
|---|---|
| `evaluation.score.label` | Line match: about {score} % |
| `evaluation.score.passed` | Passed. The next step is unlocked. |
| `evaluation.score.notYet` | Not yet: {passMark} % unlocks the next step. Retries are unlimited. |
| `evaluation.score.howChecked` | Checked by fixed rules that compare where your new lines are with this step's target. It measures position, not style. |
| `evaluation.find.missing` | {line}: not found |
| `evaluation.find.incomplete` | {line}: only part of it matches |
| `evaluation.find.higher` / `.lower` / `.left` / `.right` | {line} looks too high / too low / too far left / too far right |
| `evaluation.find.bigger` / `.smaller` | {line} looks too big / too small |
| `evaluation.find.allGood` | All new lines are close to the target. |
| `evaluation.note.extraMarks` | Some new marks are away from this step's lines. |
| `evaluation.note.drewAhead` | You drew lines from a later step ({lines}). They count as extra marks now and are checked at their own step. |
| `evaluation.note.retake` | Doesn't look right? Retake the photo in even light. |
| `evaluation.warn.room` | Leave more room around the ball: later steps reach down to the chin. |
| `evaluation.action.restartDrawing` | Start this drawing again on a new sheet |
| `evaluation.reject.*` | The messages in R-EV-37 |

## 12. Cheating: what is cheap to detect, and the honest stance

There are no leaderboards (P-06), so cheating only changes the user's own points, as with the clock (gamification §7.6). Cheating is **not a v1 blocker** (product §2.4).

| Way | Cheap in v1? | Handling |
|---|---|---|
| Photographing the phone's own screen | **Yes, by design:** the step photo is taken with the same phone that shows the sketch, so the sketch is not on screen while the camera is open | Requirement on capture: step photos from the camera only, no gallery import of screenshots (R-EV-59, EQ-9) |
| Photographing another screen or a printout | Partly | A screen photo usually fails paper detection (capture). Research detects screen recapture from moiré patterns with frequency analysis, usually with a trained model. **Out of scope in v1.** |
| Tracing over the screen with paper | No | The result is a real drawing on paper and scores well. A size check (drawn ball vs. on-screen ball) would accuse honest users who draw at screen size. **Out of scope in v1.** |
| Drawing everything at once, then photographing step by step | Partly | Later lines are reported as `drewAhead` and count as extra marks at the step where they appear (R-EV-40) |
| Scribbling or hatching to cover the target | Yes | `TOO_MANY_MARKS` and the precision term |

**R-EV-46. Stance.** The app never accuses the user of cheating. A rejection names what it saw ("too many new marks"), not intent. The check can be fooled, and the help text does not claim otherwise.

## 13. Determinism, versions, performance and libraries

**R-EV-47. Version.** `EVALUATION_VERSION` is an integer, starting at 1. It covers every constant in §17's table, every formula in this spec, and the reference implementation of every stage. Any change bumps it; a change to translation texts only does not. Each attempt result and each reference stores the version it was computed with.

**R-EV-48. Pure and deterministic.** `evaluateStep` is a pure function of its input (R-EV-53): no randomness (no `Math.random`, no random sampling such as RANSAC; searches use fixed grids and fixed iteration counts), no clock, no I/O, no global state. Threshold comparisons use `EPS` = 1e-9 as in construction R-DET-3. Ties are broken as each rule says, otherwise toward the lower value. The guarantee is: **the same page buffer and input give the same result** on one JavaScript engine. Two photos of the same paper are different inputs and may score differently.

**R-EV-49. Passes are final; older references.** A recorded pass is never re-evaluated, even after an update that changes `EVALUATION_VERSION`. A drawing in progress continues with the current version. A reference stored by an older version is accepted if its schema version is known (migrated if needed) and is re-stored with the current version at the next pass.

**R-EV-50. Performance budget (assumptions to confirm in the spike).**
- Reference phone: a mid-range Android phone from 2022–2024 (8-core ARM, 4–6 GB RAM, Android 13 or later); the ADR-0003 spike names the exact model.
- Input: the rectified page, 1600 px on the long side (R-EV-55).
- Budget, from receiving the page to the result: median ≤ 1.5 s, worst case ≤ 3 s; extra memory ≤ 100 MB.
- Known heavy parts: the whole-page pipeline (R-EV-6…R-EV-11) and two whole-page distance fields (outer, for the ball search and registration; inner, for widths). Everything after works on the head region and a few thousand samples.
- The UI stays responsive: a progress animation keeps running (on the UI thread, or the work runs off the JS thread). How is an architecture choice.
- Measured on the device by hand and recorded in the item's `verify.md` (C-12: device timing is not checked locally or on the CI emulator).

**R-EV-51. What needs native code (no library is chosen here).**

| Part | Size of work | Pure TypeScript? |
|---|---|---|
| Getting pixels from the page image (decode, optional resize) | Whole page | **No.** JS cannot decode an image by itself. Candidates: React Native Skia (already proposed in ADR-0002; its image object exposes a pixel read-back, to be confirmed against the installed version's type definitions in the ADR), or an OpenCV binding (ADR-0003). |
| Rectification (perspective warp) | Whole page | Capture's area; needs a native or GPU warp. Where it runs is part of the image-pipeline ADR (§19). |
| Ink extraction and the two whole-page distance fields | 5–10 passes over ~1.8 Mpx | **Unknown.** Hermes interprets typed-array loops much more slowly than native code, so this may miss the budget. Options: TS at the given resolution, or a native CPU port of the same integer rules (for example through `react-native-fast-opencv`: MIT, JSI; its V1 supports only the New Architecture, is tested on React Native 0.85 and later, covers a selected subset of OpenCV, and its README does not mention Expo or a config plugin). |
| Ball search, registration, sampling, matching, score, explanation | Head region, a few thousand samples, distance-field look-ups | **Yes.** Pure TS in the domain module (ADR-0003). |

**R-EV-52. Determinism across implementations.** The TS reference implementation of every stage defines the result. A native CPU port may replace a stage only if it follows the integer rules (R-EV-5) and gives **the same output, bit for bit**, on the whole fixture set. GPU paths are excluded from the scored path (floating-point filters can differ between devices); they may be used for preview only.

## 14. Output and API

**R-EV-53. Input.** `evaluateStep(input)` with:

```
{
  page: { width, height, data /* Uint8Array RGBA, row-major, no padding */ },   // R-EV-55
  paper: { id, shortMm, longMm },                                               // R-EV-55
  construction: { frame: { c, r, roll }, lines },                               // R-EV-2
  steps,                    // from planSteps(stages, N)
  stepIndex,                // k, 1-based
  reference                 // null at step 1; else the stored reference (R-EV-18)
}
```

Invalid input (a page outside R-EV-55, a page size different from the reference's at k ≥ 2 other than a width/height swap, k out of range, a missing reference at k ≥ 2, an unknown reference schema) is a programming error and throws.

**R-EV-54. Result.**

```
{ status: 'rejected', reason, messageKey, messageParams?, action?, version }
| {
    status: 'scored', version,
    score, displayScore, passed, passMark,
    recall, precision,
    lines: [ { id, nameKey, role, weight, coverage, found, finding, direction? } ],
    notChecked: [ lineId ],
    drewAhead: [ lineId ],
    explanation: [ { key, params } ],   // at most EXPLAIN_MAX findings, then notes
    warnings: [ 'ROOM' ],
    placement: { C, R, phi, delta },    // the placement this attempt used (amended 2026-12-01)
    reference                           // the updated reference, to store if passed (R-EV-18)
  }
```

The result is JSON-serialisable and holds no page pixels.

*Placement (amended 2026-12-01, approved with `product.md`):* `placement` is the transform this attempt used for scoring: H_k as its centre `C` (page pixels), scale `R` (page pixels) and page rotation `phi` (degrees), and the head lean `delta` (degrees) applied to the targets, including the provisional δ of a step before the centre-line step (R-EV-16; 0 when no δ is fitted). It is an output for display only (the result overlay in `product.md`): it changes no score, and it is not part of the stored attempt (R-EV-61, capture R-CP-25).

*`placeOnPage(placement, q)`* is a pure domain function exported with `evaluateStep`. It maps a sketch-frame point q (R-EV-3) to page pixels: `p = C + R · Rot(phi) · Rot(delta) · q`, with `Rot(θ) = [[cos θ, −sin θ], [sin θ, cos θ]]` applied in y-down coordinates (θ in degrees, converted to radians). In y-down coordinates a positive θ turns **clockwise on screen**, the same sense as construction's roll (construction AC-3; `rotCCW(roll)` in R-OUT-3 is its inverse). This is R-EV-3's `H_k(rot(δ) · q)` written out: `Rot(delta)` is δ (sketch → drawing, about the origin, R-EV-16) and `C + R · Rot(phi) · (·)` is H_k (drawing → page, R-EV-14, R-EV-17). The scorer places every target sample with `placeOnPage`, and any display of the target on the page (the overlay) must use it too.

## 15. Requirements on other specs

### 15.1 On `capture.md`

| ID | Requirement | Why |
|---|---|---|
| R-EV-55 | Deliver the **rectified page**: only the sheet of paper, perspective removed from its four edges and **snapped to the known paper size** (A4, Letter, A5, or a sketchbook size the user picks; or from camera intrinsics if capture can use them, EQ-16), as RGBA 8-bit sRGB, row-major, no padding. Long side **1600 px**; short side = round(1600 × short / long of the paper). The size is fixed at step 1 and stored in the reference; later photos of the drawing use the same paper and size. Corners are ordered top-left, top-right, bottom-right, bottom-left of the output. Pass the paper size `{ id, shortMm, longMm }`. *Exception (user, 2026-12-01):* with the ML Kit document scanner (capture PQ-4), the scanner removes the perspective from the sheet's edges and capture only turns the page and re-scales it to the chosen paper size (capture R-CP-16, R-CP-20). | Uniform scale between photos (registration allows only ±5 %); physical sizes in messages |
| R-EV-56 | The page is **upright as the user framed it** (EXIF orientation applied) and **not mirrored** | Step 1 has no earlier photo to fix orientation |
| R-EV-57 | Rectify to the **same sheet edges** every time, so photos of one sheet register close to the previous transform | R-EV-17 |
| R-EV-58 | Own and run before evaluation: page not found, several pages, page cut off, raw-photo blur and exposure, with their own messages | R-EV-36 |
| R-EV-59 | Step photos come **from the camera only** (EQ-9) | §12 |
| R-EV-60 | Store the drawing's current `reference` (R-EV-18) until the drawing is finished or deleted; replace it on each pass | R-EV-17 |
| R-EV-61 | Store each attempt's `{ status, reason?, score?, displayScore?, passed?, version }` with its submit date (gamification R-GM-26); count retries from **scored** attempts only (EQ-12) | P-03 statistics |
| R-EV-62 | Keep the rectified page of a **pending** attempt only until its result is recorded (so a crash can re-run the deterministic check), then delete it | R-GM-26, C-07 |
| R-EV-63 | Tell the user before the first step photo: "Use plain white paper and a graphite pencil or dark pen; coloured pencils may not be seen. Avoid glare and keep the whole sheet in view." | §2, R-EV-8 |
| R-EV-64 | Delete the raw camera file once the page is rectified; never save step photos to the gallery. *Exception (user, 2026-12-01):* with the ML Kit document scanner (capture PQ-4), the scanner's raw camera photo stays in Google Play services, outside the app's control; capture deletes every file it receives (capture R-CP-16, R-CP-45). | C-07 |
| R-EV-65 | No network call carries a page, a reference or a result | C-07 |

### 15.2 On `product.md`, `design-system.md` and `privacy.md`

| ID | Requirement |
|---|---|
| R-EV-66 | **Sketch display** (`product.md`, `design-system.md`): the on-screen sketch draws the construction's `segments` (roll kept), not mirrored, at one uniform scale, with no crop and no rotation, so what the user copies is the sketch frame of R-EV-3. |
| R-EV-67 | **Restart path** (`product.md`): a drawing can be started again on a new sheet from step 1. Offered with `OFF_PAGE`, `PREVIOUS_LINES_NOT_FOUND` and `LINES_HIDDEN` and from the drawing's menu. **Behaviour (decided, EQ-8):** keep the photo, N and promised points (gamification R-GM-7, R-GM-8); clear the reference and the step passes; streak days already counted stay. `product.md` and `gamification.md` must adopt this rule. Also for `product.md`: a not-yet result shows the findings and a retake button; optionally an overlay of the target on the photo (EQ-14). |
| R-EV-68 | **Privacy** (`privacy.md`): the reference holds the user's drawing of a face built from their photo, so it is treated as **face-derived data**: kept only on the phone, deleted with the drawing; `privacy.md` decides whether Android Auto Backup includes references and attempt results. |

## 16. Test strategy

**Inputs.** No real faces and no real people are involved (C-09).
- **Synthetic drawings.** Run `construct` on synthetic landmarks (as in construction AC-1) and `planSteps` for each N. Render the target lines of steps 1..k onto a blank page in test code: pencil-like strokes of a given width and darkness, with optional paper grain, a light gradient, glare, a soft or hard shadow, blur, noise; page similarity and slight anisotropy between photos; drawing lean; line perturbations (shift a line in R, scale an oval, drop a line, partial arcs, ellipses, stray strokes, hatching, shaded patches, erasures, sketchy multi-pass strokes). The renderer may use a **seeded** random generator in test code only; the checker never does.
- **Calibration photos** (P-12, R-EV-34): the user's own drawings of generated faces, paper only, EXIF stripped, labelled, with source and licence per file.

**Golden values.** Each fixture stores its expected ink map hash, `score` and result fields, computed in **Node** with the reference implementation under `EVALUATION_VERSION`. A version bump regenerates them in the same PR, with the diff reviewed.

**Levels (C-12).**
- Local (`npm run verify`): unit, property and golden tests of the pure module in Node.
- CI: the Android build and one end-to-end flow on the emulator with an injected test page (capture's item decides how). It checks that a result is shown; it does **not** assert the score, because device results are not asserted (R-EV-48).
- Device: timing (R-EV-50) by hand, recorded in `verify.md`.

## 17. Acceptance criteria, constants

### 17.1 Acceptance criteria

"Clean render" = a synthetic page with strokes 0.012 R wide at darkness 0.5, no perturbation. "Every pose set" = yaw ∈ {−45, −20, 0, 20, 45}°, pitch ∈ {−20, 0, 20}°, roll ∈ {−20, 0, 20}°, every N, every k. Ratios measured on renders carry the stated tolerance; formula-level values are exact.

| ID | Given | When | Then |
|---|---|---|---|
| AC-EV-1 | d ∈ {0, 0.06, 0.087, 0.105, 0.15, 0.3} | `credit` | 1, 1, 0.7, 0.5, 0, 0 (within 1e-9) |
| AC-EV-2 | The coverages and Pr of E1–E5 (§8.3) | score formula | Exactly the listed score, displayScore and passed |
| AC-EV-3 | Every score 0–100 | `displayScore` | A multiple of 5, ≤ score; < 70 for every score < 70 and ≥ 70 for every score ≥ 70 |
| AC-EV-4 | Rc = 1 and Pr = 0.39; Rc = 1 and Pr = 0.38 | score formula | score 70, passed; score 69, not passed |
| AC-EV-5 | A clean render of steps 1..k, every pose set; and clean renders of the constructions of the generated-face fixtures (construction AC-19), which place the eyes close under `browLine.ball` | `evaluateStep` step by step | Every step scored, score ≥ 95, passed, no finding other than `ok`; both eyes checked |
| AC-EV-6 | Clean render; one checked new line moved by 0.04 R along its normal | `evaluateStep` | That line's coverage ≥ 0.95 |
| AC-EV-7 | Clean render, N = 10, step 4 (brow), yaw = pitch = 0, roll ∈ {0°, 20°}; `browLine.ball` moved 0.25 R toward the top of the head | `evaluateStep` | Its coverage ≤ 0.05; first finding "Brow line looks too high" for both rolls; passed = false |
| AC-EV-8 | Clean render, N = 6, step 2, yaw = pitch = roll = 0; centre lines drawn, `browLine.ball` not drawn | `evaluateStep` | Finding `missing` for the brow line; brow coverage ≤ 0.12 (only the samples where it crosses the centre lines earn credit, R-EV-24); recall in [0.66, 0.71]; passed = false |
| AC-EV-9 | A clean render with ball radius from 0.08 to 0.25 of the short side, at any position where it fits | every step | Each score within ±3 of the same drawing at 0.15, centred |
| AC-EV-10 | A clean render leaned (about the ball centre) relative to the sketch by 4°; and by 7° | every step of every N | 4°: passed, each score within ±5 of the upright drawing. 7°: passed at every step, including the side-plane steps of N = 5–10 |
| AC-EV-11 | A clean render leaned by 15°, N = 10 | step 2 (side plane) | passed = false; a finding on the side oval or the ear line |
| AC-EV-12 | Step k ≥ 2; the current page differs from the previous photo by a page similarity (rotation ±5°, scale 0.95–1.05, translation ±10 %) | `evaluateStep` | Registration successful; score within ±2 of the unmoved case |
| AC-EV-13 | N = 6, step 3, yaw 20° (the reference holds the ball, one side oval and the centre and brow lines, so it is not symmetric under 180°); the page turned by 180° | `evaluateStep` | Registration successful; score within ±2 of the upright page |
| AC-EV-14 | As AC-EV-12, with 2 % anisotropy (x scaled by 1.02, y by 1.00) between photos | `evaluateStep` | Registration successful; score within ±2 |
| AC-EV-15 | N = 10; steps 2–10 each photographed with an independent seeded page similarity within AC-EV-12's bounds | step 10 | H_10 matches the truth: C within 0.02 R, R within 2 %, page rotation within 1° |
| AC-EV-16 | Three failing retries of step k with different page placements, then a pass | each attempt | Each registers against the same reference; the reference changes only with the pass (store-level test in capture's item) |
| AC-EV-17 | Clean render with a light gradient (paper 100 % → 50 % brightness across the page) and a soft shadow (edge blur ≥ 0.05 short side) over 30 % of the page | every step | Each score within ±3 of the clean render |
| AC-EV-18 | Clean render with a hard-edged shadow crossing the drawing | every step | Score within ±5 of the clean render, or `UNCLEAR_LINES` |
| AC-EV-19 | Clean render with every stroke at darkness 0.12; and at 0.25 | every step | Scored; within ±5 (0.12) and ±3 (0.25) of the clean render |
| AC-EV-20 | A blank page with paper grain (noise σ = 3 grey levels); a page of uniform grey 20; a page with 30 % of the interior clipped at 255 | step 1 | `NO_DRAWING`; `LOW_CONTRAST`; `LOW_CONTRAST` |
| AC-EV-21 | N = 8, step 1 (ball only), ball radius 0.06 and 0.09 of the short side | step 1 | `DRAWING_TOO_SMALL`; scored |
| AC-EV-22 | N = 8, step 1, the ball drawn as an ellipse of aspect 1.1 and of aspect 1.3 (same area as the circle) | step 1 | Scored; `BALL_NOT_FOUND` |
| AC-EV-23 | N = 8, step 1, the ball drawn as 60 % of a circle | step 1 | Scored; ball coverage 0.63 ± 0.03 (the arc ends earn partial credit); finding `incomplete`; passed = false |
| AC-EV-24 | N = 3, step 1 (ball, side plane, centre and brow lines), yaw ±45°, pitch ±20° | step 1 | C within 0.02 R and R within 2 % of the true ball |
| AC-EV-25 | (a) N = 8, step 1, every stroke 3 mm wide on an A4 page; (b) clean render plus a solid shaded patch of 0.5 R × 0.5 R whose corner touches a target line at one point; (c) as (b), plus a thin stroke joining the patch to another line | `evaluateStep` | (a) scored, ≥ 90; (b) the patch is removed (`wideArea` ≥ 75 % of its area), the line's coverage ≥ 0.95, score within ±3 of the clean render; (c) the joining stroke and the other lines keep all their ink pixels outside the joint zone (only the disc of radius `WIDE_FLOOR_FRAC` × short side px centred on the point where the joining stroke meets the patch); removed pixels differ from (b) only inside the patch (including its anti-aliased edge) and the joint zone; score within ±3 of (b) |
| AC-EV-26 | Clean render where every line is drawn as 3 passes, 0.02 R apart, every N (including N = 3, step 1, the step with the most lines) | every step | Not rejected (in particular not `TOO_MANY_MARKS`); score ≥ 90 |
| AC-EV-27 | N = 10, step 6 (chin), ball radius 0.25 of the short side; plus a 1 R × 1 R area in the head region of parallel strokes 1.5 px wide at darkness 0.5, spaced 0.016 R (about 4.5 px, so the gaps stay ≥ 3 px and the strokes stay separate) | step 6 | `TOO_MANY_MARKS` |
| AC-EV-28 | Step k where 20 % and where 50 % of the earlier ink is erased | step k | Registration successful and score within ±3; `PREVIOUS_LINES_NOT_FOUND` |
| AC-EV-29 | N ≤ 7, step k ≥ 2, a page with a different drawing (another pose, another place) | step k | `PREVIOUS_LINES_NOT_FOUND` with `action: 'restartDrawing'` |
| AC-EV-30 | Step k page identical to step k−1's accepted page | step k | `NOTHING_NEW` |
| AC-EV-31 | N = 6; `side.earLine` drawn 0.04 R off its target at step 1 (passed); ears drawn on target at step 4 | step 4 | score ≥ 90 |
| AC-EV-32 | Clean render, yaw = 0, the step holding S8 (ears) | that step | Each ear's coverage ≥ 0.95, its front-edge samples skipped as shared |
| AC-EV-33 | yaw = 0, N = 6, step 2 | `evaluateStep` | `browLine.side.l` and `.r` are in `notChecked` |
| AC-EV-34 | Clean render of step k plus the lines of step k+1; then at step k+1 the same page with nothing new | step k; step k+1 | Step k: scored, `drewAhead` names step k+1's lines, Pr < 1. Step k+1: scored (not `NOTHING_NEW`), those lines' coverage ≥ 0.95 |
| AC-EV-35 | Step k plus stray strokes of total length 0.5 × the new target length, inside the head region and ≥ 0.3 R from any target line | step k | Pr within 0.05 of 2/3; `extraMarks` note; score lower than without strays |
| AC-EV-36 | The same clean drawing placed so that the chin would fall below the page, and placed higher | step 1 | `ROOM` warning only in the first case; the two scores within ±1 |
| AC-EV-37 | A step whose new target samples fall 10 % and 30 % off the page | that step | Scored with those samples skipped; `OFF_PAGE` with `action: 'restartDrawing'` |
| AC-EV-38 | Property test: clean renders over every pose set; and a synthetic case where earlier stray ink covers every new line | `evaluateStep` | Clean renders never give `LINES_HIDDEN`; the synthetic case gives `LINES_HIDDEN` |
| AC-EV-39 | N = 3, step 1, yaw 45°; ball, centre and brow lines drawn, side oval not drawn | step 1 | Side-oval coverage ≤ 0.1, including where it runs near the ball |
| AC-EV-40 | Any input run twice; property test over random poses, N, k and seeded render perturbations | `evaluateStep` | Identical output; no NaN; score in 0–100; findings ≤ 2; the module source has no `Math.random`, `Date` or I/O imports |
| AC-EV-41 | The fixture set | reference ink pipeline, and any CPU port | The ink map and skeleton equal the stored golden ones bit for bit |
| AC-EV-42 | A snapshot of every constant in §17.2 stored with `EVALUATION_VERSION` | test runs | Fails if any value differs while the version is unchanged |
| AC-EV-43 | The English translation file | scanned | Every `evaluation.*` key in R-EV-37 and R-EV-45 exists, ≤ 120 characters; none matches `/\b(ai\|smart\|intelligen\w*\|accura\w*\|perfect)\b/i` |
| AC-EV-44 | Calibration fixtures (P-12) | every attempt | Stored golden score and passed reproduced exactly in Node |
| AC-EV-45 | Reference phone, a 1600 px page with a step-6 drawing | timed 20 times on the device | Median ≤ 1.5 s, max ≤ 3 s; recorded in `verify.md` |
| AC-EV-46 | A recorded pass and a reference from an older `EVALUATION_VERSION` with a known schema | the next step is checked and passes | The old pass stands; the reference is accepted and re-stored with the current version |
| AC-EV-47 | Clean renders with same-step coincident lines: N = 5, step 1 at yaw 0 (`side.oval.s` around `side.earLine.s`); N = 10, step 5 (thirds) at pitch 0 (`noseLine.face` along the front of `noseLine.ball`) | that step | Every coincident line checked with coverage ≥ 0.95; score ≥ 95 |
| AC-EV-48 | Clean render, N = 8, step 8 (nose and mouth), every pose set | step 8 | Scored (never `LINES_HIDDEN`); `mouth.line` checked; `nose.base` checked or in `notChecked`, as R-EV-23 gives |
| AC-EV-49 | Clean render with every stroke at darkness 0.12, on paper grain of σ = 3 and σ = 6 grey levels | every step | Scored; each score within ±5 of the same render without grain; ink pixels ≤ 1.5 × the grain-free case |
| AC-EV-50 | Clean renders at step 1, at a step before the centre-line step (provisional δ, for example N = 8, step 2, drawn with a 3° lean) and at a later step k ≥ 2 with a page similarity | `evaluateStep` (with `placeOnPage` spied) | The scorer places target samples only through `placeOnPage`, always with the `placement` it returns; scores equal the golden values (adding the field changed no score). `placeOnPage` with phi = 90, delta = 0, C = (0, 0), R = 1 maps (1, 0) to (0, 1) within 1e-9 (clockwise on screen) |

### 17.2 Constants (provisional)

**Provisional:** every value below is set for good by the real-paper spike and calibration (§19), recorded in an ADR, with an `EVALUATION_VERSION` bump. All are under `EVALUATION_VERSION`, confirmed by the spike (§19) and tuned in calibration (§9). "short" = the page's short side in pixels; "R" = the drawn ball radius.

| Constant | Value | Constant | Value |
|---|---|---|---|
| `BORDER_FRAC` | 0.02 short | `ROT_FREE` / `ROT_STEP` | 5° / 0.5° |
| `BG_WINDOW_FRAC` | 0.05 short | `REG_TRIM` | 0.8 |
| `INK_T_HIGH_PM` / `INK_T_LOW_PM` | 100 / 50 (darkness floors 0.10 / 0.05; raised by paper noise, R-EV-8) | `REG_ROT_MAX` | 5° (per seed) |
| `SPECK_FRAC` | 0.006 short | `REG_SCALE_MIN` / `MAX` | 0.95 / 1.05 |
| `SPUR_FRAC` | 0.005 short | `REG_SHIFT_MAX` | 0.10 of width and height |
| `WIDE_REL` / `WIDE_FLOOR_FRAC` | 3 / 0.02 short | `REG_ITER` / `SEED_MARGIN` | 10 / 0.2 |
| `PAPER_MIN` | 60 (of 255) | `REG_TOL` / `REG_MIN_MATCH` | 0.05 R / 0.6 |
| `CLIP_LEVEL` / `CLIP_MAX` | 250 / 0.2 | `REF_GRID` | 0.01 R |
| `INK_MIN_FRAC` | 0.1 short (skeleton length) | `NEW_SEP_R` / `NEW_SEP_PX` | 0.05 R / 6 px |
| `WIDE_MAX_FRAC` | 0.05 of interior | `SAMPLE_STEP` / `MIN_LINE_LEN` / `SKIP_MAX` | 0.02 R / 0.2 R / 0.5 |
| `R_SEARCH_MIN_FRAC` | 0.03 short | `TAU_IN` / `TAU_OUT` / `SEARCH` | 0.06 / 0.15 / 0.40 R |
| `R_MIN_FRAC` | 0.08 short | `HEAD_MARGIN` | 0.5 R |
| `BALL_MIN_IN` / `FIT_ITER` | 0.5 / 10 | `EXTRA_PENALTY` | 0.5 |
| `OFF_PAGE_MAX` | 0.25 | `PASS_MARK` | 70 |
| `INK_MAX_FACTOR` / `NEW_MIN_FRAC` | 5 / 0.15 | `SHADE_CELL` / `SHADE_LEN` / `SHADE_AREA_K` | 0.1 R / 0.5 R / 0.5 |
| `PREBLUR` / `NOISE_K` | 5 px / 3 | | |
| `FOUND_MIN` / `SHIFT_AGREE` / `OK_COVER` | 0.3 / 0.7 / 0.9 | `EXPLAIN_MAX` / `EXPLAIN_MIN_LOSS` | 2 / 0.05 |
| `EXTRA_NOTE_PR` / `AHEAD_MIN_COVER` | 0.8 / 0.5 | `EPS` | 1e-9 (shared with construction) |

At 1600 px on the long side, an A4 page is about 5.4 px per mm: a 0.5 mm pencil line is about 3 px wide; `WIDE_FLOOR_FRAC` is about 4 mm; the smallest ball (`R_MIN_FRAC`) has a radius of about 17 mm, so `TAU_IN` is never under about 5 px.

## 18. Out of scope (v1)

- Camera, gallery, permissions, paper detection, perspective correction, storage and retention (`capture.md`, `privacy.md`).
- Judging line quality, confidence, line weight, style, shading or likeness beyond line positions.
- Lined, grid or coloured paper; light lines on dark paper; coloured pencils that are too light; several drawings checked on one page (EQ-11).
- Detecting tracing, printouts or screen photos beyond §12.
- Machine-learning models of any kind in the checker.
- Re-scoring past passes after an update.

## 19. Before implementation

These must be done before the evaluation items are built:

1. **ADR: image pipeline** (ADR-0003's spike, "image clean-up and alignment" row). It decides: how pixels are read (Skia, an OpenCV binding, other); where rectification runs; whether ink extraction runs in TS or as a native CPU port under the integer rule (R-EV-5, R-EV-52); threading so the UI stays responsive; the config-plugin and New Architecture checks (ADR-0002); and the app-size cost of an OpenCV binary.
2. **Real-paper spike.** One sheet with a drawing photographed 10 times under varied light (daylight, lamp, phone shadow, glare) on the reference phone. Measure: pencil darkness of guide and construction lines against the thresholds (R-EV-8); skeleton jitter between photos against `NEW_SEP`; rectification aspect noise against the registration scale limits; Hermes timing of each stage against R-EV-50. The results set or confirm the constants in §17.2.
3. **ADR in capture's area: paper size** (EQ-16): how the paper size is known and snapped, and the stored page size.
4. **ADR: calibration** (R-EV-34): the pass mark, tolerances and the agreement data, after the calibration drawings.

## 20. Decisions (user, 2026-12-01)

Numeric values named here stay provisional until the real-paper spike and calibration (§19).

| ID | Question | Decision | Rationale |
|---|---|---|---|
| EQ-1 | Score formula | **Recall × (1 − 0.5 · (1 − precision))** (R-EV-29) | Easy to explain: how much you drew, a bit less for extra marks |
| EQ-2 | Line weights | **Per line: construction 2, guide 1; tiny lines not checked** (R-EV-26) | Weighting by length would let the ball, which defines the frame, dominate step 1 |
| EQ-3 | Tolerances | **0.06 R / 0.15 R for all stages** (R-EV-25) | One rule everywhere; calibration can tune the values |
| EQ-4 | Head lean | **`ROT_FREE` 5°**: provisional on the side plane per attempt, then fixed on the centre lines (R-EV-16) | A 7° lean passes, a 15° lean fails; tolerates a crooked sheet without hiding visible leans |
| EQ-5 | Pass mark | **One global mark, 70** (R-EV-30, R-EV-33) | Simple; calibration sets the final value |
| EQ-6 | Showing the score | **"about N %", rounded down to a multiple of 5** (R-EV-31) | Honest about precision; a fail never shows as 70 |
| EQ-7 | Lines drawn ahead | **Extra marks now, carried and checked at their own step** (R-EV-40) | A gentle cost for skipping ahead, and no dead end later |
| EQ-8 | Restart | **Restart the drawing's steps on a new sheet, keeping photo, N and points; step passes cleared** (R-EV-41, R-EV-67) | Gives a way out of `OFF_PAGE`, `PREVIOUS_LINES_NOT_FOUND` and `LINES_HIDDEN`; `product.md` and `gamification.md` adopt it |
| EQ-9 | Source of step photos | **Camera only** (R-EV-59) | Stops screenshot photos cheaply |
| EQ-10 | Cheating detection | **Nothing beyond §12** (R-EV-46) | No leaderboards; other checks risk false accusations |
| EQ-11 | Lined or grid paper | **Plain paper only in v1** (R-EV-63) | Rulings would be read as ink |
| EQ-12 | Do rejected photos count as attempts? | **No** (R-EV-35, R-EV-61) | A rejection is a photo problem, not a drawing attempt |
| EQ-13 | Performance budget | **Median 1.5 s, max 3 s**, confirmed by the spike (R-EV-50) | Short enough to feel like a quick check |
| EQ-14 | Target overlay on the user's photo | **Yes, as a `product.md` item** (R-EV-67) | Shows exactly what was compared |
| EQ-15 | Lines that will run off the page | **Step-1 warning; skip up to 25 % off-page; then `OFF_PAGE` with restart** (R-EV-37, R-EV-39) | A ball near the edge is not wrong; the user decides |
| EQ-16 | Paper size | **The user picks it once, default by locale, changeable per drawing** (R-EV-55); an ADR in capture's area (§19) | Simple and reliable; aspect detection confuses similar formats |

## Sources

Methods are described in this spec's own words; no text or figures are copied.

- D. Bradley, G. Roth, "Adaptive Thresholding Using the Integral Image", *Journal of Graphics Tools* 12(2), 2007: <https://people.scs.carleton.ca/~roth/iit-publications-iti/docs/gerh-50002.pdf>
- J. Sauvola, M. Pietikäinen, "Adaptive document image binarization", *Pattern Recognition* 33(2), 2000, doi:10.1016/S0031-3203(99)00055-2.
- J. Canny, "A Computational Approach to Edge Detection", *IEEE TPAMI* 8(6), 1986 (hysteresis thresholding), doi:10.1109/TPAMI.1986.4767851.
- M. van Herk, "A fast algorithm for local minimum and maximum filters on rectangular and octagonal kernels", *Pattern Recognition Letters* 13(7), 1992; J. Gil, M. Werman, "Computing 2-D min, median, and max filters", *IEEE TPAMI* 15(5), 1993.
- T. Y. Zhang, C. Y. Suen, "A Fast Parallel Algorithm for Thinning Digital Patterns", *Communications of the ACM* 27(3), 1984, doi:10.1145/357994.358023.
- P. Felzenszwalb, D. Huttenlocher, "Distance Transforms of Sampled Functions", *Theory of Computing* 8, 2012: <https://cs.brown.edu/people/pfelzens/dt/>
- A. Meijster, J. B. T. M. Roerdink, W. H. Hesselink, "A general algorithm for computing distance transforms in linear time", *Mathematical Morphology and its Applications to Image and Signal Processing*, Kluwer, 2000 (the integer distance field follows this algorithm).
- H. G. Barrow, J. M. Tenenbaum, R. C. Bolles, H. C. Wolf, "Parametric Correspondence and Chamfer Matching", IJCAI 1977: <https://ijcai.org/proceedings/1977/158>
- G. Borgefors, "Hierarchical chamfer matching: a parametric edge matching algorithm", *IEEE TPAMI* 10(6), 1988, doi:10.1109/34.9107.
- D. Huttenlocher, G. Klanderman, W. Rucklidge, "Comparing images using the Hausdorff distance", *IEEE TPAMI* 15(9), 1993 (rank-based partial matching): <https://www.cs.cornell.edu/~dph/hausdorff/hausdorff.html>
- S. Umeyama, "Least-squares estimation of transformation parameters between two point patterns", *IEEE TPAMI* 13(4), 1991, doi:10.1109/34.88573.
- D. Martin, C. Fowlkes, J. Malik, "Learning to Detect Natural Image Boundaries Using Local Brightness, Color, and Texture Cues", *IEEE TPAMI* 26(5), 2004 (precision and recall of detected lines against reference lines within a distance tolerance): <https://www2.eecs.berkeley.edu/Research/Projects/CS/vision/grouping/papers/mfm-pami-boundary.pdf>
- E. Simo-Serra, S. Iizuka, K. Sasaki, H. Ishikawa, "Learning to Simplify: Fully Convolutional Networks for Rough Sketch Cleanup", SIGGRAPH 2016 (the learned alternative, not used).
- Screen recapture detection with moiré and frequency analysis: <https://arxiv.org/abs/2206.06103>, <https://image.unb.br/queiroz/papers/ieee_tifs_face_spoofing.pdf>
- Expo, React Native Skia reference page: <https://docs.expo.dev/versions/latest/sdk/skia/>; library documentation root: <https://shopify.github.io/react-native-skia/>
- `react-native-fast-opencv` README (MIT, JSI; V1 New Architecture only, tested on React Native 0.85+; selected OpenCV functions; no Expo or config-plugin mention): <https://github.com/lukaszkurantdev/react-native-fast-opencv>
- Expo, New Architecture guide: <https://docs.expo.dev/guides/new-architecture>

The tolerances, weights, score formula, lean limit and every constant in §17.2 are this spec's own starting choices, to be confirmed by the spike and the calibration drawings (P-12).
