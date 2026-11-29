#!/usr/bin/env python3
"""
BEAT - face data for the "Over time" view of the web page (same words, ten faces).

Uses the same 7 recordings and the same word alignment as the body ("export_web_time.py"): the anchors and durations
are read from web/data/time/time_<emotion>.js, so body and face are aligned in exactly the same way.
For every actor and each of the 15 named face movements of the page (export_web_data.FACE_MOVES):
  - intensity = mean blendshape weight in each 0.1 s bin; movement = mean |dweight|/dt in each bin
    (for merged left/right units: mean of the two blendshapes). These are the time-resolved versions of bs_mean and
    bs_motion in d3_summary.json: their average over the recording gives back the per-recording value;
  - read on the reference (sophie) timeline through the anchors, then a centered 0.5 s moving average;
  - the actor's references for that emotion: neutral mean and mean of the other emotions (from d3_summary.json),
    null when the summary has no ratio (reference close to zero).
Series are stored as raw values; the page divides them by the chosen reference.
Writes web/data/time/face_<emotion>.js. Needs the raw face .json files in data/raw.

Usage: python pipeline/export_web_face_time.py     (run after export_web_time.py)
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import beat_preprocess as pb   # noqa: E402
import beat_extra as ex    # noqa: E402
from export_web_data import EMOTION_ORDER, FACE_MOVES, FACE_MEASURES   # noqa: E402
from export_web_time import RECORDINGS, DT, SMOOTH_BINS, warp   # noqa: E402


def read_js_object(path, var):
    text = Path(path).read_text(encoding="utf-8")
    start = text.index("%s[" % var)
    return json.loads(text[text.index("= ", start) + 2:].rstrip().rstrip(";"))


def face_series(path, units):
    """Per unit: (intensity per frame, movement per frame-step, times of frames, times of steps)."""
    names, W, t = ex.read_face(path)
    dt = float(np.median(np.diff(t)))
    out = {}
    for u in units:
        ix = [names.index(m) for m in u["members"]]
        level = W[:, ix].mean(axis=1)
        motion = (np.abs(np.diff(W[:, ix], axis=0)) / dt).mean(axis=1)
        out[u["id"]] = (level, motion)
    return out, t, (t[:-1] + t[1:]) / 2


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=str(Path(__file__).resolve().parent.parent / "data"))
    ap.add_argument("--time", default=str(Path(__file__).resolve().parent.parent / "web" / "data" / "time"))
    a = ap.parse_args()
    root, tdir = Path(a.root), Path(a.time)
    D = json.loads((root / "processed" / "d3_summary.json").read_text(encoding="utf-8"))
    C = {(c["metric"], c["speaker"], c["emotion_code"], c["group"]): c for c in D["cells"]}
    units = {u["id"]: u for u in D["meta"]["face_units"]}
    stems = {}
    for s in D["sequences"]:
        stems.setdefault((s["seq"], s["emotion_code"]), {})[s["speaker"]] = s
    names = {s["id"]: s["name"] for s in D["speakers"]}

    for code, ename in EMOTION_ORDER:
        T = read_js_object(tdir / ("time_%s.js" % ename), "VIZ1_TIME")
        grid = (np.arange(int(round(T["duration"] / DT))) + 0.5) * DT
        obj = {"emotion": ename, "recording": T["recording"], "dt": DT, "smooth_s": SMOOTH_BINS * DT,
               "moves": [m[0] for m in FACE_MOVES], "actors": {}}
        for sid, act in T["actors"].items():
            sp = int(sid)
            seq = stems[(T["recording"], code)][sp]
            if seq.get("face_static") or not seq.get("has_face", True):
                print("  %s %s: no usable face, skipped" % (ename, names[sp]))
                continue
            stem = "%d_%s_0_%d_%d" % (sp, names[sp], T["recording"], T["recording"])
            path = pb.seq_path(root, sp, stem, "json")
            per_unit, t_frames, t_steps = face_series(path, [units[m[3]] for m in FACE_MOVES])
            n_bins = int(np.ceil(act["duration"] / DT))
            t_act = warp(grid, act["anchors"], act["duration"])
            act_t = (np.arange(n_bins) + 0.5) * DT
            entry = {"intensity": {}, "movement": {}, "ref": {"intensity": {}, "movement": {}}}
            for mid, _, _, unit in FACE_MOVES:
                level, motion = per_unit[unit]
                for mname, series, times in (("intensity", level, t_frames), ("movement", motion, t_steps)):
                    b = ex.bin_mean(series, times, DT, n_bins)
                    ok = ~np.isnan(b)
                    v = np.interp(t_act, act_t[ok], b[ok])
                    v = np.convolve(v, np.ones(SMOOTH_BINS) / SMOOTH_BINS, mode="same")
                    entry[mname][mid] = [round(float(x), 4) for x in v]
                    cell = C[(FACE_MEASURES[mname], sp, code, unit)]
                    entry["ref"][mname][mid] = {
                        "neutral": round(cell["neutral_mean"], 5) if cell.get("ratio") is not None else None,
                        "others": round(cell["other_mean"], 5) if cell.get("ratio_other") is not None else None}
            obj["actors"][sid] = entry
        text = "// Generated by pipeline/export_web_face_time.py: do not edit by hand.\n" + \
               "window.VIZ1_FACE_TIME = window.VIZ1_FACE_TIME || {};\n" + \
               "window.VIZ1_FACE_TIME[%s] = %s;\n" % (json.dumps(ename), json.dumps(obj, separators=(",", ":")))
        out = tdir / ("face_%s.js" % ename)
        out.write_text(text, encoding="utf-8")
        print("%s: %d actors, %d KB" % (out.name, len(obj["actors"]), len(text.encode("utf-8")) // 1024))


if __name__ == "__main__":
    main()
