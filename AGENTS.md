# AGENTS.md — everything an AI agent needs to work on this project

This file is the single entry point for AI coding agents (Claude Code, Codex, Cursor, Copilot, …) used by the members of
the group. Read it fully before changing anything. It describes the goal, the course rules, the data, how every number
is computed, the code, the decisions already taken (and why), the known pitfalls and the open work.

Last updated: 19 November 2026. State described: branch `main` after the commit that adds this file.

Other documents, by priority:
- `docs/course_guidelines.md` — what the course (lectures + labs) requires, a review checklist, and a list of proposed
  changes to the site. **Every design proposal must be justified with it** (cite the lecture `L1`–`L8` or lab `P1`–`P8`).
- `docs/handoff_v3_it.md` — the full scientific notes in Italian (data checks, all verified numbers, history). This file
  summarises it in English; when in doubt about a number, that document and the files in `data/processed/` are the source.
- `README.md` — short public description and run instructions.
- `archive/docs/` — older notes (v1, v2): history only, their numbers are outdated.

---

## 1. Quick facts

| | |
| --- | --- |
| Course | CSC_51052 Data Visualization (École polytechnique, 2026-27, lecturer E. Pietriga, labs O. Gladin) |
| Group | 3 students. Do not write people's names or e-mails in public pages, commits or docs you add |
| Topic | BEAT dataset: 10 actors read texts with 7 acted emotions + neutral, full-body motion capture |
| Question | How do emotions change movement, and how much do actors differ from each other? Uncertainty/variability is the main thread |
| Deliverable now | Interactive web page in `web/` (D3 v7, plain HTML/CSS/JS, no build step) |
| Key dates | Flipped-classroom discussion with the teacher **20 Nov 2026** (~10 min per group, all members). Individual technical lab s09 **27 Nov 2026** (open-ended, must use D3 or Vega-Lite). Project deadline and report format: **not known yet** (check Moodle / course site `enseignement.polytechnique.fr/informatique/CSC_51052/ip.html`) |
| Repo | `github.com/francescoStefanutti/beat-emotions-visualization`, branch `main` |

Evaluation criteria (from the assignment PDF): a report that motivates the design choices; no major design errors (no
rainbow scales, no pie charts, correct visual mappings); richness and variety of representations; advanced
representations, **including uncertainty** (course session 4); software quality (data preprocessing and interactivity).
The course also says "Used blindly, GenAI is not your friend": every student must be able to explain every design choice
and every line of D3 (the s09 lab is individual).

---

## 2. Rules for agents working in this repo

**Process**
1. Do not assume: check numbers in the files (`data/processed/`, `web/data/`) or recompute them before quoting them.
   Mark statements as *verified* (checked on real files / independent recomputation), *hypothesis* or *not verified*.
2. Ground every visualization or design proposal in `docs/course_guidelines.md` and cite the rule.
3. Before changing a view, open it in a browser and look at it; after changing it, check it again (light and dark mode,
   a phone-width viewport, the browser console for errors).
4. Explain in simple words what a script or a view does before asking a human to run or approve it.
5. Commit or push only when your user asks. **Do not add AI co-author trailers** (`Co-Authored-By: …`) to commits: group
   preference. Keep commit messages in English.
6. Do not edit generated files by hand: `web/data/*.js`, `web/data/time/*.js`, `data/processed/*`. Change the script and
   regenerate.
7. Do not commit `data/raw/` (17 GB, ignored by git).

**Language**
- Public material (site text, README, this file, report) in **English**.
- Code comments and `docs/handoff_v3_it.md` are in **Italian** (historical). New comments may be English; do not
  translate existing ones just for the sake of it.
- Talk to your user in their language.

**Decisions to keep unless the group changes them** (they were explicitly requested)
- The menu skeletons animate **immediately and always** when the site opens (also when the OS asks for reduced motion);
  the Pause button stops them.
- The menu uses actor **wayne** (effects are more visible), even though sophie is the most typical actor.
- **catherine** uses the same solid marks as other actors (latest group request, 19 Nov). Do not restore special
  dashes or the tracking warning in the UI. Preserve quality flags and scientific notes for the report.
- In "Over time" the individual gray actor lines were **removed** (too busy): only median line, middle-half band and one
  followed actor.
- The current visual style (Ubuntu throughout, gray-blue interface, dark "Character select"
  menu) was chosen after trying alternatives (a burgundy "theatre playbill" theme was tried and rejected in November).
  Do not restyle without being asked.
- Emotion colors and order are fixed (section 8.4).

---

## 3. Repository layout

