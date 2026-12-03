# Spec: domain-construction (the Loomis head construction)

> Status: **approved by the user, 2026-12-01.** All sections approved one by one; open questions decided (§12). Approval notes: §1–3 (2026-12-01; "tilt" in P-02 confirmed as pitch, up/down), §4 (2026-12-01; limit values open until OQ-2, OQ-3, OQ-6), §5 (2026-12-01; the model; numeric values to be tuned once under OQ-9), §6 (2026-12-01; instruction wording open under OQ-12, features under OQ-10), §7 (2026-12-01), §8–9 (2026-12-01), §10 (2026-12-01; AC-12 covers roll, AC-17 scoped to stage texts). Amended 2026-12-02 (draft English texts for the stage title and instruction keys, R-ST-4, and the line names, R-ST-6, approved by the user 2026-12-02 in the text-drafts PR). Amended 2026-12-02 (R-MOD-6 returns the residual with every accepted result, and Appendix C's bound is H − B ≥ 0.539; from the LM-013 review). Amended 2026-12-02 (any line whose image points have fewer than 2 distinct points after rounding and merging is omitted, R-MOD-8, which covers the brow chords near the front view and the far jaw viewed along J→C; coincident eye corners, nose wings or mouth corners are rejected as `FACE_UNCLEAR`, R-IN-7 and R-IN-4 check 3; decided by the user 2026-12-02 in LM-014). Amended 2026-12-03 (§10: the ±45° yaw and ±20° pitch fixtures are settled by ADR-0009 §1, tier A renders, with the §5 gate; from LM-007; the user approves it in the LM-007 PR).

Related: [02-product.md](../02-product.md) (P-01, P-02, P-04, P-16), [ADR-0003](../adr/0003-on-device-processing.md), constraints C-07–C-09 in [01-context.md](../01-context.md).

## 1. Purpose

The app turns a photo into a Loomis head construction. It splits the construction into the number of steps the user picks. This spec covers:

- the method as the app uses it
- the inputs it needs from the face-landmark step
- the geometric model and how it is fitted
- the stages, how stages map to steps, and the output data

The construction is a **pure, deterministic, rule-based TypeScript module** (ADR-0003). Only the landmark step before it uses a machine-learning model (C-08).

## 2. Scope

**In scope (v1):**
- One human head per photo.
- Front view to three-quarter view. P-02 allows about 45° of turn and 20° of tilt. This spec reads "turn" as yaw and "tilt" as pitch (up or down).
- Mild roll (sideways lean), up to 20° (OQ-2).
- A neutral or near-neutral expression.

**Out of scope (v1):** see §11.

## 3. The method in brief (own words)

Andrew Loomis taught this method in *Drawing the Head and Hands* (1956). Later teachers describe it in many ways. The summary below is ours. The app draws its own diagrams (C-09).

1. **Ball.** The upper skull (cranium) is roughly a ball. You start with a circle.
2. **Side plane.** The sides of the head are flatter than a ball. You slice a flat cut off each side. The cut is an oval about two-thirds as tall as the ball. On a turned head you see the near cut as an ellipse. On a front view you see only a thin sliver of each side.
3. **Centre line.** A line runs over the ball from top to front, down the middle of the face. It shows where the head points. It moves toward the side the face turns to.
4. **Brow line.** A line goes around the ball at its "equator", through the middle of the side oval. It marks the brow ridge.
5. **Thirds.** The face has three roughly equal parts: hairline to brow, brow to nose base, nose base to chin. On the ball, the hairline lines up with the top of the side oval and the nose base with its bottom. One third is about half the height of the side oval. The chin falls one third below the nose line, outside the ball.
6. **Jaw and chin.** The front of the face below the brow is roughly flat. The jaw runs from below the ear, near the back of the side oval, forward and down to the chin. The chin is a small flat-bottomed shape on the centre line.
7. **Ears.** The ear sits just behind the vertical middle of the side oval. Its top is near the brow line and its bottom near the nose line. From the front, the ears reach about to the edge of the original circle.
8. **Features.** Eyes sit just below the brow line. The nose sits between the brow and nose lines. The mouth sits between the nose and chin lines.
9. **Turning and tilting.** All lines are drawn on a 3D form, so they wrap around it.
   - When the head tilts up, the brow line curves upward and sits above the circle's centre. When it tilts down, the line curves downward.
   - When the head turns, the centre line moves toward the turn and one side oval opens up.

Sketch (front view, own drawing, not to scale):

```
          .-''''-.
        /          \          hairline  (top of side oval)
       |   :  |  :  |
       |---:--+--:--|         brow line (ball equator)
       |   :  |  :  |
        \  :  |  :  /         nose line (bottom of side oval)
         '-.  |  .-'
            \_|_/             chin      (one third below nose line)
      ':' = edge-on side ovals   '|' = centre line
```

## 4. Inputs (from the face-landmark adapter)

The construction does not depend on any landmark library. A small adapter turns the chosen library's output into the input below. The library is chosen by the spike (ADR-0003).

Image coordinates are pixels of the upright, **non-mirrored** photo: origin at top left, x to the right, y down. "Left" and "right" mean the **subject's** left and right.

**R-IN-1.** The input holds:
- the image width and height;
- `faceCount`, the number of faces in the photo, and `faceSizes`, each face's glabella-to-chin distance in pixels, largest first (for R-IN-4 check 2);
- `confidence`, optional;
- for the face used (the largest): head pose (yaw, pitch, roll in degrees) and the named landmarks in R-IN-2.

The adapter counts faces in a separate pass, because a contour-mode pass may return only the most prominent face. Examples: ML Kit with contours off, or MediaPipe with numFaces ≥ 2. The spike ADR records how this is done.

**R-IN-2.** Named landmarks. All are 2D image points and all are required:

| ID | Name | Used for |
|---|---|---|
| L1 | Glabella (between the brows, on the midline) | brow point B |
| L2 | Nose base (where the nose meets the upper lip) | nose line, nose base mark |
| L3 | Chin (lowest midline point) | chin line |
| L4, L5 | Right / left eye outer corner | eyes |
| L6, L7 | Right / left eye inner corner | eyes |
| L8, L9 | Right / left nose wing | nose base mark |
| L10, L11 | Right / left mouth corner | mouth line |
| L12 | Mouth centre (where the lips meet) | mouth line |
| L13, L14 | Right / left jaw angle (face outline) | jaw |
| L15, L16 | Right / left chin side (outline, where jaw meets chin) | chin width |
| L17, L18 | Right / left face outline at brow height | ball size (width) |

The adapter may derive a named point from library points. For example, L1 can be the midpoint of the inner brow ends. The spike ADR records how.

**R-IN-3.** Pose sign conventions. The adapter normalises them:
- yaw > 0: the nose moves toward the image's right;
- pitch > 0: the face tilts up (chin up);
- roll > 0: the head leans clockwise in the image.

The adapter also:
- converts the library's form to these angles: MediaPipe gives a 4×4 transform matrix, and ML Kit gives Euler angles where Z is positive counter-clockwise;
- subtracts `PITCH_OFFSET`, the pitch the library reports for a face looking straight at the camera, which the spike measures;
- has tests on a generated face that fix each sign.

**R-IN-4.** Validity checks run in this order. The first one that fails gives the rejection reason. Comparisons use `EPS` = 1e-9 (R-DET-3).

| Order | Check | Reason code |
|---|---|---|
| 1 | `faceCount` = 0 | `NO_FACE` |
| 2 | `faceCount` > 1 and no clear main face: some other face is at least half the size of the largest (by glabella-to-chin distance; the adapter reports each face's size). With one clear main face, the largest face is used. | `MULTIPLE_FACES` |
| 3 | A required landmark is missing and cannot be derived, or `confidence` is given and below the adapter's threshold, or the two points of a pair in R-IN-7 are closer than 1 px | `FACE_UNCLEAR` |
| 4 | A required landmark lies outside the image | `FACE_CUT_OFF` |
| 5 | Glabella-to-chin distance < `MIN_FACE_FRACTION` × the image's shorter side, or < `MIN_FACE_PX` | `FACE_TOO_SMALL` |
| 6 | \|yaw\| > `YAW_MAX` | `TURNED_TOO_FAR` |
| 7 | \|pitch\| > `PITCH_MAX` | `TILTED_TOO_FAR` |
| 8 | \|roll\| > `ROLL_MAX` | `ROLLED_TOO_FAR` |
| 9 | The fit quality check fails (R-MOD-6) | `FIT_FAILED` |

**R-IN-5.** Bounds are inclusive. Values (decided 2026-12-01, OQ-2, OQ-3):

| Constant | Value |
|---|---|
| `YAW_MAX` | 45° (P-02) |
| `PITCH_MAX` | 20° (P-02) |
| `ROLL_MAX` | 20° |
| `MIN_FACE_FRACTION` | 0.2 |
| `MIN_FACE_PX` | 150 px |
| Confidence threshold | a setting of the adapter and library, not of this module |

Roll is an exact in-plane rotation, so the geometry works at any roll. `ROLL_MAX` is a product limit only, not a geometric one.

**R-IN-6.** A rejection returns the reason code and a translation key for a short, friendly message (P-09). Example for `TURNED_TOO_FAR`: "This face is turned too far to the side. Try a photo where you can see both eyes clearly." No construction is returned.

**R-IN-7. Coincident landmarks.** Part of check 3 (R-IN-4). The input is rejected with `FACE_UNCLEAR` if the two points of any pair below are closer than 1 px (distance < 1 − `EPS`, R-DET-3). Exactly 1 px apart is accepted.

| Pair | Line it defines |
|---|---|
| L4, L6 (right eye outer and inner corner) | `eye.r` |
| L5, L7 (left eye outer and inner corner) | `eye.l` |
| L8, L9 (right and left nose wing, the ends of the nose base) | `nose.base` |
| L10, L11 (right and left mouth corner, the ends of the mouth line) | `mouth.line` |

Consequence: the ends of each S9 and S10 line are at least 1 px apart, so they stay distinct after rounding (R-OUT-9) and merging (Appendix B). With R-MOD-8, every accepted face has at least one present line in every stage, S9 and S10 included.

## 5. Model

Model space uses units of the ball radius. The origin is the ball centre. With zero pose:
- X points to the subject's left (image right);
- Y points up;
- Z points toward the camera.

**R-MOD-1. Parts.** Canonical values are proposed defaults. OQ-9 covers tuning them.

| Part | Definition | Canonical value |
|---|---|---|
| Ball | Sphere, radius 1, at the origin | — |
| Side planes | Planes x = ±d. Each cuts a circle ("side oval") of radius 2/3 | d = √5/3 ≈ 0.745 |
| Brow point B | (0, 0, 1), front of the ball | — |
| Face plane | Plane z = 1, tangent to the ball at B. It holds N, K and C± | — |
| Latitudes | Brow y = 0; hairline y = +t_h; nose y = −t_n | t_h = t_n = 2/3 |
| Nose point N | (0, −t_n, 1) | — |
| Chin point K | (0, −t_n − t_c, 1) | t_c = 2/3 |
| Chin corners C± | (±w_c/2, y_K, 1) | w_c = 0.5 |
| Jaw angles J± | (±d, y_J, z_J), on the side planes | y_J = −(t_n + t_c/2), z_J = −1/6 |
| Ear line | x = ±d, z = 0, y in [−2/3, 2/3] | — |
| Ear | Ellipse on an "ear plane": the side plane turned outward by φ_ear about the ear line. Front edge on the ear line, top at y = 0, bottom at y = −t_n, depth 1/3 | φ_ear = 30° |
| Nose line on the face | Segment y = −t_n on the face plane, \|x\| ≤ `NOSE_HALF` | `NOSE_HALF` = 1/3 |

With canonical values, the hairline and nose latitudes touch the top and bottom of the side oval, and the brow latitude crosses its centre.

**R-MOD-2. Rotation and projection.**
- Rotation about fixed camera axes, yaw first, then pitch, then roll: `Rot = Rz(−roll) · Rx(−pitch) · Ry(yaw)`. The matrices are in Appendix A.
- Projection is weak perspective (orthographic plus scale). A model point v maps to the image point `(c.x + r·w.x, c.y − r·w.y)`, where `w = Rot·v`.
- c is the ball centre in pixels and r the ball radius in pixels.

**R-MOD-3. Pose.** Yaw, pitch and roll come from the input unchanged. The model does not re-estimate them.

**R-MOD-4. Ball fit (pass 1).** c and r come from one weighted linear least-squares solve, with the pose fixed and canonical t values. Each anchor gives `landmark ≈ c + r·proj(model point)`, which is linear in (c.x, c.y, r).

| Landmark | Model point | Weight |
|---|---|---|
| L1 | B | 1 |
| L2 | N | 1 |
| L3 | K | 0.5 (the chin varies most and a beard can hide it) |
| L17 or L18, near side | T = (±d, 0, 2/3), the front edge of the side oval at brow height | 1 |
| L17 or L18, far side | the mirror of T | 1 if \|yaw\| ≤ `WIDTH_FAR_MAX` (15°), else 0 |

The **near side** is the side turned toward the camera: the subject's right (x < 0) when yaw > 0, and the subject's left when yaw < 0. At yaw = 0, both sides count as near, and the subject's right is used where one side must be picked.

**R-MOD-5. Individual proportions (pass 2).** This rule follows the decided answer to OQ-1 (fitted). The values are fitted in this order. Each is clamped.

1. **t_n:** the 1-D least-squares value that brings N closest to L2. N lies on the face plane, so this is closed form. Clamp to [0.5, 0.85].
2. **t_c:** the same for K and L3, with t_n fixed. Clamp to [0.5, 0.85].
3. **w_c:** back-project L15 and L16 onto the face plane and keep only their x values. If \|yaw\| ≤ 15°, w_c = \|x_right\| + \|x_left\|. Otherwise w_c = 2·\|x_near\|. Clamp to [0.3, 0.8].
4. **J, near side:**
   - Let s = \|sin yaw\|. If s ≤ 0.2, z_J stays canonical.
   - If s > 0.2, back-project the near jaw-angle landmark onto its side plane to get z_bp. Then z_J = −1/6 + min(1, (s − 0.2)/0.3) · (z_bp + 1/6).
   - Clamp z_J to [−1/3, 0].
   - Then fit y_J by 1-D least squares with z_J fixed, and clamp it to [y_K, −t_n].
   - The far-side jaw angle is the mirror image (x → −x).

The hairline stays canonical, because no common landmark set marks it.

*Alternative (OQ-1 = ideal thirds):* skip steps 1–2. Keep t_n = t_c = 2/3. Steps 3–4 stay.

**R-MOD-6. Fit quality.**
- The residual is computed with the final model over the pass-1 anchors: `sqrt(Σ wᵢ·|eᵢ|² / Σ wᵢ) / r`, where eᵢ is the pixel distance between a landmark and its projected anchor.
- The fit fails if the residual is greater than `FIT_MAX_RESIDUAL` (proposed 0.15).
- The fit also fails if the image direction from L1 to L3 differs by more than `FIT_MAX_AXIS_DEG` (proposed 10°) from the image chord from projected B to projected K.
- The residual is returned with every accepted result. A `FIT_FAILED` rejection carries only its reason (R-OUT-1, R-IN-6).

**R-MOD-7. Visibility.**

| Lines | Drawn when |
|---|---|
| `ball.outline` | Always. It is an image-space circle (c, r), drawn whole. |
| Lines on the ball (`centre.ball`, `browLine.ball`, `hairline.ball`, `noseLine.ball`) | Only the parts where the turned ball normal has z > EPS. Lines between the side planes stop at \|x\| = d. |
| Lines on the face plane (`centre.face`, `noseLine.face`, `chin.line`) | Always, whole. |
| Near side oval, ear line and brow chord | Always, except a degenerate line (R-MOD-8). |
| Far side oval, ear line and brow chord | Only if \|yaw\| ≤ `SIDE_FAR_MAX` (5°). |
| Near ear and jaw | Always. Neither can be degenerate (R-MOD-8). |
| Far ear | Only if \|yaw\| ≤ `EAR_FAR_MAX` (15°). |
| Far jaw | Only if \|yaw\| ≤ `JAW_FAR_MAX` (25°), except a degenerate line (R-MOD-8). |

Hidden parts are left out. There are no dashed hidden lines in v1. Overlap by the nose or cheek is not modelled beyond the cut-offs above.

**R-MOD-8. Degenerate lines.** Any line whose image points have fewer than 2 distinct points after rounding (R-OUT-9) and merging (Appendix B) is omitted (R-OUT-4). Within the pose limits this happens only in windows of a few thousandths of a degree: about 0.002° at r = 300 px, and the window grows as 1/r. There are two cases:
- `browLine.side.{l,r}` near the exact front view (\|yaw\| and \|pitch\| both inside the window), where the chord projects to one point. `browLine.ball` is always present, so S4 still has a line.
- The far `jaw.{l,r}` when the view runs along J − C, so the segment J → C projects to one point. With canonical proportions this is near \|yaw\| ≈ 23° and \|pitch\| ≈ 15°. The near jaw never collapses: turning toward its side only moves J − C further off the view direction. So S7 still has a line.

No other line can collapse for an accepted face; S9 and S10 lines are kept apart by R-IN-7. Step planning (LM-015) and the evaluation treat an omitted line as nothing to draw or check for that step.

## 6. Stages

The construction has 10 stages, always in this order. Each line has a stable ID, a role and a `nameKey` (a translation key for its name, used in explanations such as "brow line too high").

There are two roles:
- **construction** lines are form lines, drawn firmly;
- **guide** lines are light measuring lines.

Exact curve definitions are in Appendix B.

| # | Stage ID | Lines | Role | Instruction (English draft) |
|---|---|---|---|---|
| S1 | `ball` | `ball.outline` | construction | Draw a circle for the top of the skull. |
| S2 | `sidePlane` | `side.oval.{l,r}`; `side.earLine.{l,r}` | construction; guide | Slice a flat oval off the side of the ball, then split it with a vertical line. |
| S3 | `centreLine` | `centre.ball` (top of ball → B); `centre.face` (B → K) | guide | Draw the centre line over the ball and straight down to where the chin will be. |
| S4 | `browLine` | `browLine.ball`; `browLine.side.{l,r}` (chord across the oval) | guide | Wrap the brow line around the ball through the middle of the side oval. |
| S5 | `thirds` | `hairline.ball`; `noseLine.ball`; `noseLine.face` | guide | Mark the hairline above the brow and the nose line below it, each one third of the face away. |
| S6 | `chin` | `chin.line` (C− → C+) | construction | Mark the chin one more third below the nose line. |
| S7 | `jaw` | `jaw.{l,r}` (J± → C±) | construction | Draw the jaw from below the ear down to the chin. |
| S8 | `ears` | `ear.{l,r}` | construction | Place the ear behind the side line, between the brow and nose lines. |
| S9 | `eyes` | `eye.{l,r}` | construction | Place the eyes just below the brow line. |
| S10 | `noseMouth` | `nose.base` (L8 → L2 → L9); `mouth.line` (L10 → L12 → L11) | construction | Draw the base of the nose and the line of the mouth. |

**R-ST-1.** Stages S1–S8 come from the fitted model (§5). S9–S10 are simple marks from the landmarks: they are the person's own features, not model lines (OQ-10).

**R-ST-2.** Eye shape: two circular arcs through the outer and inner corners. The bulge (sagitta) is a fixed fraction of the corner distance: 0.2 for the upper arc and 0.12 for the lower one. Each arc bulges away from the chord, along the head's up or down direction. These fractions are proposed; OQ-9 covers tuning.

**R-ST-3.** The stage list, line IDs and roles do not depend on N or on the pose. Which lines are present does depend on the pose (R-MOD-7).

**R-ST-4.** Each stage has a title key and an instruction key in the translation files (P-09). Each instruction is one or two short sentences, at most 140 characters in English. Instructions never call the app or the scoring "AI", "smart" or "intelligent" (C-08).

Keys are `construction.stage.<stageId>.title` and `construction.stage.<stageId>.instruction`, in the `construction.*` namespace of R-IN-6. Titles are short (at most 24 characters) and need no full stop. The instructions are the wording approved under OQ-12 (the table above), unchanged. Draft English texts (approved by the user 2026-12-02 in the text-drafts PR):

| # | Stage ID | `.title` | `.instruction` | Instruction length |
|---|---|---|---|---|
| S1 | `ball` | The ball | Draw a circle for the top of the skull. | 39 |
| S2 | `sidePlane` | The side plane | Slice a flat oval off the side of the ball, then split it with a vertical line. | 79 |
| S3 | `centreLine` | The centre line | Draw the centre line over the ball and straight down to where the chin will be. | 79 |
| S4 | `browLine` | The brow line | Wrap the brow line around the ball through the middle of the side oval. | 71 |
| S5 | `thirds` | Thirds of the face | Mark the hairline above the brow and the nose line below it, each one third of the face away. | 93 |
| S6 | `chin` | The chin | Mark the chin one more third below the nose line. | 49 |
| S7 | `jaw` | The jaw | Draw the jaw from below the ear down to the chin. | 49 |
| S8 | `ears` | The ears | Place the ear behind the side line, between the brow and nose lines. | 68 |
| S9 | `eyes` | The eyes | Place the eyes just below the brow line. | 40 |
| S10 | `noseMouth` | Nose and mouth | Draw the base of the nose and the line of the mouth. | 52 |

AC-17 checks these texts (each ≤ 140 characters, none matches its word pattern).

**R-ST-5. Lines that touch or coincide by design.** The evaluation spec must not count these as errors or as double lines:
- the front edge of each ear lies on `side.earLine`;
- `hairline.ball` and `noseLine.ball` end on the top and bottom of `side.oval` (with canonical t);
- `browLine.side` meets `browLine.ball` at the oval rim;
- `centre.ball` meets `centre.face` at B;
- `noseLine.face` crosses `centre.face` at N;
- `jaw` meets `chin.line` at C±.

**R-ST-6. Line names.** Each line's `nameKey` is `construction.line.<lineId>` (for example `construction.line.side.oval.l`). Names are used inside sentences such as `evaluation.find.higher` ("{line} looks too high"), in the `{lines}` list of `evaluation.note.drewAhead` and in `product.a11y.canvas`. Rules for the names:
- **Lowercase**, written as they read mid-sentence, with no article and no full stop. When a template starts with `{line}`, the translation layer upper-cases the first letter of the formatted message (a locale-aware formatter on the whole sentence, not code that joins fragments, R-PR-4).
- **Sides are named as the user sees the photo.** `.l` is the subject's left, which is on the **right** of the photo; `.r` is on the **left**. This holds because the photo is never mirrored (OQ-11) and roll is at most 20°. The user draws from the photo, so "on the right" matches their page.
- At most 45 characters each, so a finding stays short.

Draft English names (approved by the user 2026-12-02 in the text-drafts PR):

| Line ID | Stage | Name | Example finding |
|---|---|---|---|
| `ball.outline` | S1 | ball | Ball looks too big |
| `side.oval.l` / `side.oval.r` | S2 | side oval on the right / side oval on the left | Side oval on the right looks too small |
| `side.earLine.l` / `side.earLine.r` | S2 | side line on the right / side line on the left | Side line on the left looks too far left |
| `centre.ball` | S3 | centre line over the ball | Centre line over the ball looks too far right |
| `centre.face` | S3 | centre line down the face | Centre line down the face: not found |
| `browLine.ball` | S4 | brow line | Brow line looks too high |
| `browLine.side.l` / `browLine.side.r` | S4 | brow line across the side oval on the right / brow line across the side oval on the left | Brow line across the side oval on the right looks too low |
| `hairline.ball` | S5 | hairline | Hairline looks too high |
| `noseLine.ball` | S5 | nose line around the ball | Nose line around the ball looks too low |
| `noseLine.face` | S5 | nose line across the face | Nose line across the face: only part of it matches |
| `chin.line` | S6 | chin line | Chin line looks too low |
| `jaw.l` / `jaw.r` | S7 | jaw line on the right / jaw line on the left | Jaw line on the left looks too far right |
| `ear.l` / `ear.r` | S8 | ear on the right / ear on the left | Ear on the right looks too big |
| `eye.l` / `eye.r` | S9 | eye on the right / eye on the left | Eye on the left looks too high |
| `nose.base` | S10 | base of the nose | Base of the nose looks too far left |
| `mouth.line` | S10 | mouth line | Mouth line looks too low |

The longest name ("brow line across the side oval on the right") has 43 characters. The names follow the stage instructions: S8 calls `side.earLine` the "side line".

## 7. Steps (N = 3–10)

**R-STEP-1.** Steps are contiguous groups of stages, in order. Each stage belongs to exactly one step. The table is fixed. Each row splits one group of the row above it (nested):

| N | Steps (stage numbers) |
|---|---|
| 3 | [1 2 3 4] [5 6 7 8] [9 10] |
| 4 | [1 2 3 4] [5 6] [7 8] [9 10] |
| 5 | [1 2] [3 4] [5 6] [7 8] [9 10] |
| 6 (default) | [1 2] [3 4] [5 6] [7 8] [9] [10] |
| 7 | [1 2] [3 4] [5 6] [7] [8] [9] [10] |
| 8 | [1] [2] [3 4] [5 6] [7] [8] [9] [10] |
| 9 | [1] [2] [3] [4] [5 6] [7] [8] [9] [10] |
| 10 | [1] [2] [3] [4] [5] [6] [7] [8] [9] [10] |

**R-STEP-2.** The target of step k holds every present line of steps 1..k (cumulative). The **new lines** of step k are the present lines of its own stages. The evaluation spec scores only those.

**R-STEP-3.** A step has one title key and one instruction key per stage, in stage order. The UI shows them in that order.

**R-STEP-4.** An N outside 3–10 is a programming error. The function throws, and the UI never offers such a value.

## 8. Output

**R-OUT-1. API.** There are two functions:
- `construct(input, options?)` returns `{ ok: false, reason, messageKey }` or `{ ok: true, model, stages }`. `options.proportionMode` is `'fitted'` (default, OQ-1) or `'ideal'`.
- `planSteps(stages, N)` returns `steps`.

The construction does not depend on N.

**R-OUT-2. Model.** `model` holds:
- `frame` = { c, r, roll };
- yaw and pitch;
- t_h, t_n, t_c, w_c and J;
- the fit residual;
- the proportion mode used.

**R-OUT-3. Lines.** Each line is `{ id, stageId, role, nameKey, closed, segments, segmentsHead }`.
- `segments` is a list of polylines of `[x, y]` image points. Visibility can split a line into several polylines.
- `segmentsHead` holds the same points in head-normalised coordinates, rounded to 1e-4: `q = rotCCW(roll)((p − c)/r)`. That is the offset from the ball centre in ball radii, with roll removed, and with y still pointing down.

**R-OUT-4. Hidden lines.** A line with no visible part for this pose, or with fewer than 2 distinct points after rounding and merging (R-MOD-8), is left out of `lines`, `newLineIds` and `targetLineIds`. Downstream (LM-015 step plan, evaluation), a missing line means nothing to draw or check.

**R-OUT-5. Alignment anchors.** The evaluation spec may use `ball.outline`, `centre.ball` and `centre.face` to line a drawing up with the target. These three lines are present for every valid pose.

**R-OUT-6. Steps.** Each step is `{ index, stageIds, titleKeys, instructionKeys, newLineIds, targetLineIds }`.

**R-OUT-7. Stroke weight.** Weights are relative: guide = 1, construction = 2. The design system maps them to pixels. The UI may highlight new lines.

**R-OUT-8. Sampling and clipping.** Appendix B gives the details:
- Curves are sampled at fixed angles in model space. A closed curve starts at a fixed angle, runs in one direction, and includes its end point.
- Straight model segments are output as their two end points.
- Lines made from landmarks use only their landmark points; eye arcs use 16 intervals each.
- Visibility splits happen at the exact crossing.

**R-OUT-9. Rounding.** Image coordinates are rounded with `Math.round(v * 100) / 100`, and −0 is turned into 0.

**R-OUT-10.** The output is plain, JSON-serialisable data with no image pixels. It stays on the phone like any face data (C-07).

## 9. Determinism

**R-DET-1.** `construct` and `planSteps` are pure functions: no randomness, no clock, no I/O, no global state.

**R-DET-2.** On one JavaScript engine, the same input gives exactly the same output. Stored reference fixtures are compared with a tolerance of 0.02 px, because engines can differ in the last bit.

**R-DET-3.** Every threshold comparison uses `EPS` = 1e-9: "greater than X" means > X + EPS. Bisections and searches use a fixed iteration count. Ties go to the lower value.

## 10. Acceptance criteria

Tests use two kinds of input:
- **synthetic landmarks**: the model is projected with known parameters, and the result is used as input (round trip);
- **fixtures** from generated test faces (P-11). No real faces (C-09).

"Up" means the head's up direction in the image, with roll removed.

| ID | Given | When | Then |
|---|---|---|---|
| AC-1 | Synthetic canonical landmarks; any pose within bounds; c and r chosen so that checks 1–8 pass | `construct` | c within 0.01 r; r within 1 %; residual < 0.01 |
| AC-2 | yaw = pitch = roll = 0 | `construct` | `centre.face` and the visible `centre.ball` are vertical within 1°. Both side ovals are drawn as vertical slivers. |
| AC-3 | roll = θ, yaw = pitch = 0 | `construct` | `centre.face` is θ ± 1° from vertical, clockwise for θ > 0 |
| AC-4 | Any valid input | `construct` | Along up: hairline, brow, nose line and chin points on the centre line are strictly ordered top to bottom |
| AC-5 | Ideal mode; \|pitch\| ≤ 2°; yaw = roll = 0 | `construct` | For the gaps hairline–brow, brow–nose and nose–chin on the centre line: max/min − 1 ≤ 3 % (derivation in Appendix C) |
| AC-6 | yaw ≥ 6°, any valid pitch, roll = 0 | `construct` | B is right of c. Exactly one side oval is drawn, left of c. Mirror case for yaw ≤ −6°. |
| AC-6b | pitch = roll = 0; yaw = 4.99° and 5.01° | `construct` | Two side ovals, then one |
| AC-7 | pitch > 2°, yaw = roll = 0 | `construct` | B is above c, and the middle of `browLine.ball` is above the chord between its ends. The reverse holds for pitch < −2°. |
| AC-8 | \|pitch\| ≤ 5° | `construct` | Each drawn ear's extreme points along up lie within 0.05 r of where the brow latitude and the nose latitude cross that side's ear line |
| AC-9 | yaw = pitch = roll = 0 | `construct` | Both ears are drawn. Their outer edges lie 0.85–1.0 r from c horizontally. |
| AC-10 | yaw = 15° vs 15.01°, and 45° | `construct` | Far ear drawn at 15°; not drawn at 15.01° or 45°. The far jaw follows the same pattern at 25°. |
| AC-11 | Each rejection case in R-IN-4 | `construct` | The matching reason code. When several fail, the first in table order wins. |
| AC-11b | Otherwise valid input; in turn L4 = L6, L5 = L7, L8 = L9 and L10 = L11 (R-IN-7); then each of these pairs exactly 1 px apart | `construct` | Each coincident pair gives `FACE_UNCLEAR`. At 1 px apart the input is accepted, and `eye.r`, `eye.l`, `nose.base` and `mouth.line` are present. |
| AC-12 | \|yaw\| = `YAW_MAX`, \|pitch\| = `PITCH_MAX` and \|roll\| = `ROLL_MAX` exactly | `construct` | Not rejected for pose |
| AC-13 | Every N in 3–10 | `planSteps` | The steps cover S1–S10 exactly once, in order, as in R-STEP-1. The partition for N+1 refines the one for N. |
| AC-14 | N = 6 | `planSteps` | Steps are [S1 S2] [S3 S4] [S5 S6] [S7 S8] [S9] [S10] |
| AC-15 | Any N, any step k | `planSteps` | targetLineIds(k) = targetLineIds(k−1) ∪ newLineIds(k). The new lines of different steps never overlap. |
| AC-16 | The same input run twice; then `planSteps` with every N | — | Identical output. The union of every step's new lines is the same for every N. |
| AC-17 | The English translation file | scanned | Every stage title and instruction exists and is ≤ 140 characters. No stage title or instruction matches `/\b(ai\|smart\|intelligen\w*)\b/i`. (Other app text may honestly say "rule-based, not AI"; the app-wide wording rule C-08 is checked in review.) |
| AC-18 | Property test: random valid poses, canonical and clamped-extreme proportions | `construct` + `planSteps(N)` for all N | No NaN. Every point lies within the image extended by r on each side. Every step has at least one present new line. The set of absent lines is exactly the set R-MOD-7 gives for the pose, plus any degenerate line under R-MOD-8. |
| AC-19 | Fixtures from generated faces | `construct` | `browLine.ball`, `noseLine.face` and `chin.line` pass within 0.05 r of L1, L2 and L3. At \|yaw\| ≤ 5°, c is within 0.1 r horizontally of the midpoint of L17 and L18. |

Fixtures at ±45° yaw and ±20° pitch exist and are tier A renders with exact, known poses ([ADR-0009](../adr/0009-test-faces.md) §1), subject to the landmark-spike gate in ADR-0009 §5: a pose the landmark model fails on falls back as that section says.

The user also reviews the sketch drawn over each fixture on a phone and approves these reference images (P-16).

## 11. Out of scope (v1)

- Profile views and extreme angles (yaw beyond `YAW_MAX`, pitch beyond `PITCH_MAX`).
- Bodies, necks and shoulders; the Loomis mannequin (P-01).
- Hair masses, beards and glasses as drawn shapes.
- Strong expressions (open mouth, squinting) and any correction for them.
- Several faces in one construction; non-human or stylised faces.
- Detailed features (eyelids, nostrils, lips, inner ear), eye sockets, cheekbone planes, shading.
- Perspective distortion from very close selfies (weak perspective only).
- Dashed hidden lines; occlusion beyond the yaw cut-offs.

## 12. Decisions on the open questions (user, 2026-12-01)

| ID | Question | Decision |
|---|---|---|
| OQ-1 | Thirds: this person's or Loomis's ideal? | **Fitted and clamped**, with the width anchor (R-MOD-5 as written; `proportionMode` default `'fitted'`). |
| OQ-2 | Roll limit; meaning of "tilt" | **`ROLL_MAX` = 20°**; "tilt" in P-02 means pitch (up or down). |
| OQ-3 | Minimum face size | **Glabella-to-chin ≥ 0.2 of the shorter side and ≥ 150 px**; the confidence threshold is an adapter/library setting. |
| OQ-4 | Stage list and steps table | **As drafted** (approved with §6 and §7). |
| OQ-5 | Hairline | **Shown at canonical height as a guide line.** |
| OQ-6 | Several faces | **Use the largest face when every other face is less than half its size; otherwise reject** (R-IN-4 check 2). |
| OQ-7 | Glasses, beards, fringes, headwear | **Accepted silently in v1**; `FIT_FAILED` catches photos where they spoil the fit. |
| OQ-8 | Far jaw at large yaw | **Drawn up to `JAW_FAR_MAX` (25°)**, hidden beyond. |
| OQ-9 | Proportion and limit defaults | **Keep the proposals, tune once on the reference faces, record the final values in an ADR, and freeze them before calibration (P-12).** |
| OQ-10 | Features (S9–S10) | **Simple marks from the landmarks**; Loomis-style feature forms are a later feature. |
| OQ-11 | Mirrored selfies | **Un-mirrored before construction** (capture or adapter); the user draws from the non-mirrored photo. |
| OQ-12 | Stage instruction wording | **Approved**, with S5 reworded: "Mark the hairline above the brow and the nose line below it, each one third of the face away." |

## Appendix A. Rotation matrices

The camera axes are X right, Y up and Z toward the viewer. `Rot = Rz(−roll) · Rx(−pitch) · Ry(yaw)`, with:

```
Ry(a)  = [ cos a   0   sin a ]   Rx(-a) = [ 1    0      0    ]   Rz(-a) = [  cos a  sin a  0 ]
         [ 0       1   0     ]            [ 0  cos a  sin a  ]            [ -sin a  cos a  0 ]
         [ -sin a  0   cos a ]            [ 0 -sin a  cos a  ]            [  0      0      1 ]
```

Where the axes go for a positive angle θ, with the other two angles at 0:

| Angle θ > 0 | (0, 0, 1) nose direction → | (1, 0, 0) subject's left → | Seen in the image |
|---|---|---|---|
| yaw | (sin θ, 0, cos θ) | (cos θ, 0, −sin θ) | nose moves right |
| pitch | (0, sin θ, cos θ) | (1, 0, 0) | nose moves up |
| roll | (0, 0, 1) | (cos θ, −sin θ, 0) | head leans clockwise |

## Appendix B. Curve definitions and sampling

Angles step by 2°. Every arc includes its exact end angles. A closed curve runs from 0° to 360° inclusive.

| Line | Points (model space unless noted) |
|---|---|
| `ball.outline` | Image space: (c.x + r cos θ, c.y + r sin θ), θ from 0° (image right), increasing clockwise on screen |
| `side.oval.s` (s = ±1) | (s·d, (2/3) sin θ, (2/3) cos θ), θ from 0° (front edge) |
| `side.earLine.s` | Segment (s·d, 2/3, 0) → (s·d, −2/3, 0) |
| Latitude at height t (brow, hairline, nose) | ρ = √(1 − t²); (ρ sin θ, t, ρ cos θ), θ from −θm to +θm, θm = asin(min(1, d/ρ)) |
| `browLine.side.s` | Segment (s·d, 0, 2/3) → (s·d, 0, −2/3) |
| `centre.ball` | (0, sin θ, cos θ), θ from 90° (top) to 0° (B) |
| `centre.face` | Segment B → K |
| `noseLine.face` | Segment (−`NOSE_HALF`, −t_n, 1) → (`NOSE_HALF`, −t_n, 1) |
| `chin.line`, `jaw.s` | Segments C− → C+ and J_s → C_s |
| `ear.s` | b = 1/6 + (1/6) cos θ, y = −t_n/2 + (t_n/2) sin θ; point (s·(d + b sin φ_ear), y, −b cos φ_ear) |
| `eye.s` | Upper arc outer → inner corner, then lower arc inner → outer corner; 16 intervals each (R-ST-2) |

**Clipping.**
- A point on the ball is visible when its turned normal has z > EPS.
- Between two samples where visibility changes, the crossing is found by bisection on θ with 30 iterations. The crossing point is added as a segment end.
- A segment with fewer than 2 points is dropped.
- After rounding, a point equal to the previous point is dropped from `segments` and `segmentsHead`.
- A line with fewer than 2 distinct points after rounding and merging is omitted (R-MOD-8).

**Back-projection.** Under orthographic projection, a pixel and a known model plane give a 2×2 linear system. The planes used are the face plane, and the side plane, which is used only when \|sin yaw\| > 0.2, so the system is well conditioned. The face-plane normal always has z ≥ cos 45° · cos 20° ≈ 0.66.

## Appendix C. Derivation for AC-5 and AC-4

With yaw = roll = 0 and pitch p, the "up" value of a model point (0, y, z) is y cos p + z sin p.

| Point | Up value |
|---|---|
| B | sin p |
| N | −t_n cos p + sin p |
| K | −(t_n + t_c) cos p + sin p |
| Hairline H = (0, 2/3, √5/3) | (2/3) cos p + 0.745 sin p |

The gaps are:
- B − N = t_n cos p;
- N − K = t_c cos p;
- H − B = (2/3) cos p − 0.255 sin p.

At \|p\| ≤ 2°, the last gap differs by at most 1.4 % from the others, which is within 3 %. At \|p\| ≤ 20°, H − B ≥ 0.539 > 0 (the minimum, 0.5394, is at \|p\| = 20°), and the other gaps are positive, so the order in AC-4 holds.

## Sources

Descriptions of the method, paraphrased; no text or images copied:

- Andrew Loomis, *Drawing the Head and Hands*, Viking Press, 1956 (bibliographic record): <https://openlibrary.org/works/OL11359032W>
- Proko, "How to Draw the Head – Front View" (side plane about two-thirds of the ball's height; half the side plane equals one third; brow position with tilt; ears in the middle third): <https://www.proko.com/course-lesson/how-to-draw-the-head-front-view/>
- Fine Art Tutorials, "Loomis Method" (ball, cross lines, side ellipse, thirds, ear in the lower quarter of the side ellipse): <https://finearttutorials.com/guide/loomis-method/>
- Jeff Searle, "The divided ball and plane method" (side oval aligned with hairline and nose line, ear line, jaw toward the chin): <https://jeffsearle.blogspot.com/2015/09/the-divided-ball-and-plane-method.html>
- Art in Context, "Loomis Method" (side circle sets the turn): <https://artincontext.org/loomis-method>
- Andrew Loomis (biography): <https://en.wikipedia.org/wiki/Andrew_Loomis>

The model values in §5 and Appendix B (d = √5/3, the face plane at z = 1, φ_ear, the clamps, the cut-offs and the thresholds) come from the proportions above. They are this spec's own choices and need confirming on reference faces (OQ-9).
