# Course guidelines for the BEAT project

What the CSC_51052 course (Data Visualization, E. Pietriga, 2026-27) teaches that applies to our project, and how it maps
onto what we have built. Written from the 8 lecture decks (s01–s08) and the lab material (slides, instructions and code,
s01–s08). Use it as a checklist whenever we design or review a view.

Each rule says where it comes from: `L3` = lecture of session 3, `P5` = lab ("petite classe") of session 5.

- **Must**: the course says it explicitly, or a reviewer from the course would flag it if it is missing.
- **Should**: good practice taught in the course that fits our data.
- **Could**: an idea from the course that we may use if time allows.

---

## 1. What the course expects from the project

| Item | What we know | Source |
|---|---|---|
| Project | "Visualize a dataset of your choice", groups of 2–4, mostly programmatically generated visualizations | L1 |
| Milestone 1 | Dataset validated on Moodle (done) | L2 |
| Flipped classroom | ~10 min discussion per group with all members; the last one is **Nov 20** (BEM 102-2007). Bring a working demo and our open questions | L3 |
| Final lab s09 | Individual technical lab on **Nov 27**, open-ended, **must use D3 or Vega-Lite** | L1 |
| Deadline / format of the project | Not in the slides: check Moodle and `enseignement.polytechnique.fr/informatique/CSC_51052/ip.html` (past sample projects are there too) | L1 |
| GenAI | "Used blindly, GenAI is not your friend": we must be able to explain every design choice and every line of the pipeline ourselves | L1 |

Design process the course recommends: the design space is huge and there is no systematic method, so design is
**exploratory and iterative** (sketch, build, look, revise), grounded in perception theory, and aesthetics matter
("attractive things work better") (L1).

## 2. Our data in the course's vocabulary (L2, L3)

Describing the data this way is what the course expects in a presentation or report: data types decide encodings and tasks.

| Element | Type (Munzner) | Notes |
|---|---|---|
| Actor (10) | categorical, key | individual differences are large: the main "noise" we must show, not hide |
| Emotion (7 + neutral) | categorical, key | neutral is the **baseline** of every comparison |
| Body part (5 groups of joints) | categorical, key, with a **tree structure** (joint hierarchy) and a natural spatial order head → legs | the grouping is our choice and changes the patterns (§6) |
| Recording (24 neutral + 6–9 per emotion per actor) | categorical, key | same recording number = same text for all actors |
| Time / word in the text | ordered key (time-series) | words give a shared time base across actors |
| Speed (arm lengths/s) | quantitative, **ratio** attribute | log scale is natural (P2, P3) |
| Ratio to own neutral | quantitative, **diverging** around ×1 | log scale makes it symmetric: ×2 and ×0.5 at the same distance (L6) |
| Number of actors above ×1 | count, frequency framing | "8 of 10 actors" (L4) |

Dimensions (they group/filter items): actor, emotion, body part, recording, time. Measure (answers the question): speed or
ratio (L3). We have many more dimensions than strong channels, so each view must **pick a subset** and use
**interaction to navigate the rest** (L3).

The questions our views answer, in the course's list (L1): *how do groups differ* (emotions vs neutral), *how is a measure
distributed* (across actors), *how does an attribute vary continuously* (speed over time), *how are objects related*
(which body parts change together).

## 3. Encoding (L2)

**Must**
- Most important comparison → **position on a common, aligned scale** (best channel). Less important variables go to weaker
  channels (color, size, shape). Ranking for ordered data: position aligned > position unaligned > length > angle > area >
  luminance/saturation > curvature > volume.
- Categorical identity: spatial region > hue > motion > shape. Hue is **not ordered**: never use emotion hues to mean
  "more/less".
- **≤ 7 categorical hues** for association/selection. We have exactly 7 emotions + neutral gray: at the limit, so no
  extra hues for anything else. Our palette was checked for color-vision deficiency (adjacent pairs); keep checking any
  new color (1 in 20 people, simulators: Chrome devtools, davidmathlogic).
- **No rainbow** color scales. Sequential scales vary mainly in lightness; **diverging scales** (for data around a central
  value, like our ×1) have a neutral color in the middle.
