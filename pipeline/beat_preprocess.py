#!/usr/bin/env python3
"""
BEAT - preprocessing su piu' speaker (parlato inglese, speaker da 4 ore).

Differenze rispetto a preprocess_beat.py:
  - i nomi dei file e le sequenze di ogni speaker vengono scoperti dall'elenco dei file su Hugging Face
    (non sono piu' scritti a mano: ora esistono solo speaker 1=wayne e 2=scott nel vecchio script)
  - l'emozione di ogni sequenza si legge dal suo csv (non si presume che il numero di sequenza la determini)
  - per ogni emozione si scelgono al massimo --per-emotion sequenze equidistanti nel blocco
    (per il neutro, che ha circa 64 sequenze, significa campionare tutto il blocco, non solo le prime)
  - per default scarica solo bvh, csv, txt, TextGrid (--extras aggiunge wav e json del viso)
  - --delete-bvh cancella ogni BVH dopo averlo elaborato (risparmia spazio, ma poi va riscaricato)
  - scrive in <root>/processed (non sovrascrive i risultati del vecchio script)

Cosa calcola per ogni sequenza (versione 3, 22 ottobre 2026):
  - velocita' angolare locale (rotazione del giunto rispetto al padre) e velocita' di posizione, entrambe
    misurate su un passo di VEL_STEP fotogrammi (4 a 120 fps = 1/30 s): tra fotogrammi consecutivi il tremolio
    della cattura pesava fino al 38% della mediana nelle parti che si muovono poco
  - sistema di riferimento della posizione: parte superiore del corpo nel sistema del bacino (gesto, senza
    spostamenti del corpo intero); bacino (giunto Hips) e gambe nel sistema del mondo (spostamento, peso,
    passi). Nel sistema del bacino le "gambe" misuravano il bacino che si muove sopra i piedi fermi
  - valori non definiti (NaN): posizione dei figli diretti del bacino misurati nel suo sistema (Spine:
    costante per costruzione) e velocita' angolare dei giunti con rotazione costante in tutta la sequenza
  - normalizzazione sulla lunghezza dell'arto superiore destro; controllo delle durate; frame sospetti
    (velocita' angolare tra fotogrammi consecutivi sopra 2000 gradi/s, solo segnalati)

Uso (da terminale, nella cartella dello script):
  python beat_preprocess.py
Opzioni: --speakers 1,2,3,4,6,7,8,9,11,21   --emotions 0,1,2,3   --per-emotion 8
         --extras   --delete-bvh   --skip-download   --workers 8   --jobs 4
Servono: numpy, huggingface_hub. matplotlib e' facoltativo (immagine di controllo).
"""
import argparse
import csv
import json
import re
import struct
import sys
import traceback
import warnings
from pathlib import Path

import numpy as np

REPO = "H-Liu1997/BEAT"
BASE = "beat_english_v0.2.1/beat_english_v0.2.1"
DEFAULT_SPEAKERS = "1,2,3,4,6,7,8,9,11,21"   # speaker da 4 ore secondo il README
STEM_RE = re.compile(r"^(\d+)_([A-Za-z]+)_(\d+)_(\d+)_(\d+)$")
EMOTIONS = {0: "neutral", 1: "happiness", 2: "anger", 3: "sadness",
            4: "contempt", 5: "surprise", 6: "fear", 7: "disgust"}
GROUPS = ["testa", "tronco", "spalle", "braccia", "avambracci", "polsi", "dita", "bacino", "gambe"]
WORLD_GROUPS = ("bacino", "gambe")   # posizione nel sistema del mondo; gli altri gruppi nel sistema del bacino
VEL_STEP = 4             # fotogrammi tra le due pose usate per una velocita' (4 a 120 fps = 1/30 s)
DUR_TOL = 1.0            # secondi di tolleranza tra le durate delle diverse modalita'
OUTLIER_DEG_S = 2000.0   # soglia (solo per segnalare) di velocita' angolare sospetta
STILL_DEG = 1e-3         # canali di rotazione che variano meno di cosi' in tutta la sequenza = giunto fermo (solo arrotondamento)


