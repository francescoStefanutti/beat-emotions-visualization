#!/usr/bin/env python3
"""
BEAT - dati per la pagina web (cartella web/).

Legge processed/d3_summary.json (gia' verificato) e scrive web/data/web_data.js con:
  - corpo: 5 parti (testa, tronco, braccia, mani, gambe e bacino). Per ogni attore e condizione (neutro compreso)
    la velocita' tipica della parte: media delle sue sequenze; per una parte fatta di piu' gruppi, media dei gruppi
    (ogni gruppo pesa uguale, anche se le dita sono 46 giunti e i polsi 2). Il rapporto con il neutro e'
    velocita' dell'emozione / velocita' del neutro dello stesso attore, cosi' i due grafici della pagina coincidono.
  - viso: 15 movimenti con un nome, ognuno e' una delle 35 unita' dell'export; due misure (intensita' = peso medio,
    movimento = variazione media nel tempo) e due riferimenti (neutro, altre emozioni). null = base troppo bassa.
  - menu: per ogni emozione 6 secondi di una registrazione vera dello stesso attore (wayne), scheletro visto di
    fronte, 15 pose al secondo, senza dita. Si sceglie la registrazione non troncata con la velocita' di tutto il
    corpo piu' vicina alla media dell'attore per quell'emozione e, dentro di essa, la finestra di 6 s con la velocita'
    dei polsi piu' vicina alla media della registrazione (un momento tipico, non il piu' movimentato).
Corpo e viso: nessun ricalcolo, solo selezione e aggregazione dei valori gia' nel JSON. Il menu legge i BVH in <root>/raw.

Uso: python export_web_data.py
Il file .js (non .json) permette di aprire la pagina con doppio clic, senza server.
"""
import argparse
import csv
import json
import sys
from pathlib import Path
from statistics import mean

BODY_PARTS = [   # id, etichetta, gruppi dell'export (nomi di giunti: "spalle" = clavicole, "braccia" = spalle, "avambracci" = gomiti)
    ("head", "Head", ["testa"]),
    ("trunk", "Trunk", ["tronco", "spalle"]),
    ("arms", "Arms", ["braccia", "avambracci"]),
    ("hands", "Hands", ["polsi", "dita"]),
    ("legs", "Legs and pelvis", ["bacino", "gambe"]),
]
FACE_ZONES = [("brows", "Brows"), ("eyes", "Eyes"), ("cheeks", "Cheeks"), ("nose", "Nose"), ("mouth", "Mouth"), ("jaw", "Jaw")]
FACE_MOVES = [   # id, etichetta, zona, unita' dell'export
    ("inner_brows_up", "Inner brows raised", "brows", "browInnerUp"),
    ("outer_brows_up", "Outer brows raised", "brows", "browOuterUp"),
    ("brows_down", "Brows lowered", "brows", "browDown"),
    ("eyes_narrowed", "Eyes narrowed", "eyes", "eyeSquint"),
    ("eyes_wide", "Eyes wide open", "eyes", "eyeWide"),
    ("looking_up", "Looking up", "eyes", "eyeLookUp"),
    ("cheeks_raised", "Cheeks raised", "cheeks", "cheekSquint"),
    ("nose_wrinkled", "Nose wrinkled", "nose", "noseSneer"),
    ("smile", "Smile", "mouth", "mouthSmile"),
    ("upper_lip_up", "Upper lip raised", "mouth", "mouthUpperUp"),
    ("lower_lip_down", "Lower lip lowered", "mouth", "mouthLowerDown"),
    ("lips_pressed", "Lips pressed", "mouth", "mouthPress"),
    ("lips_puckered", "Lips puckered", "mouth", "mouthPucker"),
    ("mouth_open", "Mouth open", "jaw", "jawOpen"),
    ("jaw_forward", "Jaw forward", "jaw", "jawForward"),
]
FACE_MEASURES = {"intensity": "bs_mean", "movement": "bs_motion"}
# body metric of the page: mean over time of the joint speed (distance travelled per second, in arm lengths); the same
# kind of average as the face movement (mean |dweight|/dt) and the voice volume (mean energy)
BODY_METRIC = "pos_norm_mean"
# ordine di visualizzazione: scelto perche' i colori delle emozioni vicine restino distinguibili (validato anche per daltonici)
EMOTION_ORDER = [(1, "happiness"), (3, "sadness"), (2, "anger"), (5, "surprise"), (6, "fear"), (7, "disgust"), (4, "contempt")]
MENU_ACTOR, MENU_SECONDS, MENU_FPS = 1, 6.0, 15