- Area encodings: map value to area, not to radius (r ∝ √v).

**Should**
- Use Gestalt on purpose: proximity is stronger than color similarity (rows that belong together must be close);
  connectedness (the line joining one actor's dots across rows); **common fate** (things that move together are seen as a
  group: relevant for the animated skeletons).
- Separable channel pairs (position + hue) are fine together; avoid integral pairs when values must be read separately.
- Transparency helps with overlaps but interferes with color reading.
- Blur or wiggle can encode uncertainty (L2), but only if explained.

## 4. Variability and uncertainty (L4) — the most important section for us

The course treats "advanced representations including uncertainty" as a core topic. Our main result (emotions change
movement *on average*, but actors differ a lot) is about variability, so this is where we can do well or badly.

**Must**
- **Always say what a band or bar represents** (SD, SE, CI, IQR, min–max, and the level). Our bands are the IQR of 10
  actors ("middle half of the actors"): every view must say so in its legend or text.
- **Show the data together with the summary**: with few items (10 actors) plot every raw point (jittered) plus the summary
  (P4 does exactly this: jittered points + box plot + mirrored density). Box plots alone hide sample size and shape
  (Matejka 2017); Anscombe's quartet (L1) is the reason.
- Avoid **deterministic construal**: people read an interval as hard min/max limits. Prefer graded bands or showing the
  points.
- Don't imply significance from non-overlapping bands. If we want to say "emotion X differs from neutral", show the
  **distribution of the differences** (our ratio view is exactly that), not two overlapping bands.

**Should**
- **Frequency framing**: "8 of 10 actors move their hands faster" is easier to grasp than a probability (L4).
- Make clear which layer of variability is shown: between actors (dots), within actor between recordings (now shown on click in Speed/Ratio),
  within a recording over time (over-time view).
- Sparse data → raw points (+ violin only if there are enough points; with 10 actors, no violin).
- Smoothing is a model: state the window width and that it is centered (L5).

**Could**
- **Hypothetical outcome plots** (HOPs): animate through possible outcomes (e.g., one recording at a time) to make
  variability felt; hard switch or quick fade, no morphing; outcomes must be representative (L4).
- ECDF when one-sided questions matter ("what share of actors exceeds ×1.5").

## 5. Comparison and multivariate views (L3, L6, L8)

**Must**
- **Small multiples**: same scales and axes in every panel, logical ordering, comparable encodings (L3, Tufte).
- Three ways to compare (L6, Bostock): **juxtapose** (side by side), **superpose / swap** (same space, or animate between),
  **explicitly encode the difference**. For "emotion vs neutral" the explicit difference is the most direct; for
  multiplicative change use **log(b/a)**, which is symmetric (our ratio axis).
- Log scales for ratios; on a log scale bars are only acceptable with origin at ×1; for amounts on a log scale use dots,
  not bars (L4).
- **Do not truncate bar axes**. Position-based charts (dots, lines) may be truncated, but mark it (our triangles at the
  axis edge are such a mark) (L4).
- Proportional ink: filled areas must be proportional to the values (L4).

**Should**
- **Direct labeling** instead of legends whenever possible (L4): labels next to rows and lines, not in a separate box.
- Redundant encoding (row position + color for emotion) helps (P3).
- Matrix views with small glyphs per cell (ZAME, L8): occupancy color, band, Tukey box, tiny histogram. This is the
  natural form for an **emotion × body-part overview** where each cell summarizes 10 actors.
- Correlograms (L4) if we want to show which body parts change together.
- Dimensionality reduction (PCA/MDS/t-SNE, L4) only with care: t-SNE distances and cluster sizes are not reliable.

## 6. Aggregation choices (L3, L6, L8)

- The level of aggregation changes the pattern (modifiable areal unit problem, L6). Our 5 body parts, the median over time
  and the mean over recordings are aggregation choices: document them in the "What is measured" text and, where cheap,
  let the user go one level deeper.