# ----------------------------------------------------------------------------- utilita'
def parse_seqs(spec):
    out = []
    for part in spec.split(","):
        part = part.strip()
        if "-" in part:
            a, b = part.split("-")
            out.extend(range(int(a), int(b) + 1))
        elif part:
            out.append(int(part))
    return out


def joint_group(name):
    if name == "Hips":
        return "bacino"
    if name in ("Spine", "Spine1", "Spine2", "Spine3"):
        return "tronco"
    if name in ("Neck", "Neck1", "Head", "HeadEnd"):
        return "testa"
    base = name.replace("Right", "", 1) if name.startswith("Right") else name.replace("Left", "", 1)
    if base == "Shoulder":
        return "spalle"
    if base == "Arm":
        return "braccia"
    if base == "ForeArm":
        return "avambracci"
    if base == "Hand":
        return "polsi"
    if base.startswith("Hand"):
        return "dita"
    if base in ("UpLeg", "Leg", "Foot", "ForeFoot", "ToeBase", "ToeBaseEnd"):
        return "gambe"
    return "altro"


def joint_side(name):
    return "R" if name.startswith("Right") else ("L" if name.startswith("Left") else "C")


def seq_path(root, sp, stem, ext):
    return Path(root) / "raw" / BASE / str(sp) / (stem + "." + ext)


# ----------------------------------------------------------------------------- scoperta e download
def parse_listing(files, speakers):
    """Da un elenco di percorsi del repo ricava, per speaker, nome e sequenze di parlato (tipo 0)."""
    out = {}
    for f in files:
        if not f.startswith(BASE + "/"):
            continue
        parts = f[len(BASE) + 1:].split("/")
        if len(parts) != 2 or not parts[1].endswith(".csv") or not parts[0].isdigit():
            continue
        sp = int(parts[0])
        if sp not in speakers:
            continue
        m = STEM_RE.match(parts[1][:-4])
        if not m or int(m.group(1)) != sp or int(m.group(3)) != 0:
            continue
        d = out.setdefault(sp, {"name": m.group(2), "stems": []})
        d["stems"].append((int(m.group(4)), parts[1][:-4]))
    for d in out.values():
        d["stems"].sort()
    return out


def fetch(root, sp, stems, exts, workers):
    from concurrent.futures import ThreadPoolExecutor
    from huggingface_hub import hf_hub_download
    jobs = []
    for stem in stems:
        for ext in exts:
            if not seq_path(root, sp, stem, ext).exists():
                jobs.append((stem, ext))

    def one(job):
        stem, ext = job
        try:
            hf_hub_download(repo_id=REPO, repo_type="dataset", filename="%s/%d/%s.%s" % (BASE, sp, stem, ext),
                            local_dir=str(Path(root) / "raw"))
            return None
        except Exception as exc:
            return "%s.%s: %s" % (stem, ext, type(exc).__name__)
    with ThreadPoolExecutor(max_workers=workers) as ex:
        errs = [e for e in ex.map(one, jobs) if e]
    return errs


def choose(root, sp, info, emotions, per):
    by = {}
    for seq, stem in info["stems"]:
        p = seq_path(root, sp, stem, "csv")
        if not p.exists():
            continue
        code = read_csv_label(p)[2]
        by.setdefault(code, []).append((seq, stem))
    chosen = []
    for code in emotions:
        lst = by.get(code, [])
        if len(lst) > per:
            idx = sorted(set(np.linspace(0, len(lst) - 1, per).round().astype(int).tolist()))
            lst = [lst[i] for i in idx]
        chosen += lst
    return chosen, {c: len(v) for c, v in sorted(by.items())}