```
AGENTS.md                 this file (CLAUDE.md imports it)
README.md                 public description, how to open the page and run the pipeline
requirements.txt          numpy 2.0.2, scipy 1.13.1, huggingface_hub 1.8.0, matplotlib 3.9.4 (Python 3.9.13 used)
.gitignore                data/raw/, __pycache__, editor folders
.claude/skills/web-design-guidelines/   Claude Code skill: UI review against Vercel's Web Interface Guidelines
                          (rules saved locally in rules.md; course guidelines win on visualization choices)
pipeline/                 Python, run in this order (all default to --root <repo>/data)
  beat_preprocess.py      list + download from Hugging Face, body metrics -> data/processed/*.csv
  beat_extra.py           sub-commands: face, faceaudit, export (d3_summary.json), timeline
  beat_verify.py          independent recomputation (scipy) of body and face metrics from raw files
  export_web_data.py      d3_summary.json (+ BVH for the menu) -> web/data/web_data.js
  export_web_time.py      70 BVH + TextGrid -> web/data/time/time_<emotion>.js and skel_<emotion>_<actor>.js
  export_web_face_time.py 70 face .json + the anchors of time_<emotion>.js -> web/data/time/face_<emotion>.js
  export_web_voice_time.py .wav files + the anchors of time_<emotion>.js -> web/data/time/voice_<emotion>.js
data/
  raw/                    BEAT raw files (NOT in git; on Francesco's PC a junction to C:\dati\beat\hf)
  processed/              pipeline results (in git): CSVs, d3_summary.json, reports, timelines
web/                      the visualization
  index.html              emotion menu -> shared Body/Face emotion screen
  face.html               compatibility redirect to the integrated face view (no old Body page)
  style.css               all styles, design tokens, light + dark theme
  data/web_data.js        window.VIZ1_DATA (generated)
  data/time/              window.VIZ1_TIME / window.VIZ1_SKEL files (generated, ~11 MB, loaded on demand)
  js/a11y.js              keyboard + screen-reader helpers shared by the dot charts and tooltips
  js/pose.js              BEAT_POSE: mean pose of 1_wayne_0_50_50 (neutral, pelvis frame), drawing of the picker
  js/body.js              initSkeleton(): clickable 5-part skeleton picker; bodyPartOfJoint()
  js/rows.js              drawRows(): the dot-per-actor rows chart used by index.html
  js/menu.js              initMenu(): the 7 animated skeleton cards
  js/timeview.js          initTimeView(): the "Over time" view (chart + followed skeleton + words)
  js/main.js              index.html controller: state, URL hash, screens, chips, chart text
  js/face.js              clickable face-area picker used in the emotion screen
                          old dotplot.js and face_main.js removed; main.js controls both domains
docs/
  course_guidelines.md    course rules mapped to this project + proposed changes (English)
  handoff_v3_it.md        full scientific notes (Italian)
archive/                  first D3 prototype (matrices, silhouette, speaker grid) and old notes
```

---

## 4. How to run

**Open the site**: double-click `web/index.html` (works from `file://` because data are `.js` files, not JSON). Needs
internet for D3 (cdnjs, `d3@7.8.5`) and Google Fonts. Alternative: `python -m http.server 8765 --directory web` and open
`http://localhost:8765/`.

**Cache busting**: local files are included with `?v=N` (for example `js/main.js?v=13`, `style.css?v=17`). **Raise N in
the HTML every time you change that file**, otherwise browsers keep the old copy. If a page looks stale, Ctrl+F5.

**Pipeline** (only needed to change data; `data/processed/` and `web/data/` are already in git):

```
pip install -r requirements.txt
python pipeline/beat_preprocess.py --emotions 0,1,2,3,4,5,6,7 --per-emotion 24 --extras --jobs 4   # add --skip-download to reuse files
python pipeline/beat_extra.py face
python pipeline/beat_extra.py faceaudit
python pipeline/beat_extra.py export
python pipeline/beat_extra.py timeline --seqs 1:79,1:50,3:78,3:39    # optional, after export
python pipeline/beat_verify.py --sample 120
python pipeline/export_web_data.py           # or --reuse-menu to preserve existing animation without raw files
python pipeline/export_web_time.py                                   # ~5 min, reads 70 BVH
python pipeline/export_web_face_time.py                              # after export_web_time (reuses its anchors)
python pipeline/export_web_voice_time.py                             # after export_web_time (reuses its anchors)
```

- `beat_preprocess.py` always overwrites `data/processed/`: copy it first if you need the previous run.
- `--jobs 4` ≈ 3 min for 780 recordings (each process ≈ 1 GB RAM; 12 processes ran out of memory).
- Raw data: Hugging Face dataset `H-Liu1997/BEAT`, folder `beat_english_v0.2.1/beat_english_v0.2.1/<speaker>/`. To reuse
  an existing download on Windows: `mklink /J data\raw C:\path\to\download`.