def r4(v):
    return None if v is None else round(v, 4)


def body_speeds(C, ids):
    """speed[parte][codice][attore] (codice 0 = neutro) e ratio[parte][codice][attore] per le emozioni."""
    speed, ratio = {}, {}
    for pid, _, groups in BODY_PARTS:
        speed[pid] = {e: {s: mean([C[(BODY_METRIC, s, e, g)]["mean"] for g in groups]) for s in ids}
                      for e in range(8)}
        ratio[pid] = {e: {s: r4(speed[pid][e][s] / speed[pid][0][s]) for s in ids} for e in range(1, 8)}
        speed[pid] = {e: {s: r4(v) for s, v in row.items()} for e, row in speed[pid].items()}
    return speed, ratio


def body_recordings(C, ids):
    """Le stesse medie di gruppi del grafico Speed, una per registrazione (esclusioni gia' applicate)."""
    recordings = {}
    for pid, _, groups in BODY_PARTS:
        recordings[pid] = {}
        for code in range(8):
            recordings[pid][code] = {}
            for sp in ids:
                members = [{v["seq"]: v["v"] for v in C[(BODY_METRIC, sp, code, g)]["values"]} for g in groups]
                keys = set(members[0])
                if any(set(m) != keys for m in members):
                    raise ValueError("Recording groups disagree: %s, actor %s, emotion %s" % (pid, sp, code))
                recordings[pid][code][sp] = [
                    {"seq": seq, "v": round(mean([m[seq] for m in members]), 6)} for seq in sorted(keys)]
    return recordings