# ----------------------------------------------------------------------------- lettura BVH
def parse_bvh(path):
    text = Path(path).read_text(encoding="utf-8", errors="replace")
    head, _, motion = text.partition("MOTION")
    joints, stack, pending, n_chan = [], [], None, 0
    for raw in head.splitlines():
        s = raw.strip()
        if s.startswith("ROOT") or s.startswith("JOINT"):
            joints.append({"name": s.split()[1], "parent": stack[-1] if stack else -1,
                           "offset": np.zeros(3), "axes": [], "pos_idx": [], "rot_idx": []})
            pending = len(joints) - 1
        elif s.startswith("End Site"):
            pending = None
        elif s == "{":
            stack.append(pending)
        elif s == "}":
            stack.pop()
        elif s.startswith("OFFSET"):
            if stack and stack[-1] is not None:
                joints[stack[-1]]["offset"] = np.array([float(x) for x in s.split()[1:4]])
        elif s.startswith("CHANNELS"):
            parts = s.split()
            k = int(parts[1])
            owner = joints[stack[-1]]
            for i, nm in enumerate(parts[2:2 + k]):
                if nm.endswith("position"):
                    owner["pos_idx"].append(n_chan + i)
                elif nm.endswith("rotation"):
                    owner["rot_idx"].append(n_chan + i)
                    owner["axes"].append(nm[0])
            n_chan += k
    lines = [l for l in motion.splitlines() if l.strip()]
    frames = int(lines[0].split(":")[1])
    frame_time = float(lines[1].split(":")[1])
    flat = np.array(" ".join(lines[2:]).split(), dtype=np.float64)
    data = flat.reshape(-1, n_chan)
    return joints, data, frames, frame_time


def axis_rot(axis, deg):
    a = np.radians(deg)
    c, s = np.cos(a), np.sin(a)
    R = np.zeros(a.shape + (3, 3))
    if axis == "X":
        R[..., 0, 0] = 1; R[..., 1, 1] = c; R[..., 1, 2] = -s; R[..., 2, 1] = s; R[..., 2, 2] = c
    elif axis == "Y":
        R[..., 1, 1] = 1; R[..., 0, 0] = c; R[..., 0, 2] = s; R[..., 2, 0] = -s; R[..., 2, 2] = c
    else:
        R[..., 2, 2] = 1; R[..., 0, 0] = c; R[..., 0, 1] = -s; R[..., 1, 0] = s; R[..., 1, 1] = c
    return R


def local_rotations(joints, data):
    T = data.shape[0]
    out = np.zeros((T, len(joints), 3, 3))
    for j, jt in enumerate(joints):
        R = np.tile(np.eye(3), (T, 1, 1))
        for axis, idx in zip(jt["axes"], jt["rot_idx"]):      # ordine dei canali del file
            R = R @ axis_rot(axis, data[:, idx])
        out[:, j] = R
    return out


def forward_kinematics(joints, data, Rl):
    T, J = data.shape[0], len(joints)
    P = np.zeros((T, J, 3))
    G = np.zeros((T, J, 3, 3))
    for j, jt in enumerate(joints):
        p = jt["parent"]
        if p < 0:
            P[:, j] = data[:, jt["pos_idx"]] if jt["pos_idx"] else 0.0
            G[:, j] = Rl[:, j]
        else:
            P[:, j] = P[:, p] + np.einsum("tik,k->ti", G[:, p], jt["offset"])
            G[:, j] = G[:, p] @ Rl[:, j]
    return P, G


# ----------------------------------------------------------------------------- metriche
def angle_between(A, B):
    """Angolo (gradi) tra le rotazioni A e B, fotogramma per fotogramma."""
    tr = np.einsum("tkij,tkij->tk", A, B)                      # traccia di A^T B
    return np.degrees(np.arccos(np.clip((tr - 1.0) / 2.0, -1.0, 1.0)))


def speed_positions(joints, P, G):
    """Posizioni usate per la velocita': parte superiore nel sistema del bacino, bacino e gambe nel mondo.
    Restituisce anche quali giunti sono nel mondo e quali hanno posizione costante per costruzione."""
    D = P - P[:, :1, :]                                        # relativo al bacino (Hips)
    Prel = np.einsum("tji,tkj->tki", G[:, 0], D)               # nel suo sistema di riferimento
    world = np.array([joint_group(j["name"]) in WORLD_GROUPS for j in joints])
    fixed = np.array([not world[k] and j["parent"] == 0 for k, j in enumerate(joints)])
    return np.where(world[None, :, None], P, Prel), world, fixed


