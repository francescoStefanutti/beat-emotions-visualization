#!/usr/bin/env python3
"""
BEAT - dati della vista "nel tempo" della pagina web/ (stesse parole, dieci corpi).

Per ogni emozione si usa una registrazione che tutti e 10 gli attori hanno completa (BVH non troncato) e in cui
ognuno legge almeno l'80% delle parole del testo di riferimento: lo stesso numero di registrazione e' lo stesso testo.
Per ogni attore:
  - velocita' di posizione delle 5 parti istante per istante, con le stesse definizioni di beat_preprocess.py
    (passo 1/30 s, bacino e gambe nel mondo, il resto nel sistema del bacino, lunghezze del braccio al secondo),
    media ogni 0,1 s e divisa per la velocita' tipica del neutro dello stesso attore (la stessa del grafico Speed);
  - allineamento sulle parole: le parole uguali a quelle del riferimento (sophie, l'attrice piu' vicina alla mediana)
    diventano punti di aggancio; tra un aggancio e l'altro il tempo e' interpolato in modo lineare. La serie
    dell'attore e' poi letta sui tempi del riferimento e lisciata su 0,5 s;
  - lo scheletro nel mondo visto di fronte (15 pose al secondo, senza dita) sui tempi dell'attore, con gli agganci
    per passare dal tempo del riferimento al suo.
Scrive web/data/time/time_<emozione>.js (serie e parole) e skel_<emozione>_<attore>.js (scheletri, caricati
solo quando servono). File .js e non .json per aprire la pagina con doppio clic.

Uso: python export_web_time.py      (circa 5 minuti: legge 70 BVH)
"""
import argparse
import csv
import difflib
import json
import math
import re
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import beat_preprocess as pb   # noqa: E402
import beat_extra as ex    # noqa: E402
from export_web_data import BODY_METRIC, BODY_PARTS, EMOTION_ORDER   # noqa: E402

RECORDINGS = {1: 71, 2: 74, 3: 83, 4: 91, 5: 96, 6: 108, 7: 113}   # scelte: tutti e 10 completi, allineamento migliore
REF_ACTOR = 7                     # sophie
DT, SMOOTH_BINS, SKEL_FPS = 0.1, 5, 15


def words_of(path):
    """Parole del livello 'words' del TextGrid: [(inizio, fine, parola normalizzata)]."""
    out = []
    for t0, t1, w in [(x["t0"], x["t1"], x["w"]) for x in ex.textgrid_words(path)]:
        w2 = re.sub(r"[^a-z']", "", w.lower())
        if w2:
            out.append((t0, t1, w2))
    return out


def anchors(ref_words, act_words):
    """Punti (tempo del riferimento, tempo dell'attore) dalle parole uguali, in ordine e strettamente crescenti."""
    m = difflib.SequenceMatcher(None, [w for *_, w in ref_words], [w for *_, w in act_words], autojunk=False)
    pts, matched = [(0.0, 0.0)], 0
    for b in m.get_matching_blocks():
        for k in range(b.size):
            r, a = ref_words[b.a + k], act_words[b.b + k]
            pts.append(((r[0] + r[1]) / 2, (a[0] + a[1]) / 2))
            matched += 1
    clean = [pts[0]]
    for p in pts[1:]:
        if p[0] > clean[-1][0] + 1e-3 and p[1] > clean[-1][1] + 1e-3:
            clean.append(p)
    return clean, matched / max(1, len(ref_words))


def warp(t_ref, pts, act_dur):
    """Tempo dell'attore per i tempi del riferimento: lineare tra gli agganci, pendenza 1 oltre l'ultimo."""
    r = np.array([p[0] for p in pts]); a = np.array([p[1] for p in pts])
    out = np.interp(t_ref, r, a)
    after = t_ref > r[-1]
    out[after] = a[-1] + (t_ref[after] - r[-1])
    return np.clip(out, 0, act_dur)


