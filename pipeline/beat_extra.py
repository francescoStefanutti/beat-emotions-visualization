#!/usr/bin/env python3
"""
BEAT - script esteso (da usare DOPO beat_preprocess.py, nella stessa cartella: lo importa).

Tre sottocomandi:

  faceaudit Statistiche per singolo blendshape e sequenza -> processed/face_by_blendshape.csv (per controlli)
  face      Metriche sul viso per ogni sequenza di processed/sequences.csv che ha il file .json
            -> processed/face_by_group.csv  (una riga per sequenza e gruppo di blendshape)
  export    Unisce activity_by_group.csv, sequences.csv (e face_by_group.csv se c'e') in un JSON per D3
            -> processed/d3_summary.json
  timeline  Per poche sequenze scelte: serie temporali (velocita' per gruppo, viso nelle 35 unita' dell'export,
            audio), parole, gesti e posizioni dello scheletro nel mondo -> processed/timeline_<stem>.json
            (va lanciato DOPO export: legge le unita' del viso da d3_summary.json)

Esempi (PowerShell, cartella dello script):
  python beat_extra.py face
  python beat_extra.py export
  python beat_extra.py timeline --seqs 1:100,3:72
  (timeline: speaker:sequenza; con --download scarica i file mancanti, vedi README in fondo allo script)

Serve: numpy (gli altri moduli sono quelli di beat_preprocess.py).
"""
import argparse
import csv
import json
import math
import re
import struct
import sys
import warnings
from pathlib import Path

import numpy as np

import beat_preprocess as pb

FACE_PREFIXES = ["brow", "cheek", "eye", "jaw", "mouth", "nose"]   # verificati sui 51 nomi ARKit
BODY_METRICS = {   # definizioni in beat_preprocess.py (passo di 1/30 s; bacino e gambe nel mondo)
    "pos_norm_mean": ("corpo", "Velocita' di posizione normalizzata, media nel tempo (metrica usata dalla pagina web)", "lunghezze d'arto/s"),
    "pos_norm_median": ("corpo", "Velocita' di posizione normalizzata, mediana nel tempo", "lunghezze d'arto/s"),
    "ang_median": ("corpo", "Velocita' angolare locale, mediana nel tempo", "gradi/s"),
}
FACE_METRICS = {
    "w_mean": ("viso", "Peso medio dei blendshape del gruppo", "peso 0-1"),
    "motion": ("viso", "Variazione media dei pesi nel tempo", "peso/s"),
}


BS_METRICS = {   # ordine = (mean, std, motion) di face_by_blendshape.csv
    "bs_mean": ("viso", "Peso medio del blendshape", "peso 0-1"),
    "bs_std": ("viso", "Variabilita' nel tempo (deviazione standard)", "peso"),
    "bs_motion": ("viso", "Movimento (variazione media tra fotogrammi)", "peso/s"),
}
MIN_NEUTRAL = {"bs_mean": 0.02, "bs_std": 0.01, "bs_motion": 0.02}   # sotto questa media del neutro il rapporto non e' affidabile


# ----------------------------------------------------------------------------- utilita'
def num(x):
    try:
        v = float(x)
    except (TypeError, ValueError):
        return None
    return None if math.isnan(v) else v


def jl(arr, nd=4):
    """Array numpy -> lista JSON-valida (NaN -> None)."""
    return [None if (v != v) else round(float(v), nd) for v in np.asarray(arr, dtype=float).tolist()]


def dump(path, obj, pretty=False):
    text = json.dumps(obj, ensure_ascii=False, allow_nan=False,
                      indent=1 if pretty else None, separators=None if pretty else (",", ":"))
    Path(path).write_text(text, encoding="utf-8")
    return len(text.encode("utf-8"))


def read_rows(path):
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


# ----------------------------------------------------------------------------- viso
def face_group(name):
    low = name.lower()
    for p in FACE_PREFIXES:
        if low.startswith(p):
            return p
    return "altro"


def read_face(path):
    d = json.loads(Path(path).read_text(encoding="utf-8"))
    names = d["names"]
    W = np.array([f["weights"] for f in d["frames"]], dtype=float)
    t = np.array([f["time"] for f in d["frames"]], dtype=float)
    if W.ndim != 2 or W.shape[1] != len(names):
        raise ValueError("json viso: %s pesi per frame ma %d nomi" % (W.shape[1:] if W.ndim == 2 else "?", len(names)))
    return names, W, t


