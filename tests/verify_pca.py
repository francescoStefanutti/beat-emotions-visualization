#!/usr/bin/env python3
"""Check exported scores against source cells and an independent covariance eigendecomposition."""
import hashlib
import json
import csv
import statistics
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
raw = (ROOT / 'data/processed/d3_summary.json').read_bytes()
source = json.loads(raw)
export_path = ROOT / 'web/data/pca_data.js'
data = json.loads(export_path.read_text().split('window.VIZ1_PCA = ', 1)[1].strip().removesuffix(';'))
assert data['source_sha256'] == hashlib.sha256(raw).hexdigest()
assert len(data['points']) == 70 and len(data['features']) == 9
assert len({(p['actor'], p['emotion']) for p in data['points']}) == 70
assert data['metric'] == 'pos_norm_mean'
cells = {(c['speaker'], c['emotion_code'], c['group']): c for c in source['cells'] if c['metric'] == 'pos_norm_mean'}
with (ROOT / 'data/processed/activity_by_group.csv').open() as f:
    recorded = {(int(r['speaker']), int(r['emotion_code']), r['group'], int(r['seq'])): float(r['pos_norm_mean']) for r in csv.DictReader(f)}
# Summary means are rounded to six decimals. Honor each cell's recording exclusions.
for (a, e, g), cell in cells.items():
    csv_mean = statistics.mean(recorded[a, e, g, p['seq']] for p in cell['values'])
    assert abs(cell['mean'] - csv_mean) <= 5.1e-7
ratios = []
for p in data['points']:
    emotional = [cells[p['actor'], p['emotion'], f['id']]['mean'] for f in data['features']]
    neutral = [cells[p['actor'], 0, f['id']]['mean'] for f in data['features']]
    np.testing.assert_allclose(p['speeds'], emotional, rtol=0, atol=1e-14)
    np.testing.assert_allclose(p['neutral'], neutral, rtol=0, atol=1e-14)
    ratio = np.array(emotional) / neutral
    np.testing.assert_allclose(p['ratios'], ratio, rtol=0, atol=1e-14)
    ratios.append(ratio)
logs = np.log2(ratios)
means, stds = logs.mean(axis=0), logs.std(axis=0, ddof=1)
np.testing.assert_allclose(data['preprocessing']['means'], means, atol=1e-14)
np.testing.assert_allclose(data['preprocessing']['stds'], stds, atol=1e-14)
z = (logs - means) / stds
np.testing.assert_allclose([p['standardized'] for p in data['points']], z, atol=1e-13)
covariance = np.cov(z, rowvar=False)
eigenvalues, eigenvectors = np.linalg.eigh(covariance)
order = np.argsort(eigenvalues)[::-1]
eigenvalues, eigenvectors = eigenvalues[order], eigenvectors[:, order]
for j in range(2):
    if eigenvectors[np.argmax(np.abs(eigenvectors[:, j])), j] < 0:
        eigenvectors[:, j] *= -1
expected_scores = z @ eigenvectors[:, :2]
np.testing.assert_allclose(data['components'], eigenvectors[:, :2].T, atol=1e-12)
np.testing.assert_allclose([p['scores'] for p in data['points']], expected_scores, atol=1e-12)
np.testing.assert_allclose(data['explained'], eigenvalues / eigenvalues.sum(), atol=1e-13)
np.testing.assert_allclose(np.array(data['components']) @ np.array(data['components']).T, np.eye(2), atol=1e-13)
reconstructed = expected_scores @ np.array(data['components'])
retained = 1 - np.sum((z - reconstructed) ** 2) / np.sum(z ** 2)
np.testing.assert_allclose(retained, sum(data['explained'][:2]), atol=1e-13)
with tempfile.TemporaryDirectory() as tmp:
    target = Path(tmp) / 'pca_data.js'
    subprocess.run([sys.executable, str(ROOT / 'pipeline/export_web_pca.py'), '--output', str(target)], check=True)
    assert target.read_bytes() == export_path.read_bytes(), 'Export is not reproducible'
print('PASS: all 630 ratios, standardization, weights and 70 projections agree with source/eigendecomposition; export reproducible.')
