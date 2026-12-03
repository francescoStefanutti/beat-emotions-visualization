#!/usr/bin/env python3
"""Independently verify t-SNE inputs, affinities/KL, neighbor diagnostics and reproducibility."""
import hashlib
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]


def read_export(path, name):
    return json.loads(path.read_text().split('window.' + name + ' = ', 1)[1].strip().removesuffix(';'))


def squared_distances(values):
    a = np.asarray(values, dtype=float)
    return np.sum((a[:, None, :] - a[None, :, :]) ** 2, axis=2)


def ranked_neighbors(distances):
    d = distances.copy()
    np.fill_diagonal(d, np.inf)
    return np.argsort(d, axis=1, kind='stable')


def agreement(a, b, k):
    return np.mean([len(set(x[:k]) & set(y[:k])) / k for x, y in zip(a, b)])


def joint_affinities(distances, perplexity):
    """Independent entropy-matching search; no sklearn private probability helper."""
    n = len(distances)
    conditional = np.zeros((n, n))
    for i in range(n):
        others = np.arange(n) != i
        d = distances[i, others]
        d = d - d.min()  # Stabilize exponentials without changing probabilities.
        beta, lower, upper = 1.0, 0.0, np.inf
        for _ in range(150):
            probabilities = np.exp(-beta * d)
            probabilities /= probabilities.sum()
            nonzero = probabilities > 0
            entropy = -np.sum(probabilities[nonzero] * np.log(probabilities[nonzero]))
            error = entropy - np.log(perplexity)
            if abs(error) < 1e-8:
                break
            if error > 0:
                lower = beta
                beta = beta * 2 if np.isinf(upper) else (beta + upper) / 2
            else:
                upper = beta
                beta = (beta + lower) / 2
        assert abs(error) < 1e-7, 'Affinity entropy did not converge'
        conditional[i, others] = probabilities
    joint = (conditional + conditional.T) / (2 * n)
    np.testing.assert_allclose(joint.sum(), 1, atol=1e-14)
    assert np.all(np.diag(joint) == 0)
    return joint


data = read_export(ROOT / 'web/data/tsne_data.js', 'VIZ1_TSNE')
pca = read_export(ROOT / 'web/data/pca_data.js', 'VIZ1_PCA')
raw = (ROOT / 'data/processed/d3_summary.json').read_bytes()
source = json.loads(raw)
assert data['source_sha256'] == pca['source_sha256'] == hashlib.sha256(raw).hexdigest()
assert data['n'] == 70 and data['dimensions'] == 9
assert data['perplexities'] == [5, 15, 30] and data['seeds'] == [0, 1, 2]
assert data['parameters']['method'] == 'exact' and data['parameters']['metric'] == 'euclidean'
assert data['metric'] == pca['metric'] == 'pos_norm_mean'
cells = {(c['speaker'], c['emotion_code'], c['group']): c['mean'] for c in source['cells'] if c['metric'] == 'pos_norm_mean'}
ratios = np.array([[cells[p['actor'], p['emotion'], f['id']] / cells[p['actor'], 0, f['id']]
                    for f in pca['features']] for p in data['profiles']])
logs = np.log2(ratios)
z = (logs - logs.mean(axis=0)) / logs.std(axis=0, ddof=1)
assert data['profiles'] == [dict(actor=p['actor'], emotion=p['emotion']) for p in pca['points']]
np.testing.assert_array_equal(z, [p['standardized'] for p in pca['points']])
assert data['input_sha256'] == hashlib.sha256(z.astype('<f8').tobytes()).hexdigest()
np.testing.assert_allclose(data['preprocessing']['means'], logs.mean(axis=0), atol=1e-14)
np.testing.assert_allclose(data['preprocessing']['stds'], logs.std(axis=0, ddof=1), atol=1e-14)
assert len(data['runs']) == 9
assert {(r['perplexity'], r['seed']) for r in data['runs']} == {(p, s) for p in data['perplexities'] for s in data['seeds']}
n, k = len(z), data['neighbors_k']
high_distances = squared_distances(z)
high_order = ranked_neighbors(high_distances)
ranks = np.empty((n, n), dtype=int)
for i in range(n):
    ranks[i, high_order[i]] = np.arange(1, n + 1)
affinities = {p: joint_affinities(high_distances, p) for p in data['perplexities']}
orders = {}
for r in data['runs']:
    xy = np.array(r['coordinates'])
    assert xy.shape == (70, 2) and np.all(np.isfinite(xy))
    np.testing.assert_allclose(xy.mean(axis=0), 0, atol=1e-12)
    low = squared_distances(xy)
    order = ranked_neighbors(low)
    orders[r['perplexity'], r['seed']] = order
    penalty = sum(max(0, ranks[i, j] - k) for i in range(n) for j in order[i, :k])
    trust = 1 - 2 * penalty / (n * k * (2 * n - 3 * k - 1))
    np.testing.assert_allclose(r['trustworthiness'], trust, atol=1e-14)
    np.testing.assert_allclose(r['neighbor_retention'], agreement(high_order, order, k), atol=1e-14)
    q = 1 / (1 + low)
    np.fill_diagonal(q, 0)
    q /= q.sum()
    p = affinities[r['perplexity']]
    valid = p > 0
    kl = np.sum(p[valid] * np.log(p[valid] / q[valid]))
    # sklearn's entropy matching uses 1e-5 tolerance and float32 distances.
    np.testing.assert_allclose(r['kl'], kl, rtol=0, atol=3e-5)
    assert 250 < r['iterations'] <= data['parameters']['max_iter']
for r in data['runs']:
    expected = np.mean([agreement(orders[r['perplexity'], r['seed']], orders[r['perplexity'], s], k)
                        for s in data['seeds'] if s != r['seed']])
    np.testing.assert_allclose(r['seed_neighbor_agreement'], expected, atol=1e-14)
default = data['default']
assert default['perplexity'] == 15
assert default['seed'] == min((r for r in data['runs'] if r['perplexity'] == 15), key=lambda r: r['kl'])['seed']
with tempfile.TemporaryDirectory() as tmp:
    output = Path(tmp) / 'tsne.js'
    subprocess.run([sys.executable, str(ROOT / 'pipeline/export_web_tsne.py'), '--output', str(output)], check=True, stdout=subprocess.DEVNULL)
    rebuilt = read_export(output, 'VIZ1_TSNE')
    # Refit checks use the recorded library versions; other versions can give different local minima.
    assert rebuilt['versions'] == data['versions'], 'Use the recorded NumPy/SciPy/sklearn versions for exact reproduction'
    assert output.read_bytes() == (ROOT / 'web/data/tsne_data.js').read_bytes(), 'Export is not reproducible'
print('PASS: identical 70×9 PCA inputs; all 9 runs have independently verified KL/trust/neighbors; full export reproducible.')
