# BEAT: how emotions change movement

Interactive visualization of the [BEAT dataset](https://github.com/PantoMatrix/BEAT): 10 actors speaking with 7 acted emotions, recorded with full-body motion capture. The page shows how fast each part of the body moves in each emotion compared with the same actor speaking in a neutral way, how much the actors differ from each other, and how the movement unfolds over the words of the text.

Data visualization project, course CSC_51052.

## Open the visualization

Open `web/index.html` in a browser (double-click it in the file explorer). An internet connection is needed for D3 and the fonts. All the data the page needs is already in `web/data/`.

- **Menu**: 7 animated skeletons, one per emotion (real recordings of one actor).
- **Movement profiles (PCA / t-SNE)**: on the home page, directly below **All emotions at a glance**. Compare 70 actor/emotion profiles using nine
  body groups, using temporal mean speeds consistently with the overview. PC1/PC2 summarize standardized log2 ratios to each actor's neutral speed; axis labels show explained
  variation. Follow an actor, highlight an emotion, or select a point to inspect its measurements. Signed weight plots
  explain the components. Switch to **t-SNE** for an exploratory local-neighbor map of the same inputs; compare
  perplexities 5/15/30 and three random starts, with neighborhood diagnostics. t-SNE axes have arbitrary units;
  islands do not establish emotion clusters. Details: [PCA](docs/pca.md), [t-SNE](docs/tsne.md).
- **Emotion page**: switch between **Body** and **Face** while keeping the emotion and comparisons. In Body, select a body part and choose a chart:
  - **Speed**: neutral and the emotion side by side, one dot per actor;
  - **Ratio to neutral**: each actor's speed divided by their own neutral speed;
  - **Over time**: the 10 actors read the same text; their movement is aligned on the words, with the median actor, the middle half of the actors and one followed actor whose skeleton plays in sync.
    Drag a window in the full-reading overview, or enter From/To seconds, to zoom into an interval. **Full reading** resets it.
- Hover an actor's dot to follow them across rows; moving away clears the hover. Click to select an actor and show their individual recordings as small ticks (Body and Face). Click again, use **Clear selection**, or press Escape to clear it. Recording values are also available in a table.
- Speed/Ratio changes and emotion filtering retain the same dots and animate the axis before the dots (unless reduced motion is requested). The menu skeletons always autoplay, as before.
- **Face**, within the emotion page: select an area and named movement, then view absolute **Movement** or **Intensity**, or a ratio to **Neutral** / **Other emotions**. The same actor dots, comparisons and recording details apply. **Over time** works for the face too: the same recordings and word alignment as the body, with the chosen movement/intensity divided by each actor's neutral or other-emotion level. The old `web/face.html` address redirects here; its separate Body view has been removed.

## Repository layout

```
pipeline/                 Python scripts, run in this order
  beat_preprocess.py      download (Hugging Face) and body metrics -> data/processed/*.csv
  beat_extra.py           face metrics, d3_summary.json export, per-recording timelines
  beat_verify.py          independent recomputation of the CSVs from the raw files (check)
  export_web_data.py      data of the web page -> web/data/web_data.js
  export_web_time.py      data of the "Over time" view -> web/data/time/
  export_web_face_time.py face data of the "Over time" view -> web/data/time/face_<emotion>.js
  export_web_voice_time.py voice volume under the "Over time" chart -> web/data/time/voice_<emotion>.js
data/
  raw/                    BEAT files from Hugging Face (not in the repository, 17 GB)
  processed/              results of the pipeline (CSV, JSON, reports)
web/                      the visualization (HTML, CSS, JavaScript with D3 v7)
docs/handoff_v3_it.md     full project notes: data, methods, checks, decisions, results (Italian)
archive/                  first D3 prototype and older versions of the notes
```

Code comments and the project notes are in Italian.

## Data

The raw data comes from the Hugging Face dataset `H-Liu1997/BEAT`, folder `beat_english_v0.2.1`: English speech, 10 actors with 4 hours of recordings (ids 1, 2, 3, 4, 6, 7, 8, 9, 11, 21), 8 emotions. We use 780 recordings: 24 neutral ones per actor, evenly spaced, and all the emotional ones.

`data/raw/` must contain the folder `beat_english_v0.2.1/` as downloaded. `beat_preprocess.py` downloads it there; if you already have it elsewhere, link it instead of copying, for example on Windows:

```
mklink /J data\raw C:\path\to\your\download
```

`data/processed/` and `web/data/` are already in the repository, so the whole page, including its animations, works without raw files. Regenerating the menu animations, `export_web_time.py`, `beat_verify.py` and the first two steps of the pipeline need the raw files.

To refresh body/face metrics and individual recording values while keeping the existing menu animations:

```
python pipeline/export_web_data.py --reuse-menu
```

This reads the existing `web/data/web_data.js` to preserve its menu and uses only Python's standard library. Without `--reuse-menu`, the export regenerates the menu from raw BVH files and needs NumPy.

## Run the pipeline

Python 3.9 or later. Install the libraries with `pip install -r requirements.txt`. Every script uses `data/` of this repository by default (`--root` changes it). From the repository folder:

```
python pipeline/beat_preprocess.py --emotions 0,1,2,3,4,5,6,7 --per-emotion 24 --extras --jobs 4
python pipeline/beat_extra.py face
python pipeline/beat_extra.py faceaudit
python pipeline/beat_extra.py export
python pipeline/beat_verify.py --sample 120
python pipeline/export_web_data.py
python pipeline/export_web_time.py
python pipeline/export_web_face_time.py
python pipeline/export_web_voice_time.py
```

- `beat_preprocess.py` downloads what is missing (add `--skip-download` to reuse `data/processed/listing.json` and the files already in `data/raw/`). With 4 processes it takes about 3 minutes on 780 recordings, plus the download time.
- `beat_preprocess.py` always writes to `data/processed/`: copy the folder first if you want to keep the previous results.
- `export_web_time.py` reads 70 recordings and takes about 5 minutes. `export_web_face_time.py` reads the face files of the same 70 recordings and reuses the word alignment of `web/data/time/time_<emotion>.js`, so it must run after it. `export_web_voice_time.py` does the same with the audio (and reads the neutral and emotional .wav files for the references).

## How the numbers are made (short version)

- Speed of each joint over a step of 1/30 s, in arm lengths per second. Arms, hands and head are measured relative to the pelvis (gestures); pelvis and legs in the room (moving around).
- One number per recording: the mean speed over time (distance travelled per second), averaged over the joints of a body part. The same kind of average is used for the face (mean change per second) and the voice (mean energy).
- Comparison with the same actor's neutral recordings, because actors differ a lot (up to 4 times) even when neutral.
- The results were recomputed with independent code (`beat_verify.py` and a second implementation): no differences beyond rounding.

Details, limits and the reasons behind each choice are in `docs/handoff_v3_it.md`.

## Checks

`python3 pipeline/export_web_pca.py` regenerates the PCA from the processed summary (NumPy required, no raw files).
`python3 tests/verify_pca.py` verifies source measurements, standardization, explained variance and projections against
an independent covariance eigendecomposition. The browser checks below also cover the PCA page.

For t-SNE regeneration, use a separate Python >=3.10 environment with `pip install -r requirements-projections.txt`.
Run `python pipeline/export_web_tsne.py`, then `python tests/verify_tsne.py`. The verifier independently checks all
630 inputs, entropy-matched affinities/KL, neighbor metrics and a complete reproducible refit. The recorded library
versions are pinned separately from the original raw-data pipeline. No Python is needed to view the exported maps.

`python tests/verify_web_export.py` checks every exported recording value against the processed CSVs and summary cells and verifies that previous metrics and menu animations match the version in Git HEAD.

For interaction regression checks, serve the repository root (`python -m http.server 8766 --directory .`) and open `http://localhost:8766/tests/browser.html`. The page checks hover clearing, persistent dots, rapid view changes, recording details, keyboard navigation, narrow layouts, time zoom, integrated Body/Face navigation and face reference thresholds. D3 and Ubuntu load from the internet.

## Interface decisions

The homepage keeps the dataset introduction and emotion skeletons, without recording numbers or the actor caption.
Emotion screens use compact part/feature titles and only the legend needed to read the marks. Methodology, tracking
quality and data caveats stay in the project notes for the report. Catherine now uses the same solid marks as every
other actor; the underlying quality flags and numerical data have not been changed.

Body speed uses a log axis. Absolute facial movement/intensity uses a linear axis starting at zero, including zero
values; face ratios use a log axis centered on ×1, with near-zero references omitted according to the existing export.