- Item reduction strategies: **aggregate**, **filter**, **navigate** (L6, L8). "Search, show context, expand on demand"
  (van Ham & Perer, L8): an overview with context, details on request.
- Binning and smoothing parameters create or hide features (L3): if a parameter matters, say its value, or let users change
  it.

## 7. Time and animation (L5, P5, P7)

**Must**
- Know which mapping each view uses: **time-to-space** (time on an axis: precise, supports comparing moments) vs
  **time-to-time** (animation: costs no space but is bad for precise comparison) (L5). Our skeleton playback is
  time-to-time, the strip chart is time-to-space, the playhead links them (like the ALMA example in L5).
- Many series → **spaghetti**: use small multiples, or highlight one series over the others in the background (L5).
  We do the second (followed actor over the band).
- Moving average: width = loss of detail, position = lag → **centered window**, width stated (L5).
- Animated transitions must keep **object constancy** (the same item stays the same mark) and, for complex changes, be
  **staged** (Heer & Robertson 2007): one change at a time (fade legend → move → reshape → recolor) (L5, P5, P7).

**Should**
- Roles of animation (Chevalier et al. 2016, L5) that justify ours: keeping context during navigation, engagement ("hooking
  the user"), and **data encoding: encoding emotion** and conveying uncertainty. Animation must have one of these roles,
  never be decoration only.
- Animation of changing views: highlight changes, track entities, **stabilize layout** (L8, dynamic networks).
- Interaction for long time-series: overview + detail, focus + context, dynamic queries on a time window (L5, L6).

## 8. Interaction (L1, L3, L5, L6, L8; P2, P3)

**Must**
- Shneiderman's mantra (L1, P1): **overview first, zoom and filter, details on demand**.
- Details on demand through tooltips (P2, P4, P7 all add `<title>` or tooltips), never as the only way to get key info.

**Should**
- **Coordinated multiple views, brushing & linking** (L1, L3, P3): selecting something in one view highlights it in the
  others (actor highlight across rows is a first step; skeleton ↔ chart is another).
- Dynamic queries and filtering (L5, L8).
- Highlight + context (gray the rest) instead of removing items (L5, L8).
- Multi-scale navigation: pan & zoom (temporal separation), overview + detail (spatial separation), focus + context
  (integration) (L6).

## 9. Text, labels, honesty

- Every chart: title that states the question or the finding, axis labels with units, scale type ("log scale"),
  what each mark is (one dot = one actor), what each band is (L4, P2).
- Explain the baseline (neutral) and known confounds in plain words (neutral recorded first: block effect).
- Prefer labels in the chart (direct labeling) to legends (L4).
- 3D only if motivated (Elmqvist's rules, L3): our skeleton is 3D data shown as 2D projections; keep views fixed (no
  free 3D navigation), avoid perspective and tilted text.

## 10. Implementation conventions from the labs (P1–P8)

These are the patterns the teaching team knows and will look for; they are also what we will need on Nov 27.

- D3 v7 data joins: `selectAll().data(data, key).join(...)` / enter–exit; **use a key function** (actor id) so
  transitions keep object constancy (P2, P5).
- Scales for everything (position, color, size): `scaleLinear`, **`scaleLog` for ratio data** (P2, P3), `scaleSequential`
  with perceptual interpolators (Viridis) for quantitative color (P6, P7); pay attention to the interpolation of color
  scales (P2).
- Group marks in `<g>` layers (background/reference lines first, data on top) (P1, P2).
- Reference lines for meaningful values (1 M_sun, 1 M_jup in P2 → our ×1 neutral line).
- Juxtaposed groups via `transform="translate(...)"`, jittered raw points + box plot + density (P4).
- Transitions: `.transition().duration().delay((d,i)=>...).ease()`, chained transitions for **staging**, `.end().then()`
  to run code after all marks finish, `interrupt` handling (P5, P7).
- Loading: `d3.csv/json` with Promises, `Promise.all` for several files, a local web server (`python -m http.server`) and
  relative URLs (P1, P6). Our `.js` data files are a deliberate exception so the page opens by double-click; mention it.
- Vega-Lite (P3, P6): declarative specs, `vconcat` + selections for brushing & linking, layers, transforms. Useful for quick
  exploratory charts (and allowed in s09).
- Desaturated categorical palettes (interpolate to white) with darker labels of the same hue (P8); trim long labels and
  give the full text in `<title>` (P8).

## 10b. Visual style (site-wide)

Not in the slides as rules, but the common practice of data-vis style guides (Urban Institute, BBC, Datawrapper,
Tufte's data-ink idea from the course books) and consistent with L1 ("attractive things work better") and L2 (color for
data). The tokens live at the top of `web/style.css`.

- **Color**: saturated color only for data (the 7 emotions + neutral gray). The interface (selected buttons, playhead,
  focus) uses ink and grays, so it never competes with or gets confused with an emotion.
- **Hierarchy**: data marks are the strongest ink on the page; the picker skeleton, gridlines and frames stay light.
  Charts sit on a plain surface without borders.
- **Type**: Ubuntu throughout titles, text, UI and numbers (group request, Nov 19); tabular figures everywhere. One scale: 12 / 14 / 16 / 20 / 25 / 32 px. Body 16 px; explanations at 14 px in
  ink (not gray) with lines ≤ 70 characters.
- **Spacing**: multiples of 4 px (4, 8, 12, 16, 24, 32, 48). **Radii**: 6 px controls, 10 px panels, pills for chips.
- **Contrast**: text ≥ 4.5:1 and graphical marks ≥ 3:1 against their background (WCAG), in light and dark mode.
- The dark "stage" of the menu is the one deliberate exception: it is the opening scene of the site.

## 11. Checklist for any new or changed view

1. Which question from §2 does it answer, and for whom? Is it stated in the title?
2. Is the most important comparison on an aligned common position scale?
3. Are all 10 actors visible as points, with the summary on top, and is the summary named (IQR, median)?
4. Is the baseline (×1 neutral) drawn and labeled? Is the scale type said (log)?
5. Are colors only the 7 emotion hues + neutral gray, used as identity, never as order? If a quantitative color is needed,
   is it sequential/diverging (not rainbow) and distinct from the emotion hues?
6. Are labels direct, axes titled with units, truncation marked?
7. Does every animation have a role (context, engagement, encoding emotion, uncertainty)? Are transitions staged and keyed?
8. Overview → filter → details on demand: can the user get from the overview to one actor's detail and back?
9. Are aggregation, smoothing and data caveats explained in the text?
10. Is the code idiomatic D3 (joins with keys, scales, `<g>` layers) so we can explain it on Nov 27?

---

## Appendix: the current site against these guidelines (Nov 14, 2026)

Proposals only, nothing applied yet. Ordered by expected value for the project.

### Already in line with the course
- Rows chart (`web/js/rows.js`): one dot per actor + IQR band + median on a shared log axis = "show the data + summary"
  (L4, P4); ×1 reference line; triangles at the edge = truncation mark (L4); deterministic jitter keeps the layout stable;
  "8 of 10 actors" = frequency framing (L4); direct row labels (L4); explanation of band and dots in the text (L4).
- Ratio view = explicit encoding of the multiplicative difference on a symmetric log axis (L6).
- Over-time view: time-to-space chart + time-to-time skeleton linked by a playhead (L5); one followed actor over the band
  instead of spaghetti (L5); words as a shared time base.
- Menu skeletons: same actor and same scale for all cards (common scale, L2); animation with the "encoding emotion" and
  engagement roles (L5).
- Colors: 7 categorical hues + gray, CVD-checked, used only for identity (L2).

### Proposed changes
1. **Add an overview first** (L1 mantra, L3 small multiples, L8 ZAME). Today the user must choose one emotion, then one
   body part, before seeing any result. Proposal: a 7 × 5 grid (emotions × body parts), each cell a tiny strip of the 10
   actors' ratios on the same log axis with the ×1 line (position, not color, so it stays readable and does not fight the
   emotion hues). Clicking a cell opens the current detail view. This is the single biggest gap with the course.