- Needs raw files: `beat_preprocess`, `beat_extra face/faceaudit/timeline`, `beat_verify`, the menu part of
  `export_web_data`, `export_web_time`. Only `d3_summary.json`: the body/face part of `export_web_data`.

---

## 5. The data (BEAT)

**Subset used**: English, speech recordings (type 0), the 10 speakers with 4 hours of data, 8 emotions, **780
recordings**: 24 neutral per speaker (evenly spaced in the neutral block) + all emotional ones (6–9 per emotion and
speaker).

**File names** (verified): `<speaker>_<name>_<type>_<seq>_<seq>.<ext>`, e.g. `1_wayne_0_100_100.bvh`. Six files per
recording: `bvh` (motion), `csv` (emotion label), `json` (face), `txt` (gesture annotations), `TextGrid` (words,
phones), `wav` (audio).

**Speakers**

| id | name | arm scale (BVH units) | notes |
| --- | --- | --- | --- |
| 1 | wayne | 75.8 | menu actor |
| 2 | scott | 75.6 | walks a lot; very high baseline (2.2–4.7× median actor in neutral) |
| 3 | solomon | 80.5 | walks a lot; neutral drifts down over the session |
| 4 | lawrence | 70.9 | |
| 6 | carla | 74.1 | |
| 7 | sophie | 70.1 | most typical actor, cleanest tracking: reference reading of "Over time" |
| 8 | catherine | 62.5 | **doubtful tracking** (angular speeds ~2.6× others): flagged in data; normal solid marks in UI |
| 9 | miranda | 68.3 | recordings 2–8 missing |
| 11 | nidal | 77.8 | low baseline; 11:118 labelled neutral |
| 21 | ayana | 66.6 | recordings 1–8 missing |

**Emotion codes** (in the `.csv`; neutral is spelled `00_netural` in the files): 0 neutral, 1 happiness, 2 anger,
3 sadness, 4 contempt, 5 surprise, 6 fear, 7 disgust. Recording-number blocks: 1–64 neutral, 65–72 happiness, 73–80
anger, 81–86 sadness, 87–94 contempt, 95–102 surprise, 103–110 fear, 111–118 disgust. Exceptions: 9:1 is labelled
happiness (excluded from cells, kept with a flag), 11:118 is labelled neutral. Always read the emotion from the `.csv`.

**Same recording number = same text for every speaker** (verified on TextGrids, word-sequence similarity 0.8–0.98).
Different numbers = different texts. Consequences: differences between actors in the same emotion are not due to the
text; emotion vs neutral always compares different texts (text and emotion cannot be separated). Speaking rate is
similar across emotions (words/s ratio 0.96–1.09), so movement differences are not explained by talking faster.

**Formats** (verified)
- BVH: 75 joints, 120 fps. `Hips` has 6 channels, the others 3 rotations, always `Xrotation Yrotation Zrotation`;
  local rotations composed intrinsically `R = Rx·Ry·Rz` (verified physically: feet stay on the floor, hands outside the
  chest). 46 finger joints. 15 joints have constant rotation (`HeadEnd`, the 10 finger tips `*4`, fore-feet, toe ends).
  Units probably cm (head ≈ 168 above the floor).
- Face JSON: 51 ARKit blendshapes (no `tongueOut`), ~60 fps, weights 0–1. Left/right of eyes and brows are practically
  identical (correlation 1.000): merged. Face signal is smooth (no jitter problem).
- WAV: mono 16 kHz (8 files are float32 and are read by hand).
- Durations 26–117 s, median 58 s.

**Data quality** (kept visible in the data as flags)
- 517/780 recordings have at least one flag, mostly frames with finger angular speed > 2000°/s (counted, not removed).
- 48 BVH files have fewer frames than declared (`truncated`), mostly at block ends (1, 64, 72, 80, 86, 94, 102, 110, 118).
- 5 neutral recordings with a frozen face (7:28, 7:31, 21:59, 21:62, 21:64) are excluded from face cells.
- Neutral block was recorded first: **block effect** (the face differs from neutral almost everywhere in every
  emotion). Neutral also drifts within the session (trunk, head, pelvis slow down; recording 1 is more active).

---

## 6. How every number is computed (metrics v3, 22 Oct 2026)

**Body** (`beat_preprocess.py`, per BVH)
1. Forward kinematics from the BVH hierarchy.
2. Reference frame: upper body (head, trunk, collarbones, shoulders, elbows, wrists, fingers) in the **pelvis frame**
   (gesture without whole-body displacement); **pelvis (`Hips`) and legs in the world frame** (walking, weight shifts).
   In the pelvis frame the "legs" were measuring the pelvis moving over still feet.
