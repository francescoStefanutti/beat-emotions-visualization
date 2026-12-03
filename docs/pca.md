# Body movement profiles (PCA)

Implemented on 3 December 2026 after discussion of session 4, slides 29–31. The view is integrated in `web/index.html`
directly below “All emotions at a glance”. `web/pca.html` redirects old shared links to that home section.
It uses the existing Ubuntu, neutral interface and fixed emotion hues.
The same page now offers [t-SNE](tsne.md) on the identical nine-dimensional inputs; the PCA remains the default.

## Question and design rationale

Do actors show similar movement changes when performing the same emotion? The map keeps every actor/emotion
profile visible (L4, variability), uses hue only for emotion identity (L2), and links actor highlighting across all
seven conditions (L3). Two aligned signed weight plots explain the component composition, following slide 31;
their shared linear scale is [-1, 1] (L2). A table exposes the exact weights. On selection, source measurements and
a link to the existing actor/emotion view are available (L1/L8, details on demand).

## Input and computation

`pipeline/export_web_pca.py` reads `data/processed/d3_summary.json` and writes `web/data/pca_data.js`.
It requires NumPy, already in the project requirements; no raw recordings are needed.

- 70 equally weighted rows: 10 actors x 7 emotional conditions. Actor and emotion are labels, not input features.
- Nine columns: `testa`, `tronco`, `spalle`, `braccia`, `avambracci`, `polsi`, `dita`, `bacino`, `gambe`.
  These are labeled Head, Trunk, Collarbones, Shoulders, Elbows, Wrists, Fingers, Pelvis and Legs.
- Source metric: **`pos_norm_mean`**, the mean of per-recording **temporal mean** speeds for that actor/condition/group,
  matching the updated overview and Body views. Taking a temporal mean within each recording is distinct from
  averaging the recordings within a condition; both are means here.
- Compute each ratio from the emotion cell mean divided by the same actor/group's neutral cell mean. These means
  have six decimal places; use them directly rather than the separately rounded four-decimal `ratio` field.
- Take log2 of each ratio (L6). Double and half the neutral speed become +1 and -1.
- Center each column across all 70 rows and divide by its sample standard deviation (`ddof=1`), as instructed in
  slide 30. Reject missing/nonpositive values and constant columns instead of silently imputing or omitting them.
- Apply NumPy SVD to the standardized 70 x 9 matrix. PC scores = standardized values multiplied by the component
  vectors. Order components by decreasing variance. For deterministic orientation, make the largest absolute weight
  of each vector positive. Sign choices do not affect explained variance or distances.
- Export the first two vectors/scores, all nine explained-variance fractions/eigenvalues, means/scales, the source
  SHA-256 and each profile's source speeds, neutral speeds, ratios and standardized values.

Neutral profiles are not extra fitted points. Coordinate zero is the average of the emotional profiles, not the
neutral condition. Highlighting never refits the PCA, changes coordinates, jitters points or rescales axes.
The scatterplot uses equal pixels per PC unit. Selection and actor/emotion highlights are saved in the URL fragment.
Choosing an emotion clears the previous actor/profile selection and highlights all ten actors in that emotion.
Hover, keyboard focus and inspecting a profile preserve those ten highlighted points. Choosing an actor instead
clears the emotion highlight and follows that actor across seven emotions, retaining the other points as context
(L3 coordinated highlighting; L8 focus + context).

## Verified results

On the current mean-speed source, PC1 explains **86.2091%**, PC2 **11.7774%**, together **97.9865%** of the standardized variance.
PC1's weights are all positive (0.2959–0.3548). PC2 weights wrists/fingers positively (0.5356/0.5439), versus negative
head/trunk/collarbones/pelvis/legs weights. Interpreting these as overall movement change and a hand-versus-rest
contrast is a descriptive reading of the weights; it does not demonstrate separate emotion clusters or causation.
The initial median-speed version retained 98.0560% in two components. Switching to means changes inputs, loadings and
point coordinates; the similar retained total does not imply identical maps. Both PCA and t-SNE were refitted after
the pull of `e9d5e77` rather than attaching old coordinates to the new metric.

This is a PCA of aggregated actor/condition profiles, not of individual recordings, frames or posture. Points show
between-actor differences in response to emotion; they do not show within-actor recording uncertainty. Nine correlated
groups partly duplicate information, and standardization does not remove that correlation. Neutral was recorded
separately/first, with different texts and session drift. Existing tracking limitations remain applicable.

## Reproduce and verify

```sh
python3 pipeline/export_web_pca.py
python3 tests/verify_pca.py
```

The verifier checks summary means against the included recordings in the processed CSV (respecting exclusions and
six-decimal rounding), all 630 exported ratios, standardization, orthonormal weights, explained variance, reconstruction
loss and all 70 scores against an independent covariance eigendecomposition. It also checks reproducible generation.
Browser checks in `tests/browser.html` cover PCA rendering, hover/pinning, fixed coordinates, numerical details,
keyboard operation, URL restoration and layout in both themes at 320/390/1100px, alongside existing view regressions.
Browser verification includes the original Body/Face/voice checks and clearing a PCA
selection from the chart background. Visual inspection covers desktop and phone layouts in light/dark themes;
the browser checks report no runtime errors or rejected data loads. Existing exported recording values also pass
`tests/verify_web_export.py` unchanged.