def metrics(joints, data, frame_time, step=VEL_STEP):
    fps = 1.0 / frame_time
    Rl = local_rotations(joints, data)
    P, G = forward_kinematics(joints, data, Rl)
    ang_jump = angle_between(Rl[:-1], Rl[1:]) * fps            # fotogrammi consecutivi: solo per segnalare i salti
    ang = angle_between(Rl[:-step], Rl[step:]) * fps / step
    still = np.array([not j["rot_idx"] or np.ptp(data[:, j["rot_idx"]], axis=0).max() < STILL_DEG for j in joints])
    ang[:, still] = np.nan                                     # rotazione costante: velocita' angolare non definita
    X, world, fixed = speed_positions(joints, P, G)
    pos = np.linalg.norm(X[step:] - X[:-step], axis=2) * fps / step
    pos[:, fixed] = np.nan                                     # costante per costruzione: non definita
    root_speed = pos[:, 0]                                     # Hips e' nel mondo
    return ang, ang_jump, pos, root_speed, P, world


def stats(x):
    ok = ~np.isnan(x)
    if not ok.any():
        return (np.nan, np.nan, np.nan)
    v = x[ok]
    return (float(v.mean()), float(np.median(v)), float(np.percentile(v, 90)))


def nanmean(values):
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", RuntimeWarning)
        return float(np.nanmean(values))


# ----------------------------------------------------------------------------- altri file
def read_csv_label(path):
    row = Path(path).read_text(encoding="utf-8", errors="replace").strip().split(",")
    return row[0], float(row[3]), int(row[4])


def textgrid_xmax(path):
    m = re.search(r"xmax\s*=\s*([0-9.]+)", Path(path).read_text(encoding="utf-8", errors="replace"))
    return float(m.group(1)) if m else np.nan


