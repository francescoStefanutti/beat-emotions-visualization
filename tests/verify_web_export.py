"""Check the recording export against the processed source without raw files or dependencies."""
import csv
import json
import subprocess
import sys
import tempfile
from pathlib import Path
from statistics import mean

ROOT = Path(__file__).resolve().parents[1]

def parse_web(text):
    return json.loads(text.split('window.VIZ1_DATA = ', 1)[1].strip().removesuffix(';'))

current = parse_web((ROOT / 'web/data/web_data.js').read_text())
original = parse_web(subprocess.check_output(['git', 'show', 'HEAD:web/data/web_data.js'], cwd=ROOT, text=True))
original['body'].pop('recordings', None)
without_recordings = json.loads(json.dumps(current))
without_recordings['body'].pop('recordings')
for key in ['values', 'recordings', 'min_reference']:
    original['face'].pop(key, None)
    without_recordings['face'].pop(key, None)
assert without_recordings == original, 'Existing metrics or menu animation changed'
source = json.loads((ROOT / 'data/processed/d3_summary.json').read_text())
cells = {(c['speaker'], c['emotion_code'], c['group']): c for c in source['cells'] if c['metric'] == 'pos_norm_median'}
with (ROOT / 'data/processed/activity_by_group.csv').open(newline='') as f:
    raw_groups = {(int(r['speaker']), int(r['emotion_code']), r['group'], int(r['seq'])): float(r['pos_norm_median']) for r in csv.DictReader(f)}
count = 0
for part in current['body']['parts']:
    for emotion, actors in current['body']['recordings'][part['id']].items():
        for actor, recordings in actors.items():
            sp, code = int(actor), int(emotion)
            groups = [{v['seq']: v['v'] for v in cells[(sp, code, g)]['values']} for g in part['groups']]
            assert {r['seq'] for r in recordings} == set(groups[0])
            for r in recordings:
                expected = mean(raw_groups[(sp, code, g, r['seq'])] for g in part['groups'])
                assert abs(expected - r['v']) <= 1e-6
                count += 1
            assert abs(mean(r['v'] for r in recordings) - current['body']['speed'][part['id']][emotion][actor]) <= 5.2e-5
assert all(r['seq'] != 1 for r in current['body']['recordings']['hands']['1']['9'])
all_cells = {(c['metric'], c['speaker'], c['emotion_code'], c['group']): c for c in source['cells']}
face_count = 0
for measure, metric in [('intensity', 'bs_mean'), ('movement', 'bs_motion')]:
    assert current['face']['min_reference'][measure] == source['meta']['min_neutral'][metric]
    for move in current['face']['movements']:
        for emotion, actors in current['face']['values'][measure][move['id']].items():
            for actor, value in actors.items():
                cell = all_cells[(metric, int(actor), int(emotion), move['unit'])]
                assert value == cell['mean']
                records = current['face']['recordings'][measure][move['id']][emotion][actor]
                assert records == cell['values'], 'Face recording exclusion or value changed'
                assert abs(mean(r['v'] for r in records) - value) <= 5.1e-7
                face_count += len(records)
with tempfile.TemporaryDirectory() as directory:
    out = Path(directory) / 'web_data.js'
    out.write_text((ROOT / 'web/data/web_data.js').read_text())
    subprocess.run([sys.executable, str(ROOT / 'pipeline/export_web_data.py'), '--reuse-menu', '--out', str(out)], check=True, capture_output=True)
    assert parse_web(out.read_text()) == current, 'Export is not reproducible'
print(f'PASS: {count} body + {face_count} face recording values agree with the source; exclusions, previous metrics and menu preserved; export reproducible.')