3. Speed over a **4-frame step (1/30 s)**: position speed = distance between t and t+4 × 30; angular speed = angle
   between local rotations at t and t+4 × 30. Frame-to-frame speeds were dominated by capture jitter (up to 38 % of the
   median) and created a false result.
4. Position speed divided by the right arm length → **arm lengths per second** (cancels in ratios to the same actor).
5. Per joint: **mean over time** (`pos_norm_mean`, the metric of the page since 3 Dec: distance travelled per second;
   the same kind of average as face movement and voice volume, and consistent with the Over time bins, whose average
   now gives back the recording value). The median over time (`pos_norm_median`, used until 3 Dec) is still in
   `d3_summary.json`; the conclusions are the same with both (largest change ~0.08, e.g. hands in happiness x1.35 ->
   x1.27). With the median, the Over time series sat x1.4-1.8 above x1 even in neutral (mean/median of speed). Per group: mean over its joints. `Spine` position and the 15 constant-rotation joints
   are NaN and excluded.

**Joint groups** (data id in Italian → meaning)

| data id | UI meaning | joints | frame |
| --- | --- | --- | --- |
| `testa` | head | Neck, Neck1, Head, HeadEnd | pelvis |
| `tronco` | trunk | Spine…Spine3 (position without Spine) | pelvis |
| `spalle` | collarbones (base of the neck) | Right/LeftShoulder | pelvis |
| `braccia` | shoulders (where the arm attaches) | Right/LeftArm | pelvis |
| `avambracci` | elbows | Right/LeftForeArm | pelvis |
| `polsi` | wrists | Right/LeftHand | pelvis |
| `dita` | fingers | 46 `*Hand*` joints | pelvis |
| `bacino` | pelvis | Hips | world |
| `gambe` | legs | 12 leg/foot joints | world |

**Web body parts** (`export_web_data.py`, `BODY_PARTS`): head = `testa`; trunk = `tronco` + `spalle`; arms = `braccia`
+ `avambracci`; hands = `polsi` + `dita`; legs and pelvis = `bacino` + `gambe`. Part speed of an actor in a condition =
mean over the actor's recordings of the mean of the member groups (each group weighs the same). **Ratio to neutral** =
part speed in the emotion / part speed in neutral, same actor (so Speed and Ratio charts agree).

**Face** (`beat_extra.py faceaudit/export`): 35 units (left/right merged when correlation ≥ 0.9; 4 pairs kept separate;
11 single blendshapes); three metrics per unit: `bs_mean` (mean weight = "intensity"), `bs_std`, `bs_motion` (mean
|Δweight|/Δt = "movement"). Ratio not computed when the reference is ≈ 0 (thresholds 0.02 / 0.01 / 0.02). The web uses
15 named movements (e.g. Smile = `mouthSmile`, Brows lowered = `browDown`) in 6 zones.

**References** (in `d3_summary.json`): `ratio` = emotion mean / neutral mean (all 24 neutral recordings, default);
"late neutral" (recordings ≥ 43) was computed in the old prototype; `ratio_other` = emotion mean / mean of the other 6
emotions of the same speaker (removes the block effect). Rule for the report: trust results that hold with the neutral
reference *and* against the other emotions; do not interpret values between ×0.85 and ×1.15.

**Over time** (`export_web_time.py`): one recording per emotion that all 10 actors have complete and read ≥ 80 % of the
words: happiness 71, anger 74, sadness 83, contempt 91, surprise 96, fear 108, disgust 113. Reference reading: sophie.
Per actor: part speed every 0.1 s ÷ the actor's typical neutral speed (same value as the Speed chart); time-warped onto
sophie's timeline (shared words from `difflib` are anchors, linear interpolation between anchors); centered 0.5 s
moving average in the export + another centered 0.5 s in `timeview.js` ≈ **1 s in total**. Log y axis. Skeleton of the
followed actor: world frame, front view, 15 poses/s, no fingers, played on the actor's own timing via the anchors.

**Verification** (all *verified*): rotation order checked physically; body CSVs recomputed by two independent
implementations (all 780 recordings for position, 120 for the rest): 0 mismatches beyond 1e-4; `d3_summary.json` ratios
recomputed (pandas): 630/630 equal; `beat_verify.py --sample 120`: 0 recordings over tolerance. The repository
restructuring (14 Nov) was checked: `d3_summary.json` byte-identical, the 77 time files identical.

---

## 7. Data file schemas

