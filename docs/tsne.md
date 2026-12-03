# Body movement profiles: t-SNE

Implemented on 3 December 2026 in the home page (`web/index.html`), directly below the overview table, alongside PCA.
Old `web/pca.html` links redirect there with settings preserved. This is an exploratory visualization of the same
70 actor/emotion profiles, not a classifier, hypothesis test or demonstration of emotion clusters.

## Input and method

`pipeline/export_web_tsne.py` reads `data/processed/d3_summary.json` and uses `build_pca` from the existing PCA exporter
to obtain exactly the same 70×9 standardized input matrix. It does **not** fit t-SNE on the two PCA scores. See
[pca.md](pca.md) for all nine body groups, aggregation, neutral references and six-decimal source precision.
After pulling `e9d5e77`, both projections use **`pos_norm_mean`**: temporal mean speed inside each recording, then
mean across recordings, consistently with the updated overview and Body views. Both maps were refitted.
Each input is log2(emotion mean speed / actor's neutral mean speed), centered and sample-standardized (ddof=1).
All 70 profiles have equal weight. No actor ID, emotion label or coordinate jitter enters the fit.

Exact t-SNE (scikit-learn 1.6.1) computes Euclidean affinities in all nine dimensions, chooses a Gaussian bandwidth
per profile to match the requested entropy/perplexity, symmetrizes the affinities, then minimizes KL(P||Q) against
two-dimensional Student-t affinities. Early exaggeration is temporary; the exported KL is the final ordinary loss.

Recorded parameters:

- 2 output dimensions, `metric="euclidean"`, `method="exact"` (70 points do not require Barnes–Hut approximation).
- Perplexities **5, 15, 30**, crossed with random seeds **0, 1, 2**: all nine runs are exported and inspectable.
- `init="random"` so the seeds test distinct starts; fixed `random_state` for each run.
- Learning rate **50**, early exaggeration **12**, at most **3,000** iterations, `n_iter_without_progress=300`,
  `min_grad_norm=1e-7`. The library checks progress every 50 iterations; stopping does not guarantee a global optimum.
- One thread (`threadpool_limits(1)`, `n_jobs=1`) for repeatable export in the recorded environment.
- Coordinates translated to mean zero in float64 after optimization; no rotation, per-axis scaling or label-based
  orientation. Translation preserves all distances, neighbors and KL. Units and orientation are arbitrary.

Default perplexity **15** was chosen as an intermediate neighborhood size before inspecting label separation.
At that perplexity choose the lowest final KL among the three starts: **seed 1** on the current source.
Changing perplexity similarly chooses its lowest-KL start; the seed selector exposes every alternative.
KL losses at different perplexities are **not comparable** because their high-dimensional affinities differ.
No settings are selected for visually separated emotion groups.

The export records source SHA-256, standardized matrix SHA-256 (little-endian float64), profile order, preprocessing,
parameters, library versions, all coordinates, losses, iteration counts and diagnostics. The browser checks source
hash, metric and profile identity/order against PCA and disables t-SNE with an explanatory message if they differ.

## Diagnostics and verified results

All metrics use **k=5** and are computed without emotion labels:

- **Trustworthiness:** rank penalty for false neighbors introduced by the map. Range 0–1, higher is better; it is
  not a percentage of variance or a probability that the map is correct.
- **Neighbor retention:** for each profile, overlap of its original and mapped five-neighbor sets divided by 5;
  average over all 70 profiles. It directly measures how many original neighbors remain nearby.
- **Seed neighbor agreement:** the same overlap fraction between two map neighbor sets, averaged over profiles and
  the two other seeds at the **same perplexity**. It measures local repeatability, not global layout stability.

Verified on the current mean-speed source, default perplexity 15 / seed 1: KL **0.172276**, trustworthiness **0.990184**,
neighbor retention **81.1%**, seed neighbor agreement **90.0%**, stopped at **900** iterations.
Across all nine maps, trustworthiness is approximately 0.972–0.990. These high values do not remove parameter
sensitivity or establish clusters. All perplexity-5 runs reach the 3,000-iteration cap; the UI marks this as “limit”,
without claiming convergence. Full results are in generated `web/data/tsne_data.js` and the UI's diagnostic table.

## Interface rationale and limits

- Preserve the existing Ubuntu/neutral interface, emotion colors and explicit PCA default. Swap methods in one
  plot while retaining actor/emotion selection and source detail (L6 comparison by swapping; L3 coordinated views).
- Keep all 70 points, fading unhighlighted profiles rather than removing them (L4 variability; L8 focus + context).
  Choosing an emotion highlights all ten actors, including during hover and point inspection.
- Within a fit, use equal pixels per coordinate unit and fixed axes on highlight (L2 position encoding).
  Each different fit has its own bounds; distances and coordinate values must not be compared between fits.
  Switching is immediate, without animated paths that might imply measured trajectories.
- t-SNE has no linear component weights or explained-variance percentage. Hide the PCA weights and variance summary
  in this mode. State arbitrary units, sensitivity and the limitations of gaps/cluster sizes close to the map
  (L4 dimensionality-reduction cautions in `course_guidelines.md`). No ellipses, hulls or cluster labels are inferred.
- Shareable home hash (`#menu?method=tsne&…`) contains method, perplexity, seed, actor, emotion and selected profile.
  The existing controller owns the URL; opening emotion details hides the projections, and returning home retains
  their settings and selection. Escape in emotion details does not clear the hidden projection selection. Keyboard navigation and
  details on demand are shared with PCA (L1/L8); diagnostics use semantic tables and native labeled selects.

The scientific limits of PCA's inputs still apply: only ten actors, aggregated conditions, correlated body groups,
neutral block effects, different neutral texts and tracking quality. No face or voice inputs are included.

## Reproduce and verify

Use a separate Python >=3.10 environment; the original raw-data pipeline requirements remain unchanged:

```sh
python -m pip install -r requirements-projections.txt
python pipeline/export_web_tsne.py
python tests/verify_tsne.py
```

The reference export used Python 3.13.5, NumPy 2.1.3, SciPy 1.15.3 and scikit-learn 1.6.1 on macOS.
Exact coordinates can depend on numerical libraries/platform; the verifier's byte-identical refit is a strict check
in the recorded environment. If changing that environment, regenerate and verify the corresponding artifact rather
than comparing different local minima across library versions.

The verifier reconstructs all 630 standardized inputs from the summary, compares them with PCA, independently
matches affinity entropies, recomputes KL (absolute tolerance 3e-5 for the library's entropy search/float32 distances),
recomputes trustworthiness from ranks, checks neighbor retention and seed agreement, and refits all nine maps.
`tests/browser.html` checks all nine coordinate sets, equal aspect, ten-actor emotion highlighting, method switches,
selection details, keyboard navigation, hash restoration and light/dark layouts at 320/390/1100 px.
Browser verification includes existing overview/Body/Face/voice regressions, placement below the overview,
independent tooltips, navigation back from emotion details, old-link redirects, both themes and narrow viewports.

Primary references: [scikit-learn t-SNE documentation](https://scikit-learn.org/1.6/modules/generated/sklearn.manifold.TSNE.html),
[van der Maaten's t-SNE FAQ](https://lvdmaaten.github.io/tsne/) and
[van der Maaten & Hinton (2008)](https://jmlr.org/papers/v9/vandermaaten08a.html).
