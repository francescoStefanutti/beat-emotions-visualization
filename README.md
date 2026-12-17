# How emotions change movement

An interactive visualization of how people move when they speak with different emotions, built on the
[BEAT dataset](https://github.com/PantoMatrix/BEAT): 10 actors read the same texts in a neutral way and with 7 acted
emotions (happiness, sadness, anger, surprise, fear, disgust, contempt), recorded with full-body motion capture,
facial tracking and audio.

Data visualization project for the course CSC_51052 (École polytechnique, 2026–27), made by a group of three students.

## The question

**Does an emotion change the way the body moves, and do different actors express the same emotion in the same way?**

Actors move very differently even when they are neutral (up to four times more or less), so every measure is compared
with the same actor's own neutral recordings. The site shows the effect of each emotion and, just as visibly, how much
the ten actors disagree: variability between people is the common thread of every view.

## What you can explore

**Home page**
- **Character select**: seven animated skeletons, one per emotion, each a real recording of the same actor.
- **All emotions at a glance**: a table of emotions × body parts. In each cell the ten actors are dots on the same
  log scale (×1 = their neutral speed), with the median actor and the middle half of the actors. Follow one actor
  across all cells, or click a cell to open its detail.
- **Movement profiles**: every actor/emotion pair as one point, projected with PCA (with the weight of each body part
  on the axes) or, for exploration, with t-SNE.

**Emotion page** (Body or Face)
- **Speed / Movement / Intensity**: one dot per actor, neutral and the chosen emotions side by side; click an actor to
  see each of their recordings.
- **Ratio**: each actor's value divided by their own neutral level (or, for the face, by their level in the other
  emotions).
- **Over time**: all ten actors read the same text; their recordings are aligned word by word, so you can follow how the
  movement of a body part (or a facial movement) unfolds along the sentence, with one actor's skeleton playing in
  sync, their voice volume underneath and their position in the room seen from above.

## What we found

Medians across the ten actors; the site shows every actor behind each number.

- **Happiness** speeds up the whole body by about 30%, for 8–9 actors out of 10.
- **Sadness** slows the whole body down by about 15–30%, for almost every actor.
- **Fear** keeps the hands relatively still while the head, trunk and legs move more.
- **Anger** brings more hand gestures but less moving around the room.
- The face points the same way, compared with the other emotions: a stronger smile and raised cheeks in happiness,
  lowered brows in disgust, less facial movement in sadness. In the recordings aligned over time, the voice is softer
  in sadness and slightly louder in happiness and surprise.
- Differences between actors are often larger than the effect of the emotion itself.

**Limits.** Ten actors and 6–9 recordings per emotion and actor; the neutral recordings were made first and separately
from the emotional ones, with different texts. The results describe this sample of acted emotions and show
associations, not causes.

## How the data were processed

- **Body**: speed of each joint over steps of 1/30 s, in arm lengths per second so that tall and short actors compare.
  Head, trunk, arms and hands are measured relative to the pelvis (gestures), pelvis and legs in the room (moving
  around). One value per recording: the mean speed over time, averaged over the joints of a body part.
- **Face**: 51 facial blendshapes, grouped into 15 named movements; intensity (mean weight) and movement (mean change
  per second).
- **Voice**: loudness of the audio over time.
- **Reference**: each value is divided by the same actor's neutral level; for the face and the voice the other emotions
  are offered as a second reference, because the neutral block was recorded separately.
- **Checks**: the body and face measures were recomputed with independent code from the raw files, with no
  differences beyond rounding.

Full description (data, methods, design, results): the project report in `report/`; details on the projections in
`docs/pca.md` and `docs/tsne.md`.
Design choices follow the course guidelines summarized in `docs/course_guidelines.md`.

## Open the site

Open `web/index.html` in a browser, or serve the folder with `python -m http.server --directory web` and open
`http://localhost:8000`. An internet connection is needed for D3 and the fonts; all the data the page uses are already
in `web/data/`.

Built with plain HTML, CSS and JavaScript with [D3 v7](https://d3js.org).

## Repository

```
web/            the visualization (index.html, style.css, js/, data/)
pipeline/       Python scripts that turn the raw BEAT files into the data of the site
data/processed/ results of the pipeline (CSV and JSON summaries, reports)
data/raw/       raw BEAT files, not in the repository (17 GB)
tests/          data checks (Python) and interface checks (tests/browser.html)
docs/           project notes, course guidelines, PCA and t-SNE methods
archive/        first prototype and older notes
```

## Regenerate the data

Python 3.9 or later, `pip install -r requirements.txt`. The raw files come from the Hugging Face dataset
`H-Liu1997/BEAT` (`beat_english_v0.2.1`): 10 actors with 4 hours of recordings each; 780 recordings are used (24
neutral per actor, evenly spaced, and all the emotional ones). `data/raw/` must contain `beat_english_v0.2.1/`;
`beat_preprocess.py` downloads it there.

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
python pipeline/export_web_pca.py
```

t-SNE uses separate libraries (Python 3.10+, `pip install -r requirements-projections.txt`, then
`python pipeline/export_web_tsne.py`).

## Checks

- `python tests/verify_web_export.py`: every value of the site against the processed data.
- `python tests/verify_pca.py` and `python tests/verify_tsne.py`: the projections against independent computations.
- Interface: serve the repository root (`python -m http.server 8766 --directory .`) and open
  `http://localhost:8766/tests/browser.html`.