**`data/processed/d3_summary.json`** (6 MB, 9840 cells = 10 speakers × 8 emotions × (9 groups × 2 body metrics + 35
face units × 3 metrics))
```
meta: { sources, n_sequences, n_cells, emotions[{code,name}], body_groups(9), body_world_groups(["bacino","gambe"]),
        face_groups, face_units[{id, zone, merged, members}], lr_correlation, min_neutral, metrics[{id,domain,label,unit}], notes }
speakers:  [{id, name, n_sequences, outlier_frames_mean, doubtful}]
sequences: [{speaker, seq, emotion_code, dur_s, frames_lost, truncated, n_frames_outlier, max_ang_speed, max_ang_joint,
             n_semantic_gestures, n_beat, has_face, label_doubtful, face_static, flags}]
cells:     [{metric, speaker, emotion_code, group, n, mean, min, max, values[{seq, v}], excluded?,
             neutral_n, neutral_mean, neutral_min, neutral_max, ratio, log2_ratio, n_above, n_below, low_base,
             other_n, other_mean, ratio_other, log2_ratio_other}]   # last 4 only for emotional cells
```
Other processed files: `sequences.csv` (780 rows), `activity_by_group.csv` (7020), `activity_by_joint.csv` (58 500),
`face_by_group.csv`, `face_by_blendshape.csv` (39 780), `listing.json` (HF file list), `report.txt`,
`log_preprocess.txt`, `verification_report.txt`, `verification_details.csv`, 4 `timeline_*.json` (per-recording 10 Hz
series + world skeleton at 30 fps, used by the archived prototype), `skeleton_check_*.png`.

**`web/data/web_data.js`** → `window.VIZ1_DATA`
```
emotions: [{code, name}]                       # fixed display order: happiness, sadness, anger, surprise, fear, disgust, contempt
actors:   [{id, name, doubtful}]
counts:   {actorId: {emotionCode: n recordings}}          # 0 = neutral
body: { parts: [{id, label, groups}], unit: "arm lengths per second",
        speed: {partId: {emotionCode(0..7): {actorId: value}}},
        ratio: {partId: {emotionCode(1..7): {actorId: value}}},
        recordings: {partId: {emotionCode(0..7): {actorId: [{seq, v}]}}} }
face: { zones: [{id, label}], movements: [{id, label, zone, unit}],
        ratio: {"intensity"|"movement": {"neutral"|"others": {movementId: {emotionCode: {actorId: ratio|null}}}}},
        values: {measure: {movementId: {emotionCode(0..7): {actorId: value}}}},
        recordings: {measure: {movementId: {emotionCode(0..7): {actorId: [{seq,v}]}}}},
        min_reference: {intensity: 0.02, movement: 0.02} }
menu: { actor: 1, name: "wayne", loops: {emotionCode: {seq, start_s, fps: 15, joints: [[name, parentIndex]], frames: [[x,y,…]]}} }
```

**`web/data/time/time_<emotion>.js`** → `window.VIZ1_TIME[<emotion>]`
```
{ emotion, code, recording, ref_actor: 7, dt: 0.1, duration, smooth_s: 0.5, words: [[t0, t1, word]],
  actors: {actorId: {name, coverage, duration, anchors: [[refTime, actorTime]], series: {partId: [ratio per 0.1 s]}}} }
```
**`skel_<emotion>_<actorId>.js`** → `window.VIZ1_SKEL["<emotion>_<actorId>"] = {fps: 15, joints, frames}` (integer 2D
coordinates, front view).

---

## 8. The web application

### 8.1 Screens (index.html)
- **Home movement profiles**: directly below the overview table, shared PCA/t-SNE scatterplot (`initMovementProfiles`
  in `web/js/pca.js`). Both use 70 actor/emotion profiles and nine standardized log2 ratios from `pos_norm_mean`,
  matching the temporal-mean metric of Body and the overview. Generated by `export_web_pca.py` / `export_web_tsne.py`;
  see `docs/pca.md` and `docs/tsne.md` for methods and independent checks. The home controller owns `#menu?method=…`
  state; the old `pca.html` redirects and preserves settings. Emotion details hide this panel and returning retains it.
- **Menu**: seven skeleton cards, emotion names and Pause. The dataset introduction appears only here; recording
  numbers and the menu-actor caption were removed at the group's request.
- **Emotion screen**: shared **Body / Face** switch, emotion comparisons, actor selection and recording details.
  Body has the five-part skeleton picker and Speed / Ratio / Over time. Face has six clickable areas and 15 named
  movements, a Movement / Intensity measure selector, absolute values or ratios to Neutral / Other emotions.
- Both use `drawRows`: one dot per actor, IQR band and median; hover follows an actor and click shows individual
  recordings. Emotion colors identify rows in both domains. Catherine has no special styling or visible warning.
- Body speeds use a log axis; absolute face values use a linear axis from zero (zero values are retained). Ratios
  use the shared log axis around ×1; face actors with near-zero references are omitted, as in the existing export.