def face_metrics(names, W, t):
    """Per gruppo: peso medio (livello) e variazione media |dw|/dt (movimento)."""
    dt = float(np.median(np.diff(t)))
    level = W.mean(axis=0)
    motion = (np.abs(np.diff(W, axis=0)) / dt).mean(axis=0)
    groups = {}
    for i, n in enumerate(names):
        groups.setdefault(face_group(n), []).append(i)
    rows = []
    for g in FACE_PREFIXES + ["altro"]:
        if g in groups:
            ix = groups[g]
            rows.append({"face_group": g, "n_blendshapes": len(ix),
                         "w_mean": float(level[ix].mean()), "motion": float(motion[ix].mean())})
    return rows


def cmd_face(a):
    out = Path(a.out)
    seqs = read_rows(out / "sequences.csv")
    rows, missing, notes = [], 0, []
    for r in seqs:
        sp, seq = int(r["speaker"]), int(r["seq"])
        p = pb.seq_path(a.root, sp, r["stem"], "json")
        if not p.exists():
            missing += 1
            continue
        try:
            names, W, t = read_face(p)
            for fr in face_metrics(names, W, t):
                rows.append({"speaker": sp, "seq": seq, "emotion_code": int(r["emotion_code"]), **fr})
            if any(face_group(n) == "altro" for n in names):
                notes.append("speaker %d seq %d: blendshape fuori dai 6 prefissi" % (sp, seq))
        except Exception as exc:
            notes.append("ERRORE speaker %d seq %d: %s: %s" % (sp, seq, type(exc).__name__, exc))
    if rows:
        with open(out / "face_by_group.csv", "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
            w.writeheader()
            for r in rows:
                w.writerow({k: (round(v, 6) if isinstance(v, float) else v) for k, v in r.items()})
    n_ok = len({(r["speaker"], r["seq"]) for r in rows})
    print("viso: %d sequenze elaborate, %d senza json (saltate), %d righe in face_by_group.csv" % (n_ok, missing, len(rows)))
    for n in notes:
        print("NOTA:", n)
    if missing and not n_ok:
        print("Nessun json trovato: la corsa va lanciata con --extras.")


def cmd_faceaudit(a):
    """Statistiche per singolo blendshape e sequenza (per controllare se le medie di gruppo hanno senso)."""
    out = Path(a.out)
    rows, missing = [], 0
    for r in read_rows(out / "sequences.csv"):
        p = pb.seq_path(a.root, int(r["speaker"]), r["stem"], "json")
        if not p.exists():
            missing += 1
            continue
        names, W, t = read_face(p)
        dt = float(np.median(np.diff(t)))
        mot = (np.abs(np.diff(W, axis=0)) / dt).mean(axis=0)
        p5, p95 = np.percentile(W, 5, axis=0), np.percentile(W, 95, axis=0)
        for i, n in enumerate(names):
            rows.append({"speaker": int(r["speaker"]), "seq": int(r["seq"]), "emotion_code": int(r["emotion_code"]),
                         "blendshape": n, "group": face_group(n), "mean": W[:, i].mean(), "std": W[:, i].std(),
                         "p5": p5[i], "p95": p95[i], "max": W[:, i].max(), "motion": mot[i]})
    if rows:
        with open(out / "face_by_blendshape.csv", "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
            w.writeheader()
            for r in rows:
                w.writerow({k: (round(v, 5) if isinstance(v, float) else v) for k, v in r.items()})
    print("faceaudit: %d sequenze, %d senza json, %d righe in face_by_blendshape.csv" % (
        len({(r["speaker"], r["seq"]) for r in rows}), missing, len(rows)))


# ----------------------------------------------------------------------------- export JSON per D3
def build_face_units(bs_rows, thr):
    """Unita' del viso: coppie Left/Right unite se la correlazione delle medie tra sequenze e' >= thr, altrimenti separate."""
    vals, zone, order = {}, {}, []
    for r in bs_rows:
        k = (int(r["speaker"]), int(r["seq"]), int(r["emotion_code"]))
        vals.setdefault(k, {})[r["blendshape"]] = (float(r["mean"]), float(r["std"]), float(r["motion"]))
        if r["blendshape"] not in zone:
            zone[r["blendshape"]] = r["group"]
            order.append(r["blendshape"])
    keys = sorted(vals)
    corr, merged = {}, set()
    for n in order:
        if n.endswith("Left") and n[:-4] + "Right" in zone:
            base = n[:-4]
            xl = np.array([vals[k][n][0] for k in keys])
            xr = np.array([vals[k][base + "Right"][0] for k in keys])
            corr[base] = float(np.corrcoef(xl, xr)[0, 1])
            if corr[base] >= thr:
                merged.add(base)
    units, member = [], {}
    for n in order:
        if n.endswith("Left") and n[:-4] in merged:
            u = {"id": n[:-4], "zone": zone[n], "merged": True, "members": [n, n[:-4] + "Right"]}
        elif n.endswith("Right") and n[:-5] in merged:
            continue
        else:
            u = {"id": n, "zone": zone[n], "merged": False, "members": [n]}
        units.append(u)
    recs = []
    for k in keys:
        for u in units:
            tup = np.mean([vals[k][m] for m in u["members"]], axis=0)
            recs.append((k[0], k[1], k[2], u["id"], tuple(float(x) for x in tup)))
    return units, recs, corr


def cmd_export(a):
    out = Path(a.out)
    seq_rows = read_rows(out / "sequences.csv")
    grp_rows = read_rows(out / "activity_by_group.csv")
    bs_path, face_path = out / "face_by_blendshape.csv", out / "face_by_group.csv"
    bs_rows = read_rows(bs_path) if bs_path.exists() else []
    face_rows = read_rows(face_path) if (face_path.exists() and not bs_rows) else []   # ripiego: gruppi, solo se manca il file per blendshape
    units, unit_recs, lr_corr = build_face_units(bs_rows, a.merge_lr_corr) if bs_rows else ([], [], {})

    # --- sequenze con viso quasi fermo (motion < 0.001 in tutti i gruppi tranne naso): fuori dalle celle del viso
    face_static = set()
    if not a.keep_face_static:
        mot = {}
        if bs_rows:
            zs = {}
            for r in bs_rows:
                if r["group"] != "nose":
                    zs.setdefault((int(r["speaker"]), int(r["seq"]), r["group"]), []).append(float(r["motion"]))
            for (sp, seq, g), v in zs.items():
                mot.setdefault((sp, seq), []).append(float(np.mean(v)))
        else:
            for r in face_rows:
                if r["face_group"] != "nose":
                    mot.setdefault((int(r["speaker"]), int(r["seq"])), []).append(num(r["motion"]) or 0.0)
        face_static = {k for k, v in mot.items() if v and max(v) < 0.001}
    # --- speaker
    names = {}
    for r in seq_rows:
        m = pb.STEM_RE.match(r["stem"])
        names[int(r["speaker"])] = m.group(2) if m else ""
    doubtful = {int(x) for x in a.doubtful.split(",") if x.strip()}
    # sequenze con etichetta dubbia: restano nel JSON (flag, excluded) ma fuori da n, media, rapporto, intervalli
    label_doubt = {tuple(int(y) for y in x.split(":")) for x in a.label_doubtful.split(",") if x.strip()}
    speakers = []
    for sp in sorted(names):
        rr = [r for r in seq_rows if int(r["speaker"]) == sp]
        speakers.append({"id": sp, "name": names[sp], "n_sequences": len(rr),
                         "outlier_frames_mean": round(float(np.mean([float(r["n_frames_outlier"]) for r in rr])), 2),
                         "doubtful": sp in doubtful})

    # --- sequenze (con segnalazioni di qualita')
    if bs_rows:
        face_keys = {(int(r["speaker"]), int(r["seq"])) for r in bs_rows}
    else:
        face_keys = {(int(r["speaker"]), int(r["seq"])) for r in face_rows}
    sequences = []
    for r in seq_rows:
        declared, read = int(r["bvh_frames_declared"]), int(r["bvh_frames_read"])
        sequences.append({
            "speaker": int(r["speaker"]), "seq": int(r["seq"]), "emotion_code": int(r["emotion_code"]),
            "dur_s": num(r["csv_dur_s"]), "frames_lost": declared - read,
            "truncated": declared > read, "n_frames_outlier": int(float(r["n_frames_outlier"])),
            "max_ang_speed": num(r["max_ang_speed"]), "max_ang_joint": r["max_ang_joint"],
            "n_semantic_gestures": num(r["n_semantic_gestures"]), "n_beat": num(r["n_beat"]),
            "has_face": (int(r["speaker"]), int(r["seq"])) in face_keys,
            "label_doubtful": (int(r["speaker"]), int(r["seq"])) in label_doubt,
            "face_static": (int(r["speaker"]), int(r["seq"])) in face_static, "flags": r["flags"]})

    # --- record (metrica, speaker, seq, emozione, gruppo/unita', valore)
    recs = []
    for r in grp_rows:
        for m in BODY_METRICS:
            recs.append((m, int(r["speaker"]), int(r["seq"]), int(r["emotion_code"]), r["group"], num(r[m])))
    face_metric_defs = BS_METRICS if bs_rows else (FACE_METRICS if face_rows else {})
    for r in face_rows:
        for m in FACE_METRICS:
            recs.append((m, int(r["speaker"]), int(r["seq"]), int(r["emotion_code"]), r["face_group"], num(r[m])))
    for sp, seq, code, uid, tup in unit_recs:
        for m, v in zip(BS_METRICS, tup):
            recs.append((m, sp, seq, code, uid, v))

    by, excl = {}, {}
    for m, sp, seq, code, g, v in recs:
        if v is not None:
            tgt = excl if ((sp, seq) in label_doubt or (m in face_metric_defs and (sp, seq) in face_static)) else by
            tgt.setdefault((m, sp, g, code), []).append((seq, v))
    # confronto con le altre emozioni dello stesso speaker (tutte registrate dopo il blocco neutro):
    # media delle medie delle altre emozioni, ogni emozione con lo stesso peso
    cmean = {k: float(np.mean([v for _, v in lst])) for k, lst in by.items()}
    cells, n_low = [], 0
    for (m, sp, g, code), lst in sorted(by.items()):
        lst.sort()
        vals = [v for _, v in lst]
        neu = [v for _, v in by.get((m, sp, g, 0), [])]
        mean = float(np.mean(vals))
        mn = MIN_NEUTRAL.get(m, 0.0)
        c = {"metric": m, "speaker": sp, "emotion_code": code, "group": g, "n": len(vals),
             "mean": round(mean, 6), "min": round(min(vals), 6), "max": round(max(vals), 6),
             "values": [{"seq": s, "v": round(v, 6)} for s, v in lst]}
        ex = sorted(excl.get((m, sp, g, code), []))
        if ex:
            c["excluded"] = [{"seq": s, "v": round(v, 6)} for s, v in ex]
        if neu and np.mean(neu) > mn:
            nm = float(np.mean(neu))
            ratio = mean / nm
            c.update({"neutral_n": len(neu), "neutral_mean": round(nm, 6),
                      "neutral_min": round(min(neu), 6), "neutral_max": round(max(neu), 6),
                      "ratio": round(ratio, 4), "log2_ratio": round(math.log2(ratio), 4) if ratio > 0 else None,
                      "n_above": 0 if code == 0 else sum(v > max(neu) for v in vals),
                      "n_below": 0 if code == 0 else sum(v < min(neu) for v in vals), "low_base": False})
        else:
            low = bool(neu)
            n_low += low and code != 0
            c.update({"neutral_n": len(neu), "neutral_mean": None, "neutral_min": None, "neutral_max": None,
                      "ratio": None, "log2_ratio": None, "n_above": None, "n_below": None, "low_base": low})
        if code != 0:
            oth = [cmean[(m, sp, g, k)] for k in sorted(pb.EMOTIONS) if k not in (0, code) and (m, sp, g, k) in cmean]
            om = float(np.mean(oth)) if oth else None
            ok = om is not None and om > mn
            ro = mean / om if ok else None
            c.update({"other_n": len(oth), "other_mean": round(om, 6) if om is not None else None,
                      "ratio_other": round(ro, 4) if ok else None,
                      "log2_ratio_other": round(math.log2(ro), 4) if ok and ro > 0 else None})
        cells.append(c)

    codes = sorted({c["emotion_code"] for c in cells})
    metrics = [{"id": k, "domain": d, "label": lab, "unit": u}
               for k, (d, lab, u) in list(BODY_METRICS.items()) + list(face_metric_defs.items())]
    face_src = ["face_by_blendshape.csv"] if bs_rows else (["face_by_group.csv"] if face_rows else [])
    obj = {
        "meta": {
            "sources": ["activity_by_group.csv", "sequences.csv"] + face_src,
            "n_sequences": len(sequences), "n_cells": len(cells),
            "emotions": [{"code": c, "name": pb.EMOTIONS.get(c, str(c))} for c in codes],
            "body_groups": pb.GROUPS,
            "body_world_groups": list(pb.WORLD_GROUPS),   # posizione nel mondo (spostamento); gli altri nel sistema del bacino (gesto)
            "face_groups": [u["id"] for u in units] if bs_rows else (FACE_PREFIXES if face_rows else []),
            "face_units": units, "lr_correlation": {k: round(v, 3) for k, v in lr_corr.items()},
            "min_neutral": MIN_NEUTRAL if bs_rows else {},
            "metrics": metrics,
            "notes": [
                "value = valore di una sequenza (corpo: mediana nel tempo, poi media sui giunti del gruppo; viso: statistica del blendshape nel tempo)",
                "mean = media dei valori delle sequenze di quella cella; ratio = mean / neutral_mean dello stesso speaker e unita'",
                "neutral_min/max = intervallo dei valori delle sequenze neutre campionate (rumore di riferimento)",
                "n_above/n_below = sequenze emotive sopra il massimo / sotto il minimo del neutro",
                "viso: unita' = blendshape; le coppie Left/Right con correlazione >= soglia sono unite (media dei due valori; per bs_std e' la media delle due deviazioni standard)",
                "low_base = media del neutro <= min_neutral (soglia scelta da noi, arbitraria): rapporto non calcolato",
                "il neutro e' un blocco di registrazione separato: una differenza dal neutro puo' includere effetti di sessione, non solo l'emozione",
                "other_mean = media delle medie delle altre emozioni (neutro escluso, ogni emozione con lo stesso peso) dello stesso speaker e unita'; ratio_other = mean / other_mean (null se other_mean <= min_neutral): misura cio' che e' specifico di un'emozione rispetto alle altre",
                "corpo: velocita' su un passo di 1/30 s; bacino e gambe nel sistema del mondo, gli altri gruppi nel sistema del bacino",
                "speaker 'doubtful' = qualita' dubbia per scelta del gruppo (parametro --doubtful), non per un test statistico",
                "excluded = valori di sequenze con etichetta dubbia (label_doubtful) o, per il viso, con viso quasi fermo (face_static): mostrati ma non contati in n, mean, ratio, intervalli",
                "frames_lost = frame dichiarati nel BVH meno righe lette (negativo = piu' righe del dichiarato)"]},
        "speakers": speakers, "sequences": sequences, "cells": cells}
    n = dump(out / "d3_summary.json", obj)
    print("d3_summary.json: %d celle, %d sequenze, %d speaker, %.0f KB%s" % (
        len(cells), len(sequences), len(speakers), n / 1024, "" if face_src else " (senza viso)"))
    if bs_rows:
        un = [k for k, v in lr_corr.items() if v < a.merge_lr_corr]
        print("viso: %d unita' (%d coppie Left/Right unite, %d separate: %s); celle emotive con base troppo bassa: %d" % (
            len(units), len(lr_corr) - len(un), len(un), ", ".join(un), n_low))
    if face_static:
        print("viso quasi fermo, escluse dal viso:", sorted(face_static))


# ----------------------------------------------------------------------------- file della sequenza
def read_wav(path):
    """Campioni float in [-1, 1] e sample rate. Supporta PCM 16 bit e float 32 bit (header letto a mano)."""
    b = Path(path).read_bytes()
    if b[:4] != b"RIFF" or b[8:12] != b"WAVE":
        raise ValueError("non e' un wav")
    pos, fmt = 12, None
    while pos + 8 <= len(b):
        cid, size = b[pos:pos + 4], struct.unpack("<I", b[pos + 4:pos + 8])[0]
        if cid == b"fmt ":
            tag, ch, sr, _, _, bits = struct.unpack("<HHIIHH", b[pos + 8:pos + 24])
            fmt = (tag, ch, sr, bits)
        elif cid == b"data" and fmt:
            tag, ch, sr, bits = fmt
            raw = b[pos + 8:pos + 8 + min(size, len(b) - pos - 8)]
            if tag == 1 and bits == 16:
                x = np.frombuffer(raw[:len(raw) // 2 * 2], dtype="<i2").astype(float) / 32768.0
            elif tag == 3 and bits == 32:
                x = np.frombuffer(raw[:len(raw) // 4 * 4], dtype="<f4").astype(float)
            else:
                raise ValueError("wav non supportato: tag %d, %d bit" % (tag, bits))
            if ch > 1:
                x = x[:len(x) // ch * ch].reshape(-1, ch).mean(axis=1)
            return x, sr
        pos += 8 + size + (size & 1)
    raise ValueError("wav senza fmt/data")


def textgrid_words(path):
    """Parole non vuote del livello 'words': [{t0, t1, w}]."""
    text = Path(path).read_text(encoding="utf-8", errors="replace")
    i = text.find('name = "words"')
    j = text.find('name = "phones"')
    seg = text[i:j] if i >= 0 and j > i else text[max(i, 0):]
    out = []
    for m in re.finditer(r'xmin\s*=\s*([0-9.eE+-]+)\s*xmax\s*=\s*([0-9.eE+-]+)\s*text\s*=\s*"(.*?)"', seg, re.S):
        w = m.group(3).strip()
        if w:
            out.append({"t0": round(float(m.group(1)), 3), "t1": round(float(m.group(2)), 3), "w": w})
    return out


def gesture_kind(tp):
    m = re.match(r"^(\d\d)_", tp)
    if not m:
        return "altro"
    c = int(m.group(1))
    if c == 1:
        return "beat"
    if 2 <= c <= 4:
        return "deittico"
    if 5 <= c <= 7:
        return "iconico"
    if 8 <= c <= 10:
        return "metaforico"
    return "altro"


def read_gestures(path, dur):
    out = []
    for line in Path(path).read_text(encoding="utf-8", errors="replace").splitlines():
        f = line.split("\t")
        if len(f) < 3:
            continue
        t0, t1 = num(f[1]), num(f[2])
        if t0 is None or t1 is None:
            continue
        g = {"type": f[0], "kind": gesture_kind(f[0]), "t0": round(t0, 3), "t1": round(min(t1, dur), 3),
             "score": num(f[4]) if len(f) > 4 else None}
        if t1 > dur + 1e-6:
            g["clipped"] = True
        if len(f) > 5 and f[5].strip():
            g["keyword"] = f[5].strip()
        out.append(g)
    return out


# ----------------------------------------------------------------------------- timeline e scheletro
def bin_mean(values, times, dt, n):
    values = np.asarray(values, dtype=float)
    ok = ~np.isnan(values)
    idx = np.minimum((np.asarray(times)[ok] / dt).astype(int), n - 1)
    s = np.bincount(idx, weights=values[ok], minlength=n)
    c = np.bincount(idx, minlength=n)
    with np.errstate(invalid="ignore", divide="ignore"):
        return np.where(c > 0, s / c, np.nan)


def body_motion(joints, data, ft):
    """Stessa definizione di pb.metrics (passo pb.VEL_STEP, bacino e gambe nel mondo): velocita' di posizione per
    fotogramma, tempo al centro di ogni passo, posizioni nel mondo."""
    fps, step = 1.0 / ft, pb.VEL_STEP
    Rl = pb.local_rotations(joints, data)
    P, G = pb.forward_kinematics(joints, data, Rl)
    X, _, fixed = pb.speed_positions(joints, P, G)
    pos = np.linalg.norm(X[step:] - X[:-step], axis=2) * fps / step
    pos[:, fixed] = np.nan
    t_pos = (np.arange(pos.shape[0]) + step / 2.0) / fps
    return pos, t_pos, P, fps


def canonical_world(P, names):
    """Posizioni nel mondo ruotate attorno all'asse verticale (Y) in modo che la linea tra le anche punti verso +X
    (lo speaker guarda verso +Z), centrate sulla posizione media del bacino, con Y = 0 circa al pavimento."""
    lat = (P[:, names.index("LeftUpLeg")] - P[:, names.index("RightUpLeg")]).mean(axis=0)
    a = math.atan2(lat[2], lat[0])
    c, s = math.cos(a), math.sin(a)
    Q = np.stack([c * P[..., 0] + s * P[..., 2], P[..., 1], -s * P[..., 0] + c * P[..., 2]], axis=-1)
    Q[..., 0] -= Q[:, 0, 0].mean()
    Q[..., 2] -= Q[:, 0, 2].mean()
    Q[..., 1] -= float(np.median(Q[..., 1].min(axis=1)))
    return Q, math.degrees(a)


def face_units_from_export(out):
    """Unita' del viso (sinistro e destro uniti se quasi identici) lette da d3_summary.json: serve 'export' prima."""
    p = Path(out) / "d3_summary.json"
    units = json.loads(p.read_text(encoding="utf-8"))["meta"].get("face_units") if p.exists() else None
    if not units:
        raise SystemExit("timeline: servono le unita' del viso di d3_summary.json, lancia prima il comando export")
    return units


def find_stem(root, sp, seq):
    d = Path(root) / "raw" / pb.BASE / str(sp)
    hits = sorted(d.glob("%d_*_0_%d_*.bvh" % (sp, seq))) if d.exists() else []
    if len(hits) == 1:
        return hits[0].stem
    if len(hits) > 1:
        raise RuntimeError("speaker %d seq %d: piu' BVH corrispondenti: %s" % (sp, seq, [h.name for h in hits]))
    return None


def build_timeline(root, sp, stem, dt, skel_fps, units):
    P_ = {e: pb.seq_path(root, sp, stem, e) for e in ("bvh", "csv", "txt", "TextGrid", "wav", "json")}
    label, csv_dur, code = pb.read_csv_label(P_["csv"])
    joints, data, frames, ft = pb.parse_bvh(P_["bvh"])
    names = [j["name"] for j in joints]
    offs = {j["name"]: j["offset"] for j in joints}
    scale = sum(float(np.linalg.norm(offs[k])) for k in ("RightArm", "RightForeArm", "RightHand"))
    pos, t_pos, P, fps = body_motion(joints, data, ft)
    n_bins = int(math.ceil(csv_dur / dt))

    series, summary = {}, {}
    for g in pb.GROUPS:
        ix = [j for j, nm in enumerate(names) if pb.joint_group(nm) == g]
        if not ix:
            continue
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", RuntimeWarning)
            per_t = np.nanmean(pos[:, ix], axis=1) / scale
            med = [np.median(pos[~np.isnan(pos[:, j]), j]) / scale for j in ix if (~np.isnan(pos[:, j])).any()]
        series[g] = jl(bin_mean(per_t, t_pos, dt, n_bins), 4)
        summary[g] = round(float(np.mean(med)), 4) if med else None   # stessa definizione di pos_norm_median

    tl = {"meta": {"speaker": sp, "stem": stem, "emotion": label, "emotion_code": code,
                   "dur_s": csv_dur, "dt": dt, "n_bins": n_bins, "scale_arm": round(scale, 3),
                   "bvh_frames_declared": frames, "bvh_frames_read": int(data.shape[0]),
                   "bvh_dur_s": round(data.shape[0] * ft, 3), "truncated": bool(frames > data.shape[0]),
                   "body_unit": "lunghezze d'arto superiore / s (velocita' di posizione su un passo di 1/30 s; "
                                "bacino e gambe nel mondo, gli altri gruppi nel sistema del bacino)"},
          "body": {"series": series, "summary_pos_norm_median": summary}}

    # viso: le stesse 35 unita' di d3_summary.json
    tl["face"] = None
    if P_["json"].exists():
        fn, W, ft_ = read_face(P_["json"])
        tl["face"] = {"unit": "peso del blendshape (0-1), media nell'intervallo; per le unita' sx+dx media dei due",
                      "units": [{"id": u["id"], "zone": u["zone"], "merged": u["merged"]} for u in units],
                      "series": {u["id"]: jl(bin_mean(W[:, [fn.index(m) for m in u["members"]]].mean(axis=1), ft_, dt, n_bins), 4)
                                 for u in units}}
    # audio
    tl["audio"] = None
    if P_["wav"].exists():
        x, sr = read_wav(P_["wav"])
        rms = np.sqrt(bin_mean(x ** 2, np.arange(len(x)) / sr, dt, n_bins))
        tl["audio"] = {"unit": "RMS, 1 = fondo scala", "rms": jl(rms, 4)}
    # testo e gesti
    tl["words"] = textgrid_words(P_["TextGrid"]) if P_["TextGrid"].exists() else None
    tl["gestures"] = read_gestures(P_["txt"], csv_dur) if P_["txt"].exists() else None
    # scheletro: nel mondo (piedi a terra, il corpo oscilla e si sposta), orientamento comune a tutti gli speaker
    Q, heading = canonical_world(P, names)
    step = fps / skel_fps
    idx = np.unique(np.round(np.arange(0, Q.shape[0], step)).astype(int))
    idx = idx[idx < Q.shape[0]]
    tl["skeleton"] = {
        "fps": skel_fps, "n_frames": int(len(idx)), "frame_times_note": "frame i = tempo i / fps",
        "frame": "mondo: ruotato attorno a Y in modo che lo speaker guardi verso +Z (la sua sinistra e' +X), "
                 "centrato sulla posizione media del bacino, Y = 0 circa al pavimento; unita' BVH (probabilmente cm, non verificato)",
        "heading_deg": round(heading, 1),
        "joints": [{"name": nm, "parent": j["parent"], "group": pb.joint_group(nm)} for nm, j in zip(names, joints)],
        "xyz": np.round(Q[idx].reshape(len(idx), -1), 1).tolist()}
    return tl


def cmd_timeline(a):
    out = Path(a.out)
    units = face_units_from_export(out)
    listing = None
    for tok in a.seqs.split(","):
        sp, seq = (int(x) for x in tok.split(":"))
        stem = find_stem(a.root, sp, seq)
        if stem is None and a.download:
            lp = out / "listing.json"
            listing = json.loads(lp.read_text()) if listing is None else listing
            st = [s for n, s in listing[str(sp)]["stems"] if n == seq]
            if st:
                errs = pb.fetch(a.root, sp, st, ["bvh", "csv", "txt", "TextGrid", "wav", "json"], a.workers)
                for e in errs:
                    print("download:", e)
                stem = find_stem(a.root, sp, seq)
        if stem is None:
            print("speaker %d seq %d: BVH non trovato in %s (usa --download oppure scarica i file)" % (sp, seq, a.root))
            continue
        if not pb.seq_path(a.root, sp, stem, "csv").exists():
            print("%s: csv mancante, salto" % stem)
            continue
        tl = build_timeline(a.root, sp, stem, a.dt, a.skel_fps, units)
        n = dump(out / ("timeline_%s.json" % stem), tl)
        m = tl["meta"]
        print("timeline_%s.json: %s, %.1fs, %d frame scheletro, viso=%s audio=%s parole=%s gesti=%s, %.0f KB%s" % (
            stem, m["emotion"], m["dur_s"], tl["skeleton"]["n_frames"],
            tl["face"] is not None, tl["audio"] is not None,
            len(tl["words"]) if tl["words"] is not None else "-", len(tl["gestures"]) if tl["gestures"] is not None else "-",
            n / 1024, "  [BVH TRONCATO]" if m["truncated"] else ""))


# ----------------------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser(description="BEAT: viso, export JSON per D3, timeline")
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name in ("face", "faceaudit", "export", "timeline"):
        p = sub.add_parser(name)
        p.add_argument("--root", default=str(Path(__file__).resolve().parent.parent / "data"), help="cartella dei dati: raw/ (BEAT scaricato) e processed/ (risultati)")
        p.add_argument("--out", default=None, help="cartella dei risultati (default: <root>/processed)")
        if name == "export":
            p.add_argument("--doubtful", default="8", help="speaker segnati come qualita' dubbia (default: 8)")
            p.add_argument("--merge-lr-corr", type=float, default=0.9, help="unisci Left/Right se la correlazione delle medie e' >= soglia")
            p.add_argument("--keep-face-static", action="store_true", help="non escludere le sequenze con viso quasi fermo")
            p.add_argument("--label-doubtful", default="9:1",
                           help="speaker:seq con etichetta emozione dubbia, esclusi dalle celle (default: 9:1)")
        if name == "timeline":
            p.add_argument("--seqs", required=True, help="speaker:sequenza separati da virgola, es. 1:100,3:72")
            p.add_argument("--dt", type=float, default=0.1, help="passo delle serie temporali in secondi")
            p.add_argument("--skel-fps", type=float, default=30.0)
            p.add_argument("--download", action="store_true")
            p.add_argument("--workers", type=int, default=8)
    a = ap.parse_args()
    a.out = a.out or str(Path(a.root) / "processed")
    Path(a.out).mkdir(parents=True, exist_ok=True)
    {"face": cmd_face, "faceaudit": cmd_faceaudit, "export": cmd_export, "timeline": cmd_timeline}[a.cmd](a)


if __name__ == "__main__":
    main()