2. **Animated, keyed transitions between states** (L5, P5, P7). Now every change redraws the SVG from scratch
   (`selectAll("*").remove()`). Use data joins keyed by actor and emotion so that Speed ↔ Ratio moves each dot to its new
   position, and "+ Add emotion" makes a new row enter while the others slide, with staging (axis first, then dots).
3. **Smoothing text** (L5): checked, the page is right. `export_web_time.py` applies a centered 0.5 s moving average and
   `timeview.js` a second centered 0.5 s one, about 1 s in total. Still worth saying "centered" in the text. One detail:
   `np.convolve(mode="same")` in the export pads with zeros, which lowers the first and last 0.2 s.
4. **Show the within-actor variability** (L4). Each actor's dot is a mean over 6–9 recordings, but that spread is never
   shown. When an actor is highlighted, draw their individual recordings as small ticks on their rows (needs a per-recording
   export from the processed data). This answers the obvious question "is this actor's dot reliable?".
5. **Make the ratio the default comparison** (L6). The question is "how does emotion change movement", which the course
   says is best answered by encoding the difference explicitly. Keep Speed as the second tab (it shows the baseline levels).
6. **Brushing & linking skeleton ↔ chart** (L1, L3). Color or thicken the body parts of the picker skeleton by the median
   ratio of the current emotion, so the picker itself becomes a mini overview; hovering a row could highlight the parts.
   If color is used, it must be a diverging scale with a neutral center that cannot be confused with the emotion hues
   (or use line width instead).