- Face Over time (29 Nov): same recordings, anchors and smoothing as the body. `face_<emotion>.js` stores raw
  intensity (mean weight per 0.1 s) and movement (mean |dweight|/dt per 0.1 s) for the 15 named movements, plus each
  actor's neutral and other-emotion references from `d3_summary.json` (null when the summary has no ratio); the page
  divides by the chosen reference and leaves out actors without one. Averaged over a recording, the series give back
  the per-recording `bs_mean` / `bs_motion` (checked on all 70 recordings: max difference 5e-6). The followed actor's
  skeleton still plays (head highlighted).
- Room view (3 Dec): left of the voice strip, the followed actor's pelvis seen from above (`hips_xz` in
  `skel_<emotion>_<actor>.js`, world frame, centred on the actor's mean position), same 2 m x 2 m scale for every actor,
  synced with the playhead: grey = whole reading, colored = path so far, dot = now.
- Voice volume (3 Dec): a gray strip under the Over time chart (body and face), same x axis, zoom and playhead.
  `voice_<emotion>.js` = audio RMS per 0.1 s on sophie's timeline + each actor's neutral reference (mean RMS of
  the 24 neutral recordings) and other-emotion reference (mean over the other 6 emotions). Linear axis, 0 = silence.
  Default reference = other emotions: microphone levels differ ~5x between actors (only within-actor comparisons),
  and the neutral volume drifts along the session for some actors (solomon rho -0.91, nidal +0.90, carla -0.61),
  so comparing with the separately recorded neutral block is weak. No clipping in any file. Body Over time keeps median, middle-half band, followed actor,
  synchronized skeleton and time-window brush. Actor options show names only.
- Headings use the part/area plus its components/feature in parentheses, e.g. `Arms (shoulders and elbows)`.
  Visible explanatory text is deliberately short: marks, reference, units, interaction and time smoothing. Scientific
  detail and quality caveats belong in the project notes/report (group request).
- `face.html` only redirects to the integrated Face view. Its duplicate Body page and old controller are removed.

### 8.2 State and URL (main.js)
`S = {screen, primary, compare[], view: "body"|"face", part, plot: "speed"|"ratio"|"time", zone, move,
measure: "movement"|"intensity", baseline: "neutral"|"others", hover, pinned}`.
Body links remain compatible. Face links add, for example:
`#happiness?view=face&chart=ratio&zone=mouth&move=smile&measure=intensity&ref=others&with=sadness&actor=wayne`.
Switching Body/Face preserves emotion, comparisons and selected actor. Face + time links fall back to absolute values;
returning to Body restores its previous chart. The hash is updated after each render and pin.

### 8.3 Code conventions
- Plain ES5-style JS, one global init function per file, no modules, no build, no framework. D3 v7.8.5 from cdnjs.
- Charts are SVG with a fixed `viewBox` (rows chart 680 wide; time chart 640×300). Body and Face dot charts share
  `drawRows`, with persistent joins keyed by emotion + actor. Data changes animate the axis (150 ms), then dots
  (340 ms after a 160 ms delay); hover only changes emphasis. Rapid updates interrupt prior transitions. Reduced
  motion skips these transitions; menu autoplay remains unchanged. The time chart still redraws when its window changes.
- Data loading: `<script>` tags with `.js` files (no `fetch`), time data loaded on demand by injecting a script tag.
- An `<svg>` has no `.hidden` property: use `toggleAttribute("hidden", …)`; CSS has `[hidden]{display:none!important}`.
- Animations use `setInterval` (not `requestAnimationFrame`, which stops in hidden/background panes).
- Accessibility (`a11y.js`, added 14 Nov after a Web Interface Guidelines review): each dot chart is one Tab stop; arrow
  keys move between actors (left/right) and rows (up/down); focus shows the tooltip; Enter pins; Escape leaves. Because
  charts retain their dots on hover, focus stays on the same actor and row; `restoreDotFocus()` also handles removed rows. The time chart is
  a `role="slider"` (arrows ±1 s, Shift ±5 s, PageUp/Down ±10 s, Home/End) with an `aria-valuetext` description. The
  picker skeleton SVGs are `aria-hidden` because the buttons do the same. Skip link, `theme-color` metas, `aria-live`
  plot title. Mouse clicks on dots do not move focus (mousedown preventDefault).

### 8.4 Visual system (style.css)
- Tokens at the top of `style.css`: type scale 12/14/16/20/25/32 px, spacing in 4 px steps, radii 6/10 px + pills,
  light and dark themes via `prefers-color-scheme` (and `data-theme` override). Ubuntu for titles, text, UI and
  numbers (group request, 19 Nov); weights 400/500/700 and tabular figures.