def part_series(root, sp, stem, neutral_speed):
    joints, data, _, ft = pb.parse_bvh(pb.seq_path(root, sp, stem, "bvh"))
    names = [j["name"] for j in joints]
    offs = {j["name"]: j["offset"] for j in joints}
    scale = sum(float(np.linalg.norm(offs[k])) for k in ("RightArm", "RightForeArm", "RightHand"))
    pos, t_pos, P, fps = ex.body_motion(joints, data, ft)
    n_bins = int(math.ceil(data.shape[0] * ft / DT))
    series = {}
    for pid, _, groups in BODY_PARTS:
        g_vals = []
        for g in groups:
            ix = [j for j, nm in enumerate(names) if pb.joint_group(nm) == g]
            g_vals.append(np.nanmean(pos[:, ix], axis=1) / scale)
        per_t = np.mean(g_vals, axis=0)
        series[pid] = ex.bin_mean(per_t, t_pos, DT, n_bins) / neutral_speed[pid]
    Q, _ = ex.canonical_world(P, names)
    keep = [i for i, n in enumerate(names) if "Hand" not in n or n in ("RightHand", "LeftHand")]

    def parent(i):
        p = joints[i]["parent"]
        while p >= 0 and p not in keep:
            p = joints[p]["parent"]
        return keep.index(p) if p >= 0 else -1
    idx = np.arange(0, Q.shape[0], fps / SKEL_FPS).round().astype(int)
    idx = idx[idx < Q.shape[0]]
    F = Q[idx][:, keep, :2]
    F[..., 0] -= F[:, :1, 0].mean()
    skel = {"fps": SKEL_FPS, "joints": [[names[i], parent(i)] for i in keep], "frames": np.round(F).astype(int).reshape(len(F), -1).tolist()}
    # pelvis seen from above (x = the actor's right-left, z = towards the front), centred on its mean position
    # (canonical_world), same frames as the skeleton: where the actor stands and walks in the room
    skel["hips_xz"] = np.round(Q[idx][:, 0][:, [0, 2]]).astype(int).reshape(-1).tolist()
    return series, n_bins * DT, skel


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=str(Path(__file__).resolve().parent.parent / "data"), help="cartella dei dati: raw/ (BEAT scaricato) e processed/ (risultati)")
    ap.add_argument("--out", default=str(Path(__file__).resolve().parent.parent / "web" / "data" / "time"))
    a = ap.parse_args()
    root, out = Path(a.root), Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    D = json.loads((root / "processed" / "d3_summary.json").read_text(encoding="utf-8"))
    C = {(c["metric"], c["speaker"], c["emotion_code"], c["group"]): c for c in D["cells"]}
    actors = [(s["id"], s["name"]) for s in D["speakers"]]
    with open(root / "processed" / "sequences.csv", newline="", encoding="utf-8") as f:
        seqs = list(csv.DictReader(f))
    for code, ename in EMOTION_ORDER:
        n = RECORDINGS[code]
        stems = {int(r["speaker"]): r["stem"] for r in seqs if int(r["seq"]) == n and int(r["emotion_code"]) == code}
        assert len(stems) == 10, (ename, n, len(stems))
        ref_words = words_of(pb.seq_path(root, REF_ACTOR, stems[REF_ACTOR], "TextGrid"))
        ref_dur = pb.read_csv_label(pb.seq_path(root, REF_ACTOR, stems[REF_ACTOR], "csv"))[1]
        grid = (np.arange(int(round(ref_dur / DT))) + 0.5) * DT
        obj = {"emotion": ename, "code": code, "recording": n, "ref_actor": REF_ACTOR, "dt": DT, "duration": round(ref_dur, 2),
               "smooth_s": SMOOTH_BINS * DT, "words": [[round(t0, 2), round(t1, 2), w] for t0, t1, w in ref_words], "actors": {}}
        for sp, name in actors:
            neutral = {pid: float(np.mean([C[(BODY_METRIC, sp, 0, g)]["mean"] for g in gs])) for pid, _, gs in BODY_PARTS}
            series, act_dur, skel = part_series(root, sp, stems[sp], neutral)
            pts, cover = anchors(ref_words, words_of(pb.seq_path(root, sp, stems[sp], "TextGrid")))
            t_act = warp(grid, pts, act_dur)
            act_t = (np.arange(len(next(iter(series.values())))) + 0.5) * DT
            warped = {}
            for pid, s in series.items():
                ok = ~np.isnan(s)
                v = np.interp(t_act, act_t[ok], s[ok])
                v = np.convolve(v, np.ones(SMOOTH_BINS) / SMOOTH_BINS, mode="same")
                warped[pid] = [round(float(x), 3) for x in v]
            obj["actors"][str(sp)] = {"name": name, "coverage": round(cover, 2), "duration": round(act_dur, 2),
                                      "anchors": [[round(r, 2), round(t, 2)] for r, t in pts], "series": warped}
            skel_text = "window.VIZ1_SKEL = window.VIZ1_SKEL || {};\nwindow.VIZ1_SKEL[%s] = %s;\n" % (
                json.dumps("%s_%d" % (ename, sp)), json.dumps(skel, separators=(",", ":")))
            (out / ("skel_%s_%d.js" % (ename, sp))).write_text(skel_text, encoding="utf-8")
            print("  %-9s %-10s registrazione %d: parole in comune %.0f%%, durata %.1f s (riferimento %.1f s)" % (
                ename, name, n, 100 * cover, act_dur, ref_dur))
        text = "// Generato da pipeline/export_web_time.py: non modificare a mano.\nwindow.VIZ1_TIME = window.VIZ1_TIME || {};\n" + \
               "window.VIZ1_TIME[%s] = %s;\n" % (json.dumps(ename), json.dumps(obj, ensure_ascii=False, separators=(",", ":")))
        (out / ("time_%s.js" % ename)).write_text(text, encoding="utf-8")
        print("%s: %d KB" % (out / ("time_%s.js" % ename), len(text.encode("utf-8")) // 1024))


if __name__ == "__main__":
    main()