7. **Data caveats on the page** (L4 honesty, §9): the block effect (neutral recorded first) and the dashed catherine
   tracking should be explained in a short "limits" note, visible from every view.
8. **Expand on demand** (L8, L6): a way to split a body part into its joint groups (e.g., hands → wrists vs fingers), since
   the 5-part grouping is an aggregation choice that can hide patterns.
9. **Over-time navigation** (L5, L6): for long readings an overview strip of the whole text with a brushable window
   (overview + detail).
10. **Face page** (`face.html`) should get the same treatment once the body page is stable (same rows chart, same
    principles), or be left out of the final presentation if time is short.
11. **For Nov 20**: show the menu → emotion → over-time flow, then ask the teacher about (a) the overview grid idea,
    (b) how much statistical uncertainty they expect us to show, (c) the final deliverable format and deadline.

## Implementation decisions (Nov 19, 2026)

- The overview grid remains a question for the professor; expanding joint groups is deferred.
- Persistent actor/emotion joins and staged axis → dot transitions now apply to Body and Face (L5, P5, P7). Hover
  changes emphasis without replacing dots; explicit selection has a visible Clear selection button and Escape support.
- Clicking an actor in the main Speed/Ratio chart shows individual recordings as ticks and in a table (L4). The export
  averages the same groups per recording as the summary dots; ratio ticks use the actor's mean neutral speed. These
  show variation between recordings, not confidence intervals or population uncertainty.
- The time view now provides a full-reading context strip, brushable interval and equivalent number inputs (L5/L6).
  Zoom retains a fixed vertical scale for the same emotion/part; the playhead, words and skeleton stay synchronized.
- Speed remains the default. Skeleton encoding and the current limits text remain unchanged by explicit group decision.
- Ubuntu replaces all three font families on both active pages, at the group's request.

## Follow-up interface decisions (Nov 19, 2026)

- Body and Face now share the emotion screen, actor linking and comparison controls (L1/L3 coordinated views).
  The old separate Body view is removed; `face.html` redirects. Face provides absolute movement/intensity and ratios,
  plus individual recordings. No time view is shown for Face before its timeline data exist.
- Absolute face values use aligned linear axes beginning at zero, retaining actors whose value is zero (L2/L4).
  Ratios retain log scales and the ×1 reference (L6); near-zero facial references remain excluded by the existing rule.
- Titles, menu labels and explanations are shortened by explicit group request. The minimum legend, reference,
  units and smoothing remain visible (L4/§9); methodology and quality discussion stay in the report notes.
- Catherine is rendered with normal solid marks and no visible tracking warning by explicit group request.
  Numerical quality flags and scientific notes remain unchanged for the report.