def wav_duration(path):
    """Durata del wav leggendo l'header a mano (gestisce anche PCM 16 bit, float 32 bit, extensible)."""
    b = Path(path).read_bytes()
    if b[:4] != b"RIFF" or b[8:12] != b"WAVE":
        return np.nan, "non_wav"
    pos, fmt = 12, None
    while pos + 8 <= len(b):
        cid = b[pos:pos + 4]
        size = struct.unpack("<I", b[pos + 4:pos + 8])[0]
        if cid == b"fmt ":
            tag, ch, sr, _, _, bits = struct.unpack("<HHIIHH", b[pos + 8:pos + 24])
            fmt = (tag, ch, sr, bits)
        elif cid == b"data":
            if fmt is None:
                return np.nan, "fmt_mancante"
            avail = len(b) - (pos + 8)
            n = size if size <= avail else avail
            tag, ch, sr, bits = fmt
            return n / float(ch * sr * (bits // 8)), "tag%d_%dbit_%dHz_%dch" % (tag, bits, sr, ch)
        pos += 8 + size + (size & 1)
    return np.nan, "data_mancante"


def json_info(path):
    """Numero di frame, fps e durata del file del volto (51 blendshape)."""
    d = json.loads(Path(path).read_text(encoding="utf-8"))
    fr = d["frames"]
    n = len(fr)
    t_last = float(fr[-1].get("time", np.nan)) if n else np.nan
    fps = (n - 1) / t_last if n > 1 and t_last > 0 else np.nan
    return n, fps, (n / fps if fps == fps else np.nan), len(d.get("names", []))


def count_gestures(path):
    n_sem = n_beat = 0
    for line in Path(path).read_text(encoding="utf-8", errors="replace").splitlines():
        t = line.split("\t")[0]
        if re.match(r"^(0[2-9]|10)_", t):
            n_sem += 1
        elif t.startswith("01_"):
            n_beat += 1
    return n_sem, n_beat


# ----------------------------------------------------------------------------- pipeline
def process_one(root, sp, n, stem, out_dir, state):
    tag = stem
    paths = {e: seq_path(root, sp, stem, e) for e in ("bvh", "csv", "txt", "TextGrid", "wav", "json")}
    missing = [e for e, p in paths.items() if not p.exists()]
    if "bvh" in missing or "csv" in missing:
        return None, [], [], "%s: file mancanti %s -> saltata" % (tag, missing)
    label, csv_dur, code = read_csv_label(paths["csv"])
    joints, data, frames, ft = parse_bvh(paths["bvh"])
    names = [j["name"] for j in joints]
    bvh_dur = data.shape[0] * ft
    ang, ang_jump, pos, root_speed, P, world = metrics(joints, data, ft)
    offs = {j["name"]: j["offset"] for j in joints}
    scale = sum(float(np.linalg.norm(offs[k])) for k in ("RightArm", "RightForeArm", "RightHand"))
    tg = textgrid_xmax(paths["TextGrid"]) if paths["TextGrid"].exists() else np.nan
    wv, wdesc = wav_duration(paths["wav"]) if paths["wav"].exists() else (np.nan, "mancante")
    jn, jfps, jdur, jnames = json_info(paths["json"]) if paths["json"].exists() else (np.nan, np.nan, np.nan, np.nan)
    n_sem, n_beat = count_gestures(paths["txt"]) if paths["txt"].exists() else (np.nan, np.nan)
    flags = []
    if data.shape[0] != frames:
        flags.append("BVH_frame_dichiarati(%d)!=righe_lette(%d)" % (frames, data.shape[0]))
    for nm, v in (("bvh", bvh_dur), ("textgrid", tg), ("wav", wv), ("json", jdur)):
        if not np.isnan(v) and abs(v - csv_dur) > DUR_TOL:
            flags.append("durata_%s(%.1fs)!=csv(%.1fs)" % (nm, v, csv_dur))
    if not np.isnan(jfps) and abs(jfps - 60.0) > 1.0:
        flags.append("json_fps=%.1f" % jfps)
    if np.isnan(data).any():
        flags.append("NaN")
    mx = float(np.nanmax(ang_jump))
    jmax = names[int(np.unravel_index(np.nanargmax(ang_jump), ang_jump.shape)[1])]
    n_out = int((ang_jump > OUTLIER_DEG_S).any(axis=1).sum())
    if n_out:
        flags.append("%d_frame_con_vel_ang>%d" % (n_out, OUTLIER_DEG_S))
    seq_row = {
        "speaker": sp, "seq": n, "stem": stem, "emotion_code": code, "emotion": label,
        "csv_dur_s": csv_dur, "bvh_dur_s": round(bvh_dur, 3), "bvh_frames_declared": frames,
        "bvh_frames_read": data.shape[0], "textgrid_dur_s": tg,
        "wav_dur_s": round(wv, 3) if not np.isnan(wv) else wv, "wav_format": wdesc,
        "json_frames": jn, "json_fps": round(jfps, 2) if not np.isnan(jfps) else jfps,
        "json_dur_s": round(jdur, 3) if not np.isnan(jdur) else jdur, "json_n_blendshape": jnames,
        "n_joints": len(joints), "scale_arm": round(scale, 3),
        "root_speed_mean": round(float(np.nanmean(root_speed)), 3),
        "max_ang_speed": round(mx, 1), "max_ang_joint": jmax,
        "n_frames_outlier": n_out, "n_semantic_gestures": n_sem, "n_beat": n_beat,
        "flags": ";".join(flags)}
    joint_rows, per_joint = [], []
    for j, nm in enumerate(names):
        a = stats(ang[:, j]); p = stats(pos[:, j])
        row = {"speaker": sp, "seq": n, "emotion_code": code, "joint": nm,
               "group": joint_group(nm), "side": joint_side(nm), "frame": "mondo" if world[j] else "bacino",
               "ang_mean": a[0], "ang_median": a[1], "ang_p90": a[2],
               "pos_mean": p[0], "pos_median": p[1], "pos_p90": p[2],
               "pos_norm_mean": p[0] / scale if not np.isnan(p[0]) else np.nan,
               "pos_norm_median": p[1] / scale if not np.isnan(p[1]) else np.nan}
        per_joint.append(row)
        joint_rows.append(row)
    group_rows = []
    for g in GROUPS:
        rows = [r for r in per_joint if r["group"] == g]
        if rows:
            group_rows.append({
                "speaker": sp, "seq": n, "emotion_code": code, "group": g, "n_joints": len(rows),
                "ang_mean": nanmean([r["ang_mean"] for r in rows]),
                "ang_median": nanmean([r["ang_median"] for r in rows]),
                "pos_mean": nanmean([r["pos_mean"] for r in rows]),
                "pos_norm_mean": nanmean([r["pos_norm_mean"] for r in rows]),
                "pos_norm_median": nanmean([r["pos_norm_median"] for r in rows])})
    if not state.get("pose"):
        state["pose"] = save_pose(joints, P, out_dir / ("skeleton_check_%s.png" % tag), tag)
    print("ok %s  %s  %.1fs  flags=%s" % (tag, label, bvh_dur, ";".join(flags) or "-"))
    return seq_row, joint_rows, group_rows, None


def _work(task):
    """Elabora una sequenza (anche in un processo separato). L'immagine di controllo solo per la prima."""
    root, sp, n, stem, out_dir, first = task
    try:                                                  # una sequenza rotta non ferma tutto
        return sp, n, stem, process_one(root, sp, n, stem, out_dir, {} if first else {"pose": True}), None
    except Exception as exc:
        return sp, n, stem, None, "ERRORE speaker %d seq %d: %s: %s" % (sp, n, type(exc).__name__, exc)


def process(root, plan, out_dir, delete_bvh, jobs=1):
    seq_rows, joint_rows, group_rows, notes = [], [], [], []
    todo = [(sp, n, stem) for sp, chosen in plan.items() for n, stem in chosen]
    tasks = [(root, sp, n, stem, out_dir, k == 0) for k, (sp, n, stem) in enumerate(todo)]
    if jobs > 1:                                          # piu' processi: l'ordine dei risultati resta quello del piano
        from concurrent.futures import ProcessPoolExecutor
        ex = ProcessPoolExecutor(max_workers=jobs)
        results = ex.map(_work, tasks, chunksize=2)
    else:
        ex, results = None, map(_work, tasks)
    for sp, n, stem, res, err in results:
        if err:
            notes.append(err)
            print(err)
            continue
        s_row, j_rows, g_rows, note = res
        if note:
            notes.append(note)
            print(note)
            continue
        seq_rows.append(s_row); joint_rows.extend(j_rows); group_rows.extend(g_rows)
        if delete_bvh:
            try:
                seq_path(root, sp, stem, "bvh").unlink()
            except OSError:
                pass
    if ex:
        ex.shutdown()
    return seq_rows, joint_rows, group_rows, notes


def save_pose(joints, P, path, tag):
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
    except Exception:
        print("matplotlib non disponibile: salto l'immagine di controllo")
        return False
    t = P.shape[0] // 2
    fig, axs = plt.subplots(1, 2, figsize=(9, 6))
    for ax, (i, title) in zip(axs, ((0, "vista frontale (X, Y)"), (2, "vista laterale (Z, Y)"))):
        for j, jt in enumerate(joints):
            if jt["parent"] >= 0:
                a, b = P[t, jt["parent"]], P[t, j]
                col = "tab:red" if jt["name"].startswith("Right") else ("tab:blue" if jt["name"].startswith("Left") else "k")
                ax.plot([a[i], b[i]], [a[1], b[1]], color=col, lw=1)
        ax.set_aspect("equal"); ax.set_title(title); ax.grid(alpha=.3)
    fig.suptitle("%s - frame %d (rosso=destra, blu=sinistra)" % (tag, t))
    fig.savefig(str(path), dpi=110)
    plt.close(fig)
    return True


def write_csv(path, rows):
    if not rows:
        return
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader()
        for r in rows:
            w.writerow({k: (round(v, 4) if isinstance(v, float) else v) for k, v in r.items()})


def table(title, group_rows, speaker, key):
    lines = ["", title, "%-10s %3s " % ("emozione", "n") + " ".join("%10s" % g for g in GROUPS)]
    base = {}
    for code in range(8):
        rows = [r for r in group_rows if r["speaker"] == speaker and r["emotion_code"] == code]
        if not rows:
            continue
        nseq = len({r["seq"] for r in rows})
        vals = {g: float(np.nanmean([r[key] for r in rows if r["group"] == g])) for g in GROUPS}
        if code == 0:
            base = vals
        lines.append("%-10s %3d " % (EMOTIONS[code], nseq) + " ".join("%10.3f" % vals[g] for g in GROUPS))
    if base:
        lines.append("  rapporto rispetto al neutro:")
        for code in range(1, 8):
            rows = [r for r in group_rows if r["speaker"] == speaker and r["emotion_code"] == code]
            if not rows:
                continue
            vals = {g: float(np.nanmean([r[key] for r in rows if r["group"] == g])) for g in GROUPS}
            lines.append("%-10s     " % EMOTIONS[code] + " ".join("%10.2f" % (vals[g] / base[g] if base[g] else np.nan) for g in GROUPS))
    return lines


def cross_speaker(group_rows, speakers):
    """Rapporto emozione/neutro (mediana della velocita' di posizione normalizzata) per speaker e gruppo."""
    lines = ["", "CONFRONTO TRA SPEAKER - rapporto rispetto al neutro (pos_norm_median); n = sequenze"]
    for g in ("testa", "tronco", "polsi", "bacino", "gambe"):
        lines.append("gruppo %s:" % g)
        lines.append("  speaker  neutro(abs,n)   " + "   ".join("%-14s" % EMOTIONS[c] for c in (1, 2, 3)))
        for sp in speakers:
            def vals(code):
                v = [r["pos_norm_median"] for r in group_rows
                     if r["speaker"] == sp and r["emotion_code"] == code and r["group"] == g]
                return v
            base = vals(0)
            if not base:
                continue
            b = float(np.mean(base))
            cells = []
            for c in (1, 2, 3):
                v = vals(c)
                cells.append("%5.2f (n=%d)   " % (float(np.mean(v)) / b, len(v)) if v else "      -        ")
            lines.append("  %5d    %.3f (n=%d)   " % (sp, b, len(base)) + "".join(cells))
    return lines


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=str(Path(__file__).resolve().parent.parent / "data"), help="cartella dei dati: raw/ (BEAT scaricato) e processed/ (risultati)")
    ap.add_argument("--speakers", default=DEFAULT_SPEAKERS)
    ap.add_argument("--emotions", default="0,1,2,3")
    ap.add_argument("--per-emotion", type=int, default=8)
    ap.add_argument("--extras", action="store_true", help="scarica anche wav e json del viso")
    ap.add_argument("--delete-bvh", action="store_true")
    ap.add_argument("--skip-download", action="store_true")
    ap.add_argument("--workers", type=int, default=8)
    ap.add_argument("--jobs", type=int, default=1, help="processi paralleli per l'elaborazione (circa 1 GB di memoria ciascuno)")
    a = ap.parse_args()
    root = Path(a.root)
    want = [int(x) for x in a.speakers.split(",")]
    emotions = [int(x) for x in a.emotions.split(",")]
    out_dir = root / "processed"
    out_dir.mkdir(parents=True, exist_ok=True)
    notes = []
    if a.skip_download and (out_dir / "listing.json").exists():
        listing = {int(k): v for k, v in json.loads((out_dir / "listing.json").read_text()).items()}
        listing = {k: {"name": v["name"], "stems": [tuple(x) for x in v["stems"]]} for k, v in listing.items()}
    else:
        from huggingface_hub import HfApi
        files = HfApi().list_repo_files(REPO, repo_type="dataset")
        listing = parse_listing(files, set(want))
        (out_dir / "listing.json").write_text(json.dumps(listing), encoding="utf-8")
    speakers = [sp for sp in want if sp in listing]
    for sp in want:
        if sp not in listing:
            notes.append("speaker %d: nessuna sequenza di parlato trovata nel repo -> saltato" % sp)
    plan, avail = {}, {}
    for sp in speakers:
        info = listing[sp]
        if not a.skip_download:
            errs = fetch(root, sp, [st for _, st in info["stems"]], ["csv"], a.workers)
            notes += ["download csv: " + e for e in errs]
        plan[sp], avail[sp] = choose(root, sp, info, emotions, a.per_emotion)
        print("speaker %d (%s): sequenze di parlato %d, per emozione %s, scelte %d" % (
            sp, info["name"], len(info["stems"]), {EMOTIONS[c]: n for c, n in avail[sp].items()}, len(plan[sp])))
        if not a.skip_download:
            exts = ["bvh", "csv", "txt", "TextGrid"] + (["wav", "json"] if a.extras else [])
            errs = fetch(root, sp, [st for _, st in plan[sp]], exts, a.workers)
            notes += ["download: " + e for e in errs]
    seq_rows, joint_rows, group_rows, pnotes = process(root, plan, out_dir, a.delete_bvh, a.jobs)
    notes += pnotes
    write_csv(out_dir / "sequences.csv", seq_rows)
    write_csv(out_dir / "activity_by_joint.csv", joint_rows)
    write_csv(out_dir / "activity_by_group.csv", group_rows)
    rep = ["REPORT BEAT preprocessing (multi-speaker)", "python %s, numpy %s" % (sys.version.split()[0], np.__version__),
           "velocita' su un passo di %d fotogrammi; posizione di %s nel mondo, degli altri gruppi nel sistema del bacino" % (
               VEL_STEP, " e ".join(WORLD_GROUPS)),
           "speaker elaborati: %s" % speakers, "sequenze elaborate: %d" % len(seq_rows)]
    for sp in speakers:
        rep.append("  speaker %d (%s): sequenze disponibili per emozione %s" % (
            sp, listing[sp]["name"], {EMOTIONS.get(c, c): n for c, n in avail[sp].items()}))
    rep += ["NOTA: " + n for n in notes]
    bad = [r for r in seq_rows if r["flags"]]
    rep.append("sequenze con segnalazioni: %d" % len(bad))
    for r in bad:
        rep.append("  speaker %s seq %s (%s): %s" % (r["speaker"], r["seq"], r["emotion"], r["flags"]))
    rep += cross_speaker(group_rows, speakers)
    for sp in speakers:
        rep += table("SPEAKER %d - velocita' di posizione normalizzata (lunghezze arto superiore / s): MEDIA sul tempo, poi media su sequenze" % sp, group_rows, sp, "pos_norm_mean")
        rep += table("SPEAKER %d - velocita' di posizione normalizzata: MEDIANA sul tempo (robusta ai picchi), poi media su sequenze" % sp, group_rows, sp, "pos_norm_median")
        rep += table("SPEAKER %d - velocita' angolare locale (gradi/s): media" % sp, group_rows, sp, "ang_mean")
        rep.append("")
        rep.append("SPEAKER %d - frame sospetti per emozione (media per sequenza) e giunto col picco massimo piu' frequente" % sp)
        for code in range(8):
            rr = [r for r in seq_rows if r["speaker"] == sp and r["emotion_code"] == code]
            if rr:
                cnt = {}
                for r in rr:
                    cnt[r["max_ang_joint"]] = cnt.get(r["max_ang_joint"], 0) + 1
                top = sorted(cnt.items(), key=lambda x: -x[1])[:3]
                rep.append("  %-10s n=%2d  frame_sospetti=%.1f  picco_max_medio=%.0f gradi/s  giunti=%s" % (
                    EMOTIONS[code], len(rr), float(np.mean([r["n_frames_outlier"] for r in rr])),
                    float(np.mean([r["max_ang_speed"] for r in rr])), top))
    text = "\n".join(rep)
    (out_dir / "report.txt").write_text(text, encoding="utf-8")
    print("\n" + text)
    print("\nFatto. File in: %s" % out_dir)


if __name__ == "__main__":
    main()
