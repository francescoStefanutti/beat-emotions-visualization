#!/usr/bin/env python3
"""
BEAT - verifica indipendente dei CSV a partire dai file grezzi.

Ricalcola da zero (con un parser BVH e una cinematica diversi da beat_preprocess.py, basati su scipy)
le metriche del corpo e le statistiche del viso, e le confronta con i CSV gia' prodotti.
Definizioni (versione 3): velocita' su un passo di 4 fotogrammi; bacino e gambe nel mondo, il resto nel sistema
del bacino; posizione costante (Spine) e giunti con rotazione costante = non definiti; frame sospetti e picco
calcolati tra fotogrammi consecutivi.
Attenzione: l'ordine delle rotazioni (canali nell'ordine del file, rotazioni intrinseche) e' lo stesso nei due
script, quindi questo controllo non lo verifica; e' stato verificato a parte (piedi fermi a terra, mani fuori
dal torace solo con quest'ordine).
Non importa beat_preprocess.py: serve solo numpy e scipy (pip install scipy).

Uso (PowerShell, cartella dello script):
  python beat_verify.py --sample 40     # prova rapida su 40 sequenze equidistanti
  python beat_verify.py                 # tutte le sequenze di processed\\sequences.csv
  python beat_verify.py --only 8:55,7:28

Serve: i file grezzi in <root>\\hf (quindi niente --delete-bvh) e in <root>\\processed:
sequences.csv, activity_by_group.csv, face_by_blendshape.csv (comando faceaudit).
Scrive processed\\verification_report.txt e processed\\verification_details.csv.
"""
import argparse
import collections
import csv
import json
import re
import sys
import time
from pathlib import Path

import numpy as np

try:
    from scipy.spatial.transform import Rotation as Rot
except ImportError:
    sys.exit("Serve scipy: pip install scipy")

BASE = "beat_english_v0.2.1/beat_english_v0.2.1"
GROUPS = ["testa", "tronco", "spalle", "braccia", "avambracci", "polsi", "dita", "bacino", "gambe"]
WORLD = ("bacino", "gambe")   # gruppi la cui posizione si misura nel mondo (gli altri nel sistema del bacino)
STEP = 4               # velocita' su un passo di 4 fotogrammi (1/30 s a 120 fps)
STILL_DEG = 1e-3       # canali di rotazione con variazione minore = giunto fermo (velocita' angolare non definita)
TOL_BODY = 1.2e-4      # i CSV sono arrotondati a 4 decimali
TOL_FACE = 2.0e-5      # i CSV del viso sono arrotondati a 5 decimali
OUTLIER_DEG_S = 2000.0
BODY_COLS = ["ang_mean", "ang_median", "pos_mean", "pos_norm_mean", "pos_norm_median"]


def path_of(root, sp, stem, ext):
    return Path(root) / "raw" / BASE / str(sp) / (stem + "." + ext)