def menu_loops(root):
    import numpy as np
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import beat_preprocess as pb
    import beat_extra as ex

    out = Path(root) / "processed"
    with open(out / "activity_by_group.csv", newline="", encoding="utf-8") as f:
        grp = [r for r in csv.DictReader(f) if int(r["speaker"]) == MENU_ACTOR]
    with open(out / "sequences.csv", newline="", encoding="utf-8") as f:
        seqs = [r for r in csv.DictReader(f) if int(r["speaker"]) == MENU_ACTOR]
    val = {}
    for r in grp:
        val.setdefault(int(r["seq"]), {})[r["group"]] = float(r[BODY_METRIC])
    whole = {n: np.mean([np.mean([v[g] for g in gs]) for _, _, gs in BODY_PARTS]) for n, v in val.items()}
    loops = {}
    for code, name in EMOTION_ORDER:
        rows = [r for r in seqs if int(r["emotion_code"]) == code]
        target = np.mean([whole[int(r["seq"])] for r in rows])
        ok = [r for r in rows if int(r["bvh_frames_declared"]) <= int(r["bvh_frames_read"])]
        pick = min(ok, key=lambda r: abs(whole[int(r["seq"])] - target))
        joints, data, _, ft = pb.parse_bvh(pb.seq_path(root, MENU_ACTOR, pick["stem"], "bvh"))
        names = [j["name"] for j in joints]
        P, _ = pb.forward_kinematics(joints, data, pb.local_rotations(joints, data))
        Q, _ = ex.canonical_world(P, names)
        fps = 1.0 / ft
        hands = [names.index("RightHand"), names.index("LeftHand")]
        wr = np.linalg.norm(Q[4:, hands] - Q[:-4, hands], axis=2).mean(axis=1) * fps / 4
        win, hop = int(MENU_SECONDS * fps), int(0.5 * fps)
        starts = range(int(3 * fps), len(wr) - win - int(3 * fps), hop)
        s0 = min(starts, key=lambda s: abs(wr[s:s + win].mean() - wr.mean()))
        idx = np.arange(s0, s0 + win, fps / MENU_FPS).round().astype(int)
        keep = [i for i, n in enumerate(names) if "Hand" not in n or n in ("RightHand", "LeftHand")]

        def parent(i):
            p = joints[i]["parent"]
            while p >= 0 and p not in keep:
                p = joints[p]["parent"]
            return keep.index(p) if p >= 0 else -1
        F = Q[idx][:, keep, :2]
        F[..., 0] -= F[:, :1, 0].mean()                     # centrato sul bacino medio della finestra
        loops[code] = {"seq": int(pick["seq"]), "start_s": round(s0 / fps, 1), "fps": MENU_FPS,
                       "joints": [[names[i], parent(i)] for i in keep],
                       "frames": np.round(F).astype(int).reshape(len(F), -1).tolist()}
        print("menu %-9s registrazione %s (corpo %.3f, media dell'attore %.3f), finestra da %.1f s" % (
            name, pick["seq"], whole[int(pick["seq"])], target, s0 / fps))
    return loops


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=str(Path(__file__).resolve().parent.parent / "data"), help="cartella dei dati: raw/ (BEAT scaricato) e processed/ (risultati)")
    ap.add_argument("--out", default=str(Path(__file__).resolve().parent.parent / "web" / "data" / "web_data.js"))
    ap.add_argument("--reuse-menu", action="store_true", help="riusa il menu del file --out esistente: nessun BVH o numpy necessario")
    a = ap.parse_args()
    D = json.loads((Path(a.root) / "processed" / "d3_summary.json").read_text(encoding="utf-8"))
    C = {(c["metric"], c["speaker"], c["emotion_code"], c["group"]): c for c in D["cells"]}
    actors = [{"id": s["id"], "name": s["name"], "doubtful": s["doubtful"]} for s in D["speakers"]]
    ids = [s["id"] for s in actors]
    emos = [c for c, _ in EMOTION_ORDER]
    speed, ratio = body_speeds(C, ids)
    out = Path(a.out)
    if a.reuse_menu:
        existing = out.read_text(encoding="utf-8").split("window.VIZ1_DATA = ", 1)[1].strip().removesuffix(";")
        menu = json.loads(existing)["menu"]
        if menu["actor"] != MENU_ACTOR or set(menu["loops"]) != {str(c) for c in emos}:
            raise ValueError("Existing menu does not match the configured actor and emotions")
    else:
        menu = {"actor": MENU_ACTOR, "name": next(s["name"] for s in actors if s["id"] == MENU_ACTOR), "loops": menu_loops(a.root)}
    face = {}
    face_values, face_recordings = {}, {}
    for mname, metric in FACE_MEASURES.items():
        face[mname] = {"neutral": {}, "others": {}}
        face_values[mname], face_recordings[mname] = {}, {}
        for mid, _, _, unit in FACE_MOVES:
            face_values[mname][mid] = {
                e: {s: C[(metric, s, e, unit)]["mean"] for s in ids} for e in range(8)}
            face_recordings[mname][mid] = {
                e: {s: C[(metric, s, e, unit)]["values"] for s in ids} for e in range(8)}
            for base, key in (("neutral", "ratio"), ("others", "ratio_other")):
                face[mname][base][mid] = {e: {s: r4(C[(metric, s, e, unit)].get(key)) for s in ids} for e in emos}
    counts = {s: {e: C[(BODY_METRIC, s, e, "testa")]["n"] for e in [0] + emos} for s in ids}

    obj = {
        "source": "processed/d3_summary.json (corsa v3)",
        "emotions": [{"code": c, "name": n} for c, n in EMOTION_ORDER],
        "actors": actors, "counts": counts,
        "body": {"parts": [{"id": p, "label": l, "groups": g} for p, l, g in BODY_PARTS], "speed": speed, "ratio": ratio,
                 "recordings": body_recordings(C, ids),
                 "unit": "arm lengths per second"},
        "face": {"zones": [{"id": z, "label": l} for z, l in FACE_ZONES],
                 "movements": [{"id": m, "label": l, "zone": z, "unit": u} for m, l, z, u in FACE_MOVES],
                 "ratio": face, "values": face_values, "recordings": face_recordings,
                 "min_reference": {"intensity": 0.02, "movement": 0.02}},
        "menu": menu,
    }
    out.parent.mkdir(parents=True, exist_ok=True)
    text = "// Generato da pipeline/export_web_data.py: non modificare a mano.\nwindow.VIZ1_DATA = " + \
           json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + ";\n"
    out.write_text(text, encoding="utf-8")
    print("%s: %d KB" % (out, len(text.encode("utf-8")) // 1024))


if __name__ == "__main__":
    main()