- **Color rule**: saturated color only for the data (emotions). Interface (selected buttons, playhead, focus) uses ink.
- **Emotion colors** (CSS vars `--emo-*`, validated for color-vision deficiency on adjacent pairs, light / dark):
  happiness `#eda100` / `#c98500`, sadness `#2a78d6` / `#3987e5`, anger `#eb6834` / `#d95926`, surprise `#1baf7a` /
  `#199e70`, fear `#6250d6` / `#9085e9`, disgust `#008300` / `#008300`, contempt `#e87ba4` / `#d55181`, neutral gray
  `#8a93a3` / `#7d8696`. The menu stage uses the dark variants (`--s-*`). Dots get an edge of a darker shade of their own
  color (`--dot-edge`) so light hues stay visible on white. Order is fixed: happiness, sadness, anger, surprise, fear,
  disgust, contempt.
- Contrast targets (checked): text ≥ 4.5:1, interactive marks ≥ 3:1 (picker gray `--idle` 3.1:1 light, 3.2:1 dark).

---

## 9. Results (verified, run v3; 10 speakers, 780 recordings)

Indicative, not strong statistics (6–9 recordings per cell). Exact values: `d3_summary.json`.
- **Main finding**: the same emotion produces very different motor behaviour across actors, and baselines differ by up
  to ~4× in neutral → always compare an actor with themself.
- Body, median across speakers of the ratio to neutral (numbers below from `pos_norm_median`; with `pos_norm_mean`, used
  by the page, they change by at most ~0.08 and the conclusions are the same; in brackets speakers above ×1):
  happiness ≈ ×1.30–1.41 everywhere (8–9/10); sadness ×0.69–0.83 (0–2/10); surprise ×1.2–1.27 except hands (×1.04);
  fear: head/trunk ×1.1, hands ×0.88–0.94, pelvis/legs ×1.17–1.24; anger: hands ×1.10–1.14 but pelvis/legs ×0.86–0.88
  (more gesturing, less moving around — interpretation is a hypothesis); contempt and disgust ≈ ×0.9–1.1.
- Rows are almost uniform: mostly a global energy change (happiness +35 %, sadness −24 %).
- Relative to the whole-body movement, **fear** keeps the hands relatively still (wrists ×0.92, 1/10) — the most robust
  relative result. "Sadness: head and trunk relatively more active" was **withdrawn** (it was jitter).
- Against the other emotions (`ratio_other`): happiness all higher, sadness all lower (elbows ×0.65, 0/10), fear fingers
  ×0.85, anger wrists ×1.15 (9/10).
- Face vs other emotions: happiness `mouthSmile` ×1.47 (9/10); anger `jawOpen` movement ×1.21 (10/10); disgust
  `browDown` movement ×1.57 (9/9), `noseSneer` ×1.30; sadness less movement of jaw/nose/cheeks/mouth (×0.59–0.63).
  Face vs neutral differs almost everywhere (block effect): prefer "other emotions" for the face.
- Speed chart caveat: between-actor differences are larger than emotion effects, so row medians can move in a different
  direction than the actor-by-actor comparison (legs in anger: median up, but only 3/10 actors faster) — hence the
  "k of 10" text and the actor highlight.

**Limits to state in the report**: 10 of 30 speakers; few recordings per cell; neutral recorded first and separately
(block effect, session drift); different texts for neutral and emotions; groups are correlated (head–collarbones 0.95,
wrists–fingers 0.98); pelvis/legs include walking (scott, solomon); speaker 8 noisy; metrics measure amount of movement,
not gesture meaning.

---

## 10. Course guidelines in one screen (details: `docs/course_guidelines.md`)

- Most important comparison on a **common aligned position scale** (L2); color hue for identity only, ≤ 7 hues, no
  rainbow, diverging scales with a neutral centre (L2).
- **Show the data + the summary** (all 10 actors as points + median/IQR), always say what a band means, avoid
  deterministic construal, frequency framing ("8 of 10 actors") (L4, lab P4).
- Ratios on **log scales**, symmetric around ×1; no truncated bar axes; mark truncation; direct labels over legends (L4, L6).
- Comparison: juxtapose, superpose, or **encode the difference explicitly** (L6). Small multiples with shared scales (L3).
- Time: time-to-space vs time-to-time; avoid spaghetti (highlight one series); state smoothing width and that it is
  centered; animated transitions with object constancy and staging (L5, labs P5, P7).
- Interaction: overview first, zoom/filter, details on demand; brushing & linking; "search, show context, expand on
  demand" (L1, L3, L8).
- Labs' D3 idioms the teachers expect: data joins with keys, scales (`scaleLog` for ratios), `<g>` layers, `<title>` /
  tooltips, `transition().duration().delay()`, chained transitions for staging, `Promise.all` for data loading (P1–P8).