def read_rows(p):
    with open(p, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


# ----------------------------------------------------------------------------- BVH (parser e cinematica indipendenti)
def parse_bvh(path):
    txt = Path(path).read_text(encoding="utf-8", errors="replace")
    head, _, mot = txt.partition("MOTION")
    toks = head.replace("{", " { ").replace("}", " } ").split()
    names, parent, offset, chan = [], [], [], []
    stack, pending, i = [], None, 0
    while i < len(toks):
        t = toks[i]
        if t in ("ROOT", "JOINT"):
            names.append(toks[i + 1])
            parent.append(stack[-1] if stack else -1)
            offset.append(np.zeros(3))
            chan.append([])
            pending = len(names) - 1
            i += 2
        elif t == "End":                      # "End Site"
            pending = None
            i += 2
        elif t == "{":
            stack.append(pending)
            i += 1
        elif t == "}":
            stack.pop()
            i += 1
        elif t == "OFFSET":
            if stack and stack[-1] is not None:
                offset[stack[-1]] = np.array(toks[i + 1:i + 4], dtype=float)
            i += 4
        elif t == "CHANNELS":
            k = int(toks[i + 1])
            chan[stack[-1]] = toks[i + 2:i + 2 + k]
            i += 2 + k
        else:
            i += 1
    m = re.search(r"Frames:\s*(\d+)\s*Frame Time:\s*([0-9.eE+-]+)", mot)
    declared, ft = int(m.group(1)), float(m.group(2))
    flat = np.array(mot[m.end():].split(), dtype=float)
    nch = sum(len(c) for c in chan)
    rows = len(flat) // nch
    return {"names": names, "parent": parent, "offset": offset, "chan": chan, "declared": declared, "ft": ft,
            "data": flat[:rows * nch].reshape(rows, nch), "partial": len(flat) % nch != 0}


def kinematics(b):
    names, parent, offset, chan, data = b["names"], b["parent"], b["offset"], b["chan"], b["data"]
    T, J, col = data.shape[0], len(names), 0
    L, G, P = [], [None] * J, [None] * J
    root_pos = np.zeros((T, 3))
    for j in range(J):
        ch = chan[j]
        vals = data[:, col:col + len(ch)]
        col += len(ch)
        rot = [(c[0], vals[:, k]) for k, c in enumerate(ch) if c.endswith("rotation")]
        if rot:
            L.append(Rot.from_euler("".join(a for a, _ in rot), np.stack([v for _, v in rot], axis=1), degrees=True))
        else:
            L.append(Rot.from_quat(np.tile([0.0, 0.0, 0.0, 1.0], (T, 1))))
        if parent[j] < 0:
            pc = {c[0]: vals[:, k] for k, c in enumerate(ch) if c.endswith("position")}
            root_pos = np.stack([pc.get(a, np.zeros(T)) for a in "XYZ"], axis=1)
    for j in range(J):
        p = parent[j]
        if p < 0:
            G[j], P[j] = L[j], root_pos
        else:
            G[j] = G[p] * L[j]
            P[j] = P[p] + G[p].apply(offset[j])
    return L, G, P


def group_of(n):
    if n == "Hips":
        return "bacino"
    if n in ("Spine", "Spine1", "Spine2", "Spine3"):
        return "tronco"
    if n in ("Neck", "Neck1", "Head", "HeadEnd"):
        return "testa"
    m = re.match(r"^(Right|Left)(.+)$", n)
    if not m:
        return "altro"
    b = m.group(2)
    if b in ("Shoulder", "Arm", "ForeArm", "Hand"):
        return {"Shoulder": "spalle", "Arm": "braccia", "ForeArm": "avambracci", "Hand": "polsi"}[b]
    if b.startswith("Hand"):
        return "dita"
    if b in ("UpLeg", "Leg", "Foot", "ForeFoot", "ToeBase", "ToeBaseEnd"):
        return "gambe"
    return "altro"


def body_metrics(b):
    L, G, P = kinematics(b)
    names, parent, J, fps = b["names"], b["parent"], len(b["names"]), 1.0 / b["ft"]
    jump = np.stack([np.degrees((L[j][:-1].inv() * L[j][1:]).magnitude()) * fps for j in range(J)], axis=1)
    ang = np.stack([np.degrees((L[j][:-STEP].inv() * L[j][STEP:]).magnitude()) * fps / STEP for j in range(J)], axis=1)
    col, still = 0, []
    for ch in b["chan"]:                                  # canali di rotazione costanti -> giunto fermo
        idx = [col + k for k, c in enumerate(ch) if c.endswith("rotation")]
        still.append(not idx or float(np.ptp(b["data"][:, idx], axis=0).max()) < STILL_DEG)
        col += len(ch)
    world = [group_of(n) in WORLD for n in names]
    X = np.stack([P[j] if world[j] else G[0].inv().apply(P[j] - P[0]) for j in range(J)], axis=1)
    pos = np.linalg.norm(X[STEP:] - X[:-STEP], axis=2) * fps / STEP
    off = dict(zip(names, b["offset"]))
    scale = sum(float(np.linalg.norm(off[k])) for k in ("RightArm", "RightForeArm", "RightHand"))
    per = {}
    for j, n in enumerate(names):
        fixed = not world[j] and parent[j] == 0           # figlio diretto del bacino nel suo sistema: posizione costante
        pj = pos[:, j]
        pm, pmed = (np.nan, np.nan) if fixed else (pj.mean(), np.median(pj))
        am, amed = (np.nan, np.nan) if still[j] else (ang[:, j].mean(), np.median(ang[:, j]))
        per[n] = {"ang_mean": am, "ang_median": amed, "pos_mean": pm,
                  "pos_norm_mean": pm / scale, "pos_norm_median": pmed / scale}
    groups = {}
    for g in GROUPS:
        js = [n for n in names if group_of(n) == g]
        if js:
            groups[g] = {c: float(np.nanmean([per[n][c] for n in js])) for c in BODY_COLS}
            groups[g]["n_joints"] = len(js)
    jmax = names[int(np.unravel_index(np.nanargmax(jump), jump.shape)[1])]
    return {"groups": groups, "scale": scale, "n_out": int((jump > OUTLIER_DEG_S).any(axis=1).sum()),
            "max_ang": float(np.nanmax(jump)), "max_ang_joint": jmax}


# ----------------------------------------------------------------------------- viso
def face_stats(path):
    d = json.loads(Path(path).read_text(encoding="utf-8"))
    names = d["names"]
    W = np.array([f["weights"] for f in d["frames"]], dtype=float)
    t = np.array([f["time"] for f in d["frames"]], dtype=float)
    dt = float(np.median(np.diff(t)))
    st = {}
    p5, p95 = np.percentile(W, 5, axis=0), np.percentile(W, 95, axis=0)
    mot = (np.abs(np.diff(W, axis=0)) / dt).mean(axis=0)
    for i, n in enumerate(names):
        st[n] = {"mean": W[:, i].mean(), "std": W[:, i].std(), "p5": p5[i], "p95": p95[i], "max": W[:, i].max(), "motion": mot[i]}
    dts = np.diff(t)
    return {"names": names, "stats": st, "wmin": float(W.min()), "wmax": float(W.max()), "n": len(t),
            "has_nan": bool(np.isnan(W).any() or np.isnan(t).any()), "dt_spread": float(dts.max() - dts.min()),
            "monotonic": bool((dts > 0).all()), "fps": 1.0 / dt}


# ----------------------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=str(Path(__file__).resolve().parent.parent / "data"), help="cartella dei dati: raw/ (BEAT scaricato) e processed/ (risultati)")
    ap.add_argument("--out", default=None)
    ap.add_argument("--sample", type=int, default=0, help="N sequenze equidistanti (default: tutte)")
    ap.add_argument("--only", default="", help="speaker:seq separati da virgola")
    a = ap.parse_args()
    out = Path(a.out or Path(a.root) / "processed")
    seqs = read_rows(out / "sequences.csv")
    body = {(r["speaker"], r["seq"], r["group"]): r for r in read_rows(out / "activity_by_group.csv")}
    fpath = out / "face_by_blendshape.csv"
    face = {}
    if fpath.exists():
        for r in read_rows(fpath):
            face[(r["speaker"], r["seq"], r["blendshape"])] = r
    if a.only:
        want = {tuple(x.split(":")) for x in a.only.split(",")}
        seqs = [r for r in seqs if (r["speaker"], r["seq"]) in want]
    elif a.sample and a.sample < len(seqs):
        seqs = [seqs[int(k)] for k in np.linspace(0, len(seqs) - 1, a.sample).round()]
    print("sequenze da verificare:", len(seqs))

    det, issues = [], []
    sigs, ref_joints, ref_face = collections.Counter(), None, None
    mx = collections.defaultdict(float)
    t0 = time.time()
    for k, r in enumerate(seqs):
        sp, sq, stem = int(r["speaker"]), int(r["seq"]), r["stem"]
        row = {"speaker": sp, "seq": sq, "stem": stem}
        m = re.match(r"^(\d+)_([A-Za-z]+)_(\d+)_(\d+)_(\d+)$", stem)
        if not m or int(m.group(1)) != sp or int(m.group(4)) != sq:
            issues.append("%s: speaker/seq nel nome file non coincidono con le colonne" % stem)
        # etichetta emozione dal csv grezzo
        pc = path_of(a.root, sp, stem, "csv")
        if pc.exists():
            code = int(pc.read_text(encoding="utf-8", errors="replace").strip().split(",")[4])
            row["label_ok"] = code == int(r["emotion_code"])
            if not row["label_ok"]:
                issues.append("%s: emozione nel csv grezzo %d != sequences.csv %s" % (stem, code, r["emotion_code"]))
        pb_ = path_of(a.root, sp, stem, "bvh")
        if pb_.exists():
            b = parse_bvh(pb_)
            if ref_joints is None:
                ref_joints = b["names"]
            if b["names"] != ref_joints:
                issues.append("%s: elenco giunti diverso dal primo file" % stem)
            sigs[tuple(tuple(c) for c in b["chan"])] += 1
            if b["partial"]:
                issues.append("%s: ultima riga del BVH incompleta" % stem)
            res = body_metrics(b)
            worst, wcol = 0.0, ""
            for g, vals in res["groups"].items():
                ref = body.get((r["speaker"], r["seq"], g))
                if ref is None:
                    issues.append("%s: riga gruppo %s mancante nel CSV" % (stem, g))
                    continue
                if int(ref["n_joints"]) != vals["n_joints"]:
                    issues.append("%s %s: n_joints %s != %d" % (stem, g, ref["n_joints"], vals["n_joints"]))
                for c in BODY_COLS:
                    dv = abs(float(ref[c]) - vals[c])
                    mx["corpo_" + c] = max(mx["corpo_" + c], dv)
                    if dv > worst:
                        worst, wcol = dv, "%s/%s" % (g, c)
            row.update({"body_max_diff": round(worst, 6), "body_worst": wcol,
                        "scale_diff": round(abs(float(r["scale_arm"]) - res["scale"]), 5),
                        "n_out_csv": r["n_frames_outlier"], "n_out_new": res["n_out"],
                        "max_ang_diff": round(abs(float(r["max_ang_speed"]) - res["max_ang"]), 3),
                        "max_joint_ok": r["max_ang_joint"] == res["max_ang_joint"]})
            mx["scale"] = max(mx["scale"], row["scale_diff"])
            mx["max_ang_speed"] = max(mx["max_ang_speed"], row["max_ang_diff"])
            if int(r["n_frames_outlier"]) != res["n_out"]:
                issues.append("%s: n_frames_outlier %s != %d" % (stem, r["n_frames_outlier"], res["n_out"]))
        else:
            issues.append("%s: BVH grezzo mancante (corpo non verificato)" % stem)
        pj = path_of(a.root, sp, stem, "json")
        if pj.exists() and face:
            fs = face_stats(pj)
            if ref_face is None:
                ref_face = fs["names"]
            if fs["names"] != ref_face:
                issues.append("%s: nomi/ordine blendshape diversi dal primo json" % stem)
            worst = 0.0
            for n, sts in fs["stats"].items():
                ref = face.get((r["speaker"], r["seq"], n))
                if ref is None:
                    issues.append("%s: blendshape %s mancante nel CSV" % (stem, n))
                    continue
                for c, v in sts.items():
                    dv = abs(float(ref[c]) - v)
                    mx["viso_" + c] = max(mx["viso_" + c], dv)
                    worst = max(worst, dv)
                if int(ref["emotion_code"]) != int(r["emotion_code"]):
                    issues.append("%s: emotion_code nel CSV viso diverso" % stem)
            row.update({"face_max_diff": round(worst, 7), "face_wmin": round(fs["wmin"], 4), "face_wmax": round(fs["wmax"], 4),
                        "face_frames_ok": str(fs["n"]) == str(r["json_frames"]), "face_dt_spread": round(fs["dt_spread"], 5)})
            if fs["has_nan"] or not fs["monotonic"]:
                issues.append("%s: json viso con NaN o tempi non crescenti" % stem)
        det.append(row)
        if (k + 1) % 10 == 0 or k + 1 == len(seqs):
            el = time.time() - t0
            print("  %d/%d  (%.0f s, restano circa %.0f s)" % (k + 1, len(seqs), el, el / (k + 1) * (len(seqs) - k - 1)))

    keys = sorted({c for d in det for c in d})
    with open(out / "verification_details.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=keys)
        w.writeheader()
        w.writerows(det)
    nb = [d for d in det if "body_max_diff" in d]
    nf = [d for d in det if "face_max_diff" in d]
    L = ["VERIFICA INDIPENDENTE - %d sequenze (corpo %d, viso %d)" % (len(det), len(nb), len(nf)), ""]
    L.append("CORPO (tolleranza %.1e, i CSV sono arrotondati a 4 decimali)" % TOL_BODY)
    L.append("  sequenze con differenza massima > tolleranza: %d su %d" % (sum(d["body_max_diff"] > TOL_BODY for d in nb), len(nb)))
    for c in BODY_COLS:
        L.append("  max |diff| %-16s %.2e" % (c, mx["corpo_" + c]))
    L.append("  max |diff| scala braccio     %.2e | max_ang_speed %.2e" % (mx["scale"], mx["max_ang_speed"]))
    L.append("  frame sospetti diversi: %d | giunto del picco diverso: %d" % (
        sum(str(d["n_out_csv"]) != str(d["n_out_new"]) for d in nb), sum(not d["max_joint_ok"] for d in nb)))
    for d in sorted(nb, key=lambda d: -d["body_max_diff"])[:5]:
        L.append("    peggiori: %s diff %.2e (%s)" % (d["stem"], d["body_max_diff"], d["body_worst"]))
    L.append("  firme dei canali BVH distinte: %d (1 = stesso ordine di canali in tutti i file)" % len(sigs))
    L.append("  etichette emozione (csv grezzo) diverse da sequences.csv: %d" % sum(d.get("label_ok") is False for d in det))
    L.append("")
    L.append("VISO (tolleranza %.1e)" % TOL_FACE)
    if nf:
        L.append("  sequenze con differenza > tolleranza: %d su %d" % (sum(d["face_max_diff"] > TOL_FACE for d in nf), len(nf)))
        for c in ("mean", "std", "p5", "p95", "max", "motion"):
            L.append("  max |diff| %-8s %.2e" % (c, mx["viso_" + c]))
        L.append("  pesi: minimo %.3f, massimo %.3f | numero di frame diverso da sequences.csv: %d | dispersione del passo temporale max %.4f s" % (
            min(d["face_wmin"] for d in nf), max(d["face_wmax"] for d in nf), sum(not d["face_frames_ok"] for d in nf),
            max(d["face_dt_spread"] for d in nf)))
    else:
        L.append("  non verificato (json o face_by_blendshape.csv mancanti)")
    L.append("")
    L.append("SEGNALAZIONI (%d)" % len(issues))
    L += ["  " + s for s in issues[:60]]
    if len(issues) > 60:
        L.append("  ... altre %d nel file dei dettagli non incluse" % (len(issues) - 60))
    text = "\n".join(L)
    (out / "verification_report.txt").write_text(text, encoding="utf-8")
    print("\n" + text)


if __name__ == "__main__":
    main()