---

## 11. Work status (group decisions, 19 Nov)

The group reviewed the proposals in `docs/course_guidelines.md`:
1. **Overview grid** (7 × 5): discuss with the professor first; not implemented.
2. **Keyed, staged transitions**: implemented for Body and Face (L5, P5/P7).
3. **Within-actor variability**: implemented on click in the main Speed and Ratio views. Small ticks show each
   recording on the same axis; a table provides the values. Part values average the same member groups as Speed.
   Body ratio ticks divide each recording by the actor's mean neutral speed. Face ticks use the chosen neutral or
   other-emotion reference; these spreads are not confidence intervals (L4).
   `export_web_data.py --reuse-menu` regenerates these values without BVH files, preserving the existing menu.
4. **Default chart**: keep Speed (explicit group decision).
5. **Picker ratio encoding**: deferred; keep selected-part highlighting unchanged (explicit group decision).
6. **Visible copy**: shortened at the latest group request. Keep only what is needed to read marks and references;
   methods and quality caveats stay in the documentation/report.
7. **Expand joint groups**: future work, not now.
8. **Time overview + detail**: implemented, with a full-reading strip, brush, From/To controls and reset (L5/L6).
   Playback, word marks, tooltips and keyboard navigation follow the selected interval; actor changes retain it.
9. **Face**: integrated in the emotion screen, sharing actor rows, transitions, comparisons and per-recording details.
   Its previous separate page now redirects. Face Over time added on 29 Nov (`export_web_face_time.py`).
10. **Report**: still pending; format and deadline unknown.

Ubuntu is used throughout the active visualization. Hover clears on leaving a dot, chart or browser window; only an explicit
click/Enter selection persists. Click again, Clear selection, the chart background or Escape clears that selection.

Verification instructions: see the README's Checks section. Tests live in `tests/verify_web_export.py` and
`tests/browser.html` (serve the repository root). Existing keyboard access, URL state and emotion colors are preserved.

Open questions for the teacher (20 Nov): the overview grid idea; how much statistical uncertainty is expected; final
deliverable format and deadline.

---

## 12. Pitfalls and lessons

- A check between two programs validates the code, not shared assumptions: check assumptions on the data (physics,
  consistency). Before interpreting a result, try reasonable variants (frame step, statistic, reference frame, reference).
- When a measure mixes things (pose vs activity, gesture vs displacement, emotion vs session), say it on the page.
- Browser caches old `.js`/`.css`: bump `?v=N`.
- The Claude desktop app's built-in preview may render a local HTML file without its CSS/JS; use a real browser or a
  local server.
- In a background/hidden browser pane `requestAnimationFrame` does not fire and focus events may not fire: test
  keyboard behaviour in a focused window.
- On narrow screens the sticky picker used to cover the chart: `.picker` is `position: static` below 52rem.
- Paths in `docs/handoff_v3_it.md` refer to Francesco's PC (`C:\dati\beat\…`, OneDrive); the table at its top maps them
  to repository paths.

---

## 13. History (short)

- Sep–Oct 2026: dataset chosen (BEAT; F1 was plan B), pipeline v1/v2, D3 prototype (matrices, silhouette, speaker grid;
  now in `archive/prototype_d3/`).
- 22 Oct: full review → metrics v3 (1/30 s step, world frame for pelvis/legs, NaN for constant joints, `ratio_other`),
  rerun on 780 recordings, independent verification.
- 12 Nov: new simple site (later `web/`): emotion menu with animated skeletons, Speed/Ratio rows, Over time view.
- 14 Nov: project restructured into this repository and pushed; course material analysed → `docs/course_guidelines.md`;
  style tokens; Web Interface Guidelines review and accessibility fixes; menu autoplay always on.
- Mid-November: a burgundy "playbill" theme was tried and reverted.
- 19 Nov: this file.

---

## 14. Glossary

| term | meaning |
| --- | --- |
| recording / sequence / seq | one BEAT take; `speaker:seq`, e.g. `1:79` |
| ratio to neutral | emotion mean / neutral mean of the same actor, part (or group) and metric |
| ratio to other emotions (`ratio_other`) | emotion mean / mean of the other 6 emotions of the same actor |
| average speed | mean over time of the joint speed (distance per second), averaged over the joints of a group / part |
| middle half of the actors | 25th–75th percentile band across the 10 actors |
| block effect | neutral recorded first, separately from the emotions |
| `pos_norm_mean` | body metric of the page: mean position speed in arm lengths per second (`pos_norm_median`: the median, kept for comparison) |
| `bs_mean`, `bs_motion` | face metrics: mean weight ("intensity"), mean change per second ("movement") |
