# BEAT – documento di passaggio per un nuovo assistente (versione 3)

Aggiornato il 22 ottobre 2026 · @franz · sostituisce la versione 2 del 21 ottobre 2026 (che resta in `archive/docs/` come storia)

> **Nuova struttura del progetto (14 novembre 2026).** Il progetto è stato copiato nel repository `C:\Dev\beat-emotions` (spostato da `C:\Users\frste\Projects` il 16 dicembre 2026) (vedi `README.md`). Nel resto del documento valgono queste corrispondenze:
>
> | Nel documento | Nel repository |
> | --- | --- |
> | `C:\dati\beat\hf` | `data/raw/` (collegamento a `C:\dati\beat\hf`, fuori da git) |
> | `C:\dati\beat\out_all` | `data/processed/` |
> | `project\provaFile2\preprocess_beat_all.py` | `pipeline/beat_preprocess.py` |
> | `extract_beat_extra.py` | `pipeline/beat_extra.py` |
> | `verify_beat.py` | `pipeline/beat_verify.py` |
> | `export_viz1.py`, `export_viz1_time.py` | `pipeline/export_web_data.py`, `pipeline/export_web_time.py` |
> | `project\viz1` (`data/viz1_data.js`) | `web/` (`data/web_data.js`) |
> | `project\codeSite` (primo prototipo) | `archive/prototype_d3/` |
>
> Gli script usano di default la cartella `data/` del repository (`--root` la cambia): non serve più `--root C:\dati\beat`. Le cartelle originali su OneDrive e in `C:\dati\beat` non sono state toccate. Le corse precedenti (`out_all_v2`, `out_all_8neutri`, …) restano solo in `C:\dati\beat`.

Questo documento serve a due scopi: permettere a un nuovo assistente di continuare senza rifare il lavoro, e permettere al gruppo di sapere con precisione cosa è stato fatto, come e con quali limiti. Rispetto alla versione 2 cambiano: le definizioni delle metriche del corpo (sezione 5), i dati (corsa v3, sezione 6), le verifiche (sezione 7, compresa una revisione completa del 22 ottobre) e tutti i numeri dei risultati (sezione 8). I numeri della versione 2 sono superati.

Convenzione usata ovunque: **(verificato)** = controllato su file reali o con un ricalcolo indipendente; **(ipotesi)** = plausibile ma non dimostrato; **(non verificato)** = detto da altri o dedotto, mai controllato.

## 0. Stato in breve

- **Dati elaborati:** 10 speaker (1, 2, 3, 4, 6, 7, 8, 9, 11, 21), 8 emozioni, **780 sequenze** di parlato inglese (24 neutre per speaker, campionate in modo equidistante; per le altre emozioni tutte quelle disponibili, 6–9). Risultati in `C:\dati\beat\out_all` (corsa v3). La corsa precedente è salvata in `C:\dati\beat\out_all_v2`.
- **Cosa è cambiato nella v3 (22 ottobre), dopo una revisione completa:**
  1. velocità del corpo misurate su un passo di 1/30 s invece che tra fotogrammi consecutivi (il tremolio della cattura pesava fino al 38% della mediana);
  2. nuovo gruppo **bacino** (giunto `Hips`) e **gambe** misurate nel sistema del mondo (prima, nel sistema del bacino, le "gambe" misuravano il bacino che si muove sopra i piedi fermi);
  3. giunti con rotazione costante (15) e `Spine` (posizione costante nel sistema del bacino) esclusi dalle medie invece di contare come zero;
  4. nel JSON per D3, per ogni cella emotiva, anche il **confronto con le altre emozioni** (`ratio_other`), perché il viso differisce dal neutro in modo generale (effetto di blocco);
  5. timeline rigenerate: viso nelle 35 unità, scheletro nel sistema del mondo.
- **Controlli (verificato):** ordine delle rotazioni confermato sui dati fisici; CSV del corpo ricalcolati con due implementazioni indipendenti (tutte le 780 sequenze per la posizione, 120 per tutto il resto): 0 discordanze; rapporti del JSON e confronto con le altre emozioni ricalcolati: 0 discordanze.
- **Risultati che reggono a tutte le varianti provate:** felicità più movimento (×1,30–1,41), tristezza meno (×0,69–0,83), sorpresa più movimento tranne le mani, paura con mani relativamente ferme. **Ritirato:** "in tristezza testa e tronco relativamente più attivi" (era un effetto del rumore).
- **Viste costruite (pagina D3, aggiornata il 22 ottobre dopo la discussione con l'utente):** matrice emozione × parte del corpo in due blocchi (gesto / spostamento del corpo; il relativo è calcolato sul solo gesto), silhouette con il bacino, **nuova matrice emozione × unità del viso**, griglia speaker × emozione, menu del riferimento con **tre opzioni** (neutro tutte, neutro ultime, altre emozioni). Provata nel browser (sezione 11).
- **Da fare:** strip plot per numero di sequenza (prossima vista, scelta dall'utente), timeline e animazione dello scheletro, controllo del design, report.
- **Scadenza del progetto e formato di consegna: non noti.** Il laboratorio s09 del 27 novembre 2026 è fisso.

## 1. Obiettivo e contesto

Il gruppo sta costruendo una visualizzazione web interattiva sul dataset BEAT (motion capture di gesti durante il parlato) per un corso universitario.

**Corso e gruppo**

- Corso CSC\_51052, progetto di data visualization interattiva con D3 o Vega-Lite.
- Gruppo di 3 studenti: Edoardo Paccagnella, Francesco Stefanutti, Leo Shi (il corso ammette gruppi da 2 a 4).
- Laboratorio s09 il 27 novembre 2026, obbligatorio, su D3/Vega-Lite. L'uso dell'AI è ammesso, ma lo studente deve capire D3.
- Scadenza del progetto e formato di consegna: **non noti**.

**Criteri di valutazione (dal PDF della consegna)**

- Report con la motivazione delle scelte di design.
- Nessun errore grave di design: niente scale arcobaleno, niente grafici a torta, mappature visive corrette.
- Ricchezza e varietà delle rappresentazioni.
- Rappresentazioni avanzate, tra cui l'incertezza (Session 4 del corso).
- Qualità del software: preprocessing dei dati e interattività.

**Scelta del dataset e idea**

- BEAT (piano B scartato: F1 con OpenF1, FastF1, Jolpica). Fonte: [github.com/PantoMatrix/BEAT](https://github.com/PantoMatrix/BEAT); dati su Hugging Face, repo `H-Liu1997/BEAT` (tipo dataset).
- Idea: **"Come attori diversi performano le emozioni? Movimento, variabilità e incertezza"**. L'incertezza (differenze tra attori, variabilità tra sequenze, rumore del neutro, effetti di sessione) è il filo conduttore.

## 2. Come lavorare con l'utente e ambiente

**Regole di comportamento (richieste dall'utente)**

- Rispondere in italiano, in modo breve, onesto e diretto. Evitare ripetizioni.
- Distinguere sempre ciò che è verificato dai dati da ciò che è ipotesi. "Non dare nulla per scontato."
- Spiegare in modo semplice cosa fa uno script o una vista prima di chiedere di lanciarlo; quando l'utente chiede "spiegami meglio", seguire un solo esempio concreto dall'inizio alla fine.
- Dire sempre quale versione di un file si consegna e provarla prima.
- Basarsi sui numeri dei file, non sulla memoria; ricalcolare i valori prima di citarli.
- Se l'utente fa notare qualcosa di strano nei risultati, cercare la causa sui dati.

**Ambiente (cambiato rispetto alla v2)**

- Dal 22 ottobre l'assistente lavora con **Claude Code sul pc dell'utente**: legge direttamente la cartella del progetto e `C:\dati\beat` (aggiunta alla sessione), esegue gli script e apre la pagina in un browser. Non serve più mandare i file a mano; il limite di 20 file per messaggio riguardava solo la chat web. In una sessione nuova la cartella `C:\dati\beat` va riaggiunta.
- Windows, PowerShell, VS Code. Python 3.9.13, numpy 2.0.2, scipy 1.13.1, pandas 2.3.3, matplotlib e huggingface\_hub installati.
- Cartella del progetto: `C:\Users\frste\OneDrive\Documenti\EP\DV\project` con `provaFile2` (script, la versione corrente), `codeSite` (pagina), `provaFile` (una sequenza di esempio). (Nella v2 il percorso degli script era scritto senza `project`: era sbagliato.)
- Cartella dei dati: `C:\dati\beat` (fuori da OneDrive, 17 GB di dati grezzi). Sottocartelle: `hf` (dati grezzi scaricati), `out_all` (corsa v3, corrente), `out_all_v2` (corsa v2 del 19–20 ottobre), `out_all_8neutri` (corsa a 619 sequenze), `out_all_4emo`, `out` (vecchissimo script).
- Il repository git parte da `C:\Users\frste` (tutta la cartella utente, nessun commit): quasi certamente creato per sbaglio. Non è stato toccato. Se si vuole usare git per il progetto conviene crearne uno solo in `project`.
- Per aprire la pagina in locale: `python -m http.server` nella cartella `codeSite`, poi `http://localhost:8000` (con il doppio clic il browser blocca il caricamento del JSON).

## 3. Il dataset BEAT: struttura e contenuto

Per il progetto si usa solo la parte inglese, sequenze di parlato (tipo 0).

**Cosa dice il README (non verificato file per file):** circa 76 ore, 30 speaker, 4 lingue; speaker da 4 ore: 1, 2, 3, 4, 6, 7, 8, 9, 11, 21. Gli speaker da 1 ora e le altre lingue **non sono mai stati controllati**.

**Percorso e nomi dei file (verificato):** `beat_english_v0.2.1/beat_english_v0.2.1/<id speaker>/<id>_<nome>_<tipo>_<seq>_<seq>.<estensione>`, per esempio `1_wayne_0_100_100.bvh`. Tipo `0` = parlato; tipo `1` = conversazione (non usata). Sei file per sequenza: `bvh`, `csv`, `json`, `txt`, `TextGrid`, `wav`.

**Speaker usati**

| Id | Nome | scala braccio (unità BVH) | Id | Nome | scala braccio |
| --- | --- | --- | --- | --- | --- |
| 1 | wayne | 75,8 | 7 | sophie | 70,1 |
| 2 | scott | 75,6 | 8 | catherine | 62,5 |
| 3 | solomon | 80,5 | 9 | miranda | 68,3 |
| 4 | lawrence | 70,9 | 11 | nidal | 77,8 |
| 6 | carla | 74,1 | 21 | ayana | 66,6 |

**Sequenze di parlato per emozione (verificato su `listing.json` e sui 1165 csv scaricati)**

- Codici emozione: 0 neutral (scritto `00_netural` nei file), 1 happiness, 2 anger, 3 sadness, 4 contempt, 5 surprise, 6 fear, 7 disgust.
- Blocchi: 1–64 neutro, 65–72 happiness, 73–80 anger, 81–86 sadness (6), 87–94 contempt, 95–102 surprise, 103–110 fear, 111–118 disgust. Solo due sequenze escono dal blocco: **9:1** (etichettata happiness) e **11:118** (etichettata neutra, quindi speaker 11 ha 65 neutre e 7 disgust). Entrambe hanno una durata non intera come le seq 1 degli altri speaker (11:118: 53,883 s) (ipotesi: numerazione anomala). L'emozione si legge sempre dal csv.
- Speaker 9: 111 sequenze nel repo (mancano 2–8); speaker 21: 110 (mancano 1–8).
- Durata: da 26 a 117 s, mediana 58 s; mediana per emozione da 49 s (rabbia) a 63,5 s (tristezza).

**Testi (verificato il 22 ottobre sui TextGrid)**

- **Lo stesso numero di sequenza è lo stesso testo per tutti gli speaker** (somiglianza tra le sequenze di parole quasi sempre 0,8–0,98; un caso 0,54). Sequenze diverse hanno testi diversi (somiglianza 0,05–0,09).
- Conseguenze: (1) le differenze tra attori nella stessa emozione **non** dipendono dal testo (per gli speaker 9 e 21 i neutri campionati sono in parte diversi dagli altri); (2) emozione e neutro hanno testi diversi, uguali per tutti gli speaker: l'effetto del testo non si può separare da quello dell'emozione.
- Ritmo del parlato: mediana 2,88 parole/s, parlato l'84% del tempo. Rapporto emozione/neutro delle parole al secondo, mediana tra speaker: da 0,96 (disgusto) a 1,09 (paura); quota di tempo parlato 0,96–1,01. Le differenze di movimento non si spiegano con il parlare di più o più in fretta (verificato).
- Gesti annotati (dai `.txt`, rapporto emozione/neutro dei gesti al secondo, mediana tra speaker): semantici 1,22 felicità, 0,87 rabbia, **0,56 tristezza**, 0,86 disprezzo, 0,65 sorpresa, 0,90 paura, 1,03 disgusto; beat 0,66–1,21 con lo stesso andamento. Coerente con il movimento; non si sa se le annotazioni siano confrontabili tra speaker (annotatori diversi?) (non verificato).

## 4. Formato dei file (verificato su file reali)

**`.bvh` (movimento)**
- 75 giunti, 120 fotogrammi al secondo (`Frame Time: 0.008333`, cioè 120,005 fps: differenza trascurabile). `Hips` ha 6 canali (3 posizioni + 3 rotazioni), gli altri 74 hanno 3 rotazioni, sempre nell'ordine `Xrotation Yrotation Zrotation`; stesso ordine in tutti i file.
- Rotazioni locali rispetto al padre, da comporre nell'ordine dei canali (rotazioni intrinseche, `R = Rx·Ry·Rz`). **Verificato sui dati fisici il 22 ottobre:** con quest'ordine i piedi restano fermi a terra (scivolamento mediano 0,2–0,5 unità/s) e le mani restano fuori dal torace; con l'ordine inverso i piedi scivolano circa 10 volte di più e le mani entrano nel torace (3 sequenze di 3 speaker).
- La posizione della radice (`Hips`) si sposta: in una sequenza di scott (2:79) il bacino si sposta su circa 160 unità avanti e indietro (lo speaker cammina), in una di wayne (1:50) su circa 30 unità.
- Unità: probabilmente centimetri. Nel sistema del mondo, con il pavimento a 0, il giunto `Head` sta a circa 168 unità (solomon), plausibile per un'altezza in cm: è un'inferenza.
- 46 giunti sono dita. **15 giunti hanno rotazione costante in tutta la sequenza** (i canali variano meno di 0,001°, solo arrotondamento): `HeadEnd`, le 10 punte delle dita (`…Thumb4`, `…Index4`, `…Middle4`, `…Ring4`, `…Pinky4`), `LeftForeFoot`, `RightForeFoot`, `LeftToeBaseEnd`, `RightToeBaseEnd` (la v2 ne contava 14).

**`.csv`:** una riga `label,start,end,duration,code`, per esempio `05_surprise,0.0,57.0,57.0,5`.

**`.TextGrid`:** formato Praat, livelli `words` e `phones`.

**`.txt` (gesti):** tipo, inizio, fine, durata, punteggio, eventuale parola chiave. Tipi `01_beat_align`, `02`–`04` deittici, `05`–`07` iconici, `08`–`10` metaforici, poi `habit`, `need_cut`, `00_nogesture`.

**`.json` (viso):** `{"names": [...], "frames": [...]}`, 51 blendshape ARKit (senza `tongueOut`), circa 60 fps, campo `rotation` vuoto, pesi tra 0 e 1.
- **Sinistro e destro di occhi e sopracciglia sono praticamente identici fotogramma per fotogramma** (correlazione 1,000, differenza massima ≤ 0,006 su tre sequenze; `eyeBlink` identico nel 48–100% dei fotogrammi). Unirli è corretto; non sono due misure indipendenti. Bocca e guance invece differiscono un po' (correlazione 0,93–0,99).
- Il segnale del viso è liscio: il movimento calcolato a 60 fps è solo 1,04–1,12 volte quello a 15 fps. Il tremolio non è un problema per il viso (a differenza del corpo).

**`.wav`:** mono, 16 kHz; 772 su 780 in PCM 16 bit, 8 in float 32 bit.

## 5. Metriche e pipeline di preprocessing (versione 3)

**Corpo (`preprocess_beat_all.py`, per ogni BVH)**

1. Leggere HIERARCHY e movimento; rotazioni locali come prodotto di rotazioni elementari nell'ordine dei canali.
2. Cinematica diretta: `G_j = G_padre · R_j`, `P_j = P_padre + G_padre · offset_j`.
3. **Sistema di riferimento della posizione:**
   - parte superiore (testa, tronco, clavicole, spalle, gomiti, polsi, dita): **sistema del bacino** (`G_Hips^T · (P − P_Hips)`), cioè il gesto senza gli spostamenti del corpo intero;
   - **bacino** (`Hips`) e **gambe: sistema del mondo**, cioè spostamenti, oscillazioni del peso, passi.
   Motivo (verificato): nel sistema del bacino le gambe si muovevano da 3 a 5 volte più che nel mondo (rapporto mondo/bacino 0,20–0,34 nel neutro). Si misurava il bacino che si muove sopra i piedi fermi, non le gambe. Il sistema del bacino elimina anche l'oscillazione del corpo intero (il tronco nel mondo si muove da 2 a 7 volte di più): il nuovo gruppo bacino la recupera.
4. **Velocità su un passo di 4 fotogrammi (1/30 s)**, non tra fotogrammi consecutivi:
   - velocità di posizione = distanza tra le posizioni a `t` e `t+4` × 30;
   - velocità angolare locale = angolo tra le rotazioni locali a `t` e `t+4` × 30.
   Motivo (verificato sulle 780 sequenze): a 120 Hz il tremolio della cattura pesava nella mediana tra il 2% e il 38% per testa, tronco, clavicole, spalle e gambe (speaker 8, 11, 21 e 1 i più colpiti), fino al 9% per polsi e dita; nella velocità angolare delle dita tra il 20% e il 33%. Il tremolio aggiunge un livello fisso: avvicina i rapporti a ×1, di più nelle parti che si muovono poco e in modo diverso per speaker.
5. Normalizzazione: velocità di posizione divisa per la lunghezza dell'arto superiore destro (`pos_norm_*`, "lunghezze d'arto al secondo"). **Nei rapporti con il neutro dello stesso speaker la normalizzazione si semplifica:** serve solo a confrontare livelli assoluti tra speaker.
6. Statistica principale: la **mediana** nel tempo per giunto (`pos_norm_median`), poi media sui giunti del gruppo. Ci sono anche medie e 90° percentili per giunto. Le mani si muovono tra il 37% (nidal) e l'89% (scott) del tempo: per nidal la mediana dei polsi descrive le mani quasi a riposo. Le conclusioni principali non cambiano con media o 90° percentile (verificato, sezione 7).
7. **Valori non definiti (NaN), esclusi dalle medie di gruppo:** posizione di `Spine` (figlio diretto del bacino misurato nel suo sistema: costante per costruzione); velocità angolare dei 15 giunti con rotazione costante. Nella v2 contavano come zero: i rapporti non cambiano, ma i livelli assoluti erano diluiti.
8. Segnalazioni (invariate): fotogrammi con velocità angolare **tra fotogrammi consecutivi** sopra 2000°/s (solo contati), picco massimo e suo giunto (anch'essi tra fotogrammi consecutivi), BVH con meno righe del dichiarato, incoerenze di durata.

**Gruppi di giunti (id nei dati → etichetta nell'interfaccia)**

I gruppi sono nomi di **giunti**, non di segmenti.

| Id nei dati | Etichetta | Giunti | Sistema |
| --- | --- | --- | --- |
| testa | testa | `Neck`, `Neck1`, `Head`, `HeadEnd` | bacino |
| tronco | tronco | `Spine`, `Spine1`, `Spine2`, `Spine3` (posizione: `Spine` escluso) | bacino |
| spalle | **clavicole** (base del collo) | `RightShoulder`, `LeftShoulder` | bacino |
| braccia | **spalle** (attacco del braccio) | `RightArm`, `LeftArm` | bacino |
| avambracci | **gomiti** | `RightForeArm`, `LeftForeArm` | bacino |
| polsi | polsi (mano) | `RightHand`, `LeftHand` | bacino |
| dita | dita | 46 giunti `*Hand*` (esclusi i polsi) | bacino |
| **bacino** (nuovo) | bacino | `Hips` | **mondo** |
| gambe | gambe | 12 giunti (`UpLeg`, `Leg`, `Foot`, `ForeFoot`, `ToeBase`, `ToeBaseEnd`) | **mondo** |

Nella v2 `Hips` era nel tronco; la sua velocità di posizione era NaN e la sua velocità angolare (rotazione del bacino nel mondo) entrava nel tronco.

**Limiti delle metriche (da dichiarare nel report)**

- I gruppi **non sono misure indipendenti**: deviazioni dentro la stessa cella correlate (verificato, v3): testa e clavicole/spalle 0,95, polsi e dita 0,98, bacino e gambe 0,88, testa e bacino 0,80, testa e gambe 0,80, testa e polsi 0,50.
- Bacino e gambe nel mondo includono il camminare: scott e solomon si spostano molto (velocità media del bacino nel neutro 16,4 e 13,3 unità/s contro 2,2–8,9 degli altri). Per loro bacino e gambe misurano soprattutto quanto camminano.
- Per la velocità di posizione la scala è la lunghezza del solo braccio destro.

**Viso (`extract_beat_extra.py faceaudit` ed `export`, invariato nella v3)**

- `face_by_blendshape.csv`: per sequenza e blendshape: media, deviazione standard, 5° e 95° percentile, massimo, movimento (`motion` = media di |Δpeso|/Δt).
- **35 unità:** sinistro e destro uniti (media) se la correlazione tra le medie delle sequenze è ≥ 0,9 (16 coppie); 4 coppie separate (`eyeLookIn`, `eyeLookOut`, `jawLeft`/`jawRight`, `mouthLeft`/`mouthRight`, correlazioni negative); 11 blendshape singoli. La correlazione è calcolata su tutte le sequenze insieme; dentro ogni speaker dà le stesse decisioni (verificato).
- **Tre metriche per unità:** `bs_mean` (peso medio), `bs_std` (variabilità nel tempo), `bs_motion` (movimento).
- **Base ≈ 0:** se la media del neutro è sotto 0,02 (`bs_mean`), 0,01 (`bs_std`), 0,02 (`bs_motion`) il rapporto non è calcolato (994 celle emotive su 7350, 13,5%). Soglie arbitrarie. **Provato ad alzarle** (0,03 / 0,05): si escludono fino al 38% delle celle e i rapporti estremi calano poco (95° percentile di |log2| da 1,18 a 0,94): tenute le soglie attuali.
- **Viso quasi fermo:** 5 sequenze neutre (7:28, 7:31, 21:59, 21:62, 21:64) escluse dalle celle del viso.

**Riferimenti per i rapporti (nel JSON e nella pagina)**

- **Neutro, tutte le 24** (predefinito): rapporto = media dei valori delle sequenze dell'emozione / media dei valori delle sequenze neutre dello stesso speaker, gruppo e metrica. Fascia del neutro = [minimo, massimo] delle neutre.
- **Neutro, solo le ultime** (seq ≥ 43, 8–9 per speaker): calcolato nella pagina (`reference.js`).
- **Altre emozioni (nuovo nella v3, campi `other_mean`, `ratio_other`):** media dell'emozione / media delle medie delle altre 6 emozioni dello stesso speaker (ogni emozione con lo stesso peso). Le emozioni sono registrate tutte dopo il blocco neutro: questo confronto toglie l'effetto di blocco e mostra cosa è specifico di un'emozione. Non ancora usato nella pagina.

## 6. Script, comandi e stato dei dati

**Tre script (in `project\provaFile2`)**

| Script | Cosa fa |
| --- | --- |
| `preprocess_beat_all.py` | Scopre i file su Hugging Face, scarica, elabora il corpo, scrive i CSV. **Modificato nella v3** (metriche, gruppi, opzione `--jobs`) |
| `extract_beat_extra.py` | Sottocomandi `face`, `faceaudit`, `export`, `timeline`. **Modificato nella v3** (confronto con le altre emozioni nell'export; timeline con le stesse metriche, viso in 35 unità, scheletro nel mondo) |
| `verify_beat.py` | Ricalcolo indipendente (scipy) di corpo e viso dai file grezzi. **Aggiornato alle definizioni v3** |

**`preprocess_beat_all.py`:** elenca i file con `list_repo_files` (salva `listing.json`), legge l'emozione di ogni sequenza dal suo csv, prende al massimo `--per-emotion` sequenze per emozione (equidistanti nel blocco), scarica in parallelo (`--workers`), elabora ogni sequenza in try/except. Opzioni: `--speakers`, `--emotions`, `--per-emotion`, `--extras` (wav e json), `--delete-bvh` (da **non** usare), `--skip-download` (riusa `out_all\listing.json` e i file già scaricati), **`--jobs N`** (nuovo: N processi in parallelo, circa 1 GB di memoria ciascuno; con 12 processi la memoria non è bastata, con 4 la corsa completa delle 780 sequenze è durata circa 3 minuti). Scrive sempre in `<root>\out_all`.

**`extract_beat_extra.py`** (tutti con `--root C:\dati\beat`):

| Comando | Output in `out_all` | Note |
| --- | --- | --- |
| `face` | `face_by_group.csv` | 6 gruppi per prefisso (misura debole, tenuta per compatibilità) |
| `faceaudit` | `face_by_blendshape.csv` | Statistiche per sequenza e blendshape (39.780 righe) |
| `export` | `d3_summary.json` | JSON per D3 (Appendice A). Opzioni `--doubtful 8`, `--label-doubtful 9:1`, `--keep-face-static`, `--merge-lr-corr 0.9` |
| `timeline --seqs 1:79,1:50` | `timeline_<stem>.json` | Va lanciato **dopo** `export` (legge le unità del viso). Opzioni `--dt 0.1`, `--skel-fps 30`, `--download` (non testato) |

**`verify_beat.py`:** `python verify_beat.py --root C:\dati\beat [--sample 120] [--only 8:55]`; scrive `verification_report.txt` e `verification_details.csv`.

**Sequenza di comandi per rifare tutto (dalla cartella `provaFile2`)**

Prima rinominare `C:\dati\beat\out_all` e creare una `out_all` nuova con dentro una copia di `listing.json`. Poi:

```
python preprocess_beat_all.py --root C:\dati\beat --emotions 0,1,2,3,4,5,6,7 --per-emotion 24 --extras --skip-download --jobs 4
python extract_beat_extra.py face --root C:\dati\beat
python extract_beat_extra.py faceaudit --root C:\dati\beat
python extract_beat_extra.py export --root C:\dati\beat
python extract_beat_extra.py timeline --root C:\dati\beat --seqs 1:79,1:50,3:78,3:39
python verify_beat.py --root C:\dati\beat --sample 120
```

Poi copiare `out_all\d3_summary.json` in `project\codeSite`.

**Storia delle corse**

1. 300 sequenze (4 emozioni, 8 neutri): base della v1.
2. 619 sequenze, 8 emozioni, 8 neutri: `out_all_8neutri`.
3. 780 sequenze, 24 neutri, metriche v2: `out_all_v2` (base della v2 del documento).
4. **780 sequenze, metriche v3** (22 ottobre): `out_all`, corrente. Stesse 780 sequenze della corsa 3 (verificato); nei CSV sono uguali alla v2 tutte le colonne che non dipendono dalle velocità (emozione, durate, frame letti, frame sospetti, picco, segnalazioni).

**File in `out_all` (corsa v3):** `report.txt`, `log_preprocess.txt`, `sequences.csv` (780 righe), `activity_by_group.csv` (7020 righe = 780 × 9), `activity_by_joint.csv` (58.500 righe, con la nuova colonna `frame` = bacino/mondo), `face_by_group.csv`, `face_by_blendshape.csv`, `d3_summary.json` (6,0 MB, 9840 celle), `listing.json`, `verification_report.txt`, `verification_details.csv`, 4 `timeline_*.json` (2,0–2,6 MB), `skeleton_check_1_wayne_0_1_1.png`.

## 7. Verifiche eseguite

**Revisione completa del 22 ottobre (prima delle modifiche v3)**

- Ordine delle rotazioni: verificato sui dati fisici (sezione 4). Prima era "verificato" solo dal confronto tra due script che facevano la stessa ipotesi.
- Ricalcolo indipendente (numpy, codice nuovo) di tutte le 780 sequenze con le metriche v2: `pos_norm_median` riprodotto (scarto massimo 8·10⁻⁵); rapporti del JSON sul corpo: 640 celle su 640 uguali.
- Nessun file BVH o JSON duplicato; nessuna riga del corpo identica tra sequenze.
- Selezione delle sequenze uguale a `listing.json`; etichette fuori blocco solo 9:1 e 11:118.
- Robustezza dei risultati principali a cinque varianti (velocità a 120 Hz e a 30 Hz, media, 90° percentile, sistema del mondo): felicità ×1,21–1,43, tristezza ×0,69–0,89, sorpresa in aumento tranne le mani, paura con mani relativamente ferme (×0,84–0,92, 1–3 speaker su 10 sopra 1). **Non robusto:** "in tristezza testa e tronco relativamente più attivi (9/10)", che scende a 5–7 su 10 a 30 Hz, con la media o con il 90° percentile. È un effetto del tremolio: ritirato.
- Viso: ricalcolato il test a permutazione (permutazione congiunta delle etichette delle sequenze dentro ogni speaker, 1000 ripetizioni). La soglia di circa 0,22 della v2 si ritrova solo tenendo le misure valide per almeno 8 speaker (83 su 105); con tutte le 105 la soglia sale a 0,375, perché pesano le misure con pochi speaker.

**Dopo le modifiche (corsa v3)**

- `verify_beat.py` aggiornato e lanciato su 120 sequenze equidistanti: 0 sequenze oltre la tolleranza per corpo e viso; scarto massimo 5·10⁻⁵ (corpo) e 5·10⁻⁶ (viso); frame sospetti e giunto del picco uguali in 120 casi su 120; etichette uguali; una sola firma dei canali; 0 segnalazioni.
- Secondo ricalcolo indipendente (numpy) su **tutte** le 780 sequenze per la velocità di posizione: parte superiore, gambe e tronco uguali (scarto massimo 8·10⁻⁵).
- `d3_summary.json`: `ratio_other` del corpo ricalcolato con pandas: 630 celle su 630 uguali.
- Timeline: per le 4 sequenze il riepilogo per gruppo è uguale al CSV (scarto 0), tutte le serie hanno la lunghezza giusta, 35 unità del viso, scheletro con i piedi a 1–3,5 unità dal pavimento (mediana).
- Pagina: aperta nel browser con i nuovi dati, nessun errore; 63 celle nella matrice (7 × 9), 70 nella griglia, 74 ossa; i valori della matrice coincidono con il calcolo Python (per esempio paura, polsi, relativo: ×0,91, 1/10).

**Non verificato**

- Aspetto grafico reale con i nuovi dati (solo uno screenshot del tema scuro), simulazione per daltonici.
- Il comando `timeline --download`.
- Le 660 sequenze non comprese nel campione di `verify_beat.py` per la velocità angolare e il viso (la posizione invece è stata ricalcolata per tutte).

## 8. Risultati (corsa v3: 10 speaker, 8 emozioni, 780 sequenze)

I valori esatti per cella sono in `d3_summary.json`. Con 6–9 sequenze per emozione i numeri sono indicativi, non statistiche forti. I numeri sono stati ricalcolati il 22 ottobre dai file della corsa v3.

**Risultato principale (verificato):** la stessa emozione produce comportamenti motori molto diversi tra gli attori, e i livelli di base sono molto diversi (nel neutro scott si muove 2,2–4,7 volte la mediana degli speaker, solomon fino a 4,1 nel bacino, nidal 0,46–0,85): si confronta sempre con lo stesso speaker.

**Corpo, matrice (`pos_norm_median`, mediana tra 10 speaker del rapporto con il neutro, riferimento "tutte"; tra parentesi gli speaker sopra ×1)**

| Emozione | testa | tronco | polsi | dita | bacino | gambe |
| --- | --- | --- | --- | --- | --- | --- |
| felicità | ×1,30 (8) | ×1,35 (8) | ×1,36 (9) | ×1,34 (9) | ×1,36 (8) | ×1,41 (8) |
| rabbia | ×1,01 (6) | ×1,02 (6) | ×1,14 (8) | ×1,10 (7) | ×0,86 (3) | ×0,88 (3) |
| tristezza | ×0,77 (2) | ×0,75 (2) | ×0,83 (0) | ×0,83 (0) | ×0,71 (2) | ×0,69 (2) |
| disprezzo | ×0,97 (4) | ×0,97 (5) | ×0,90 (4) | ×0,91 (4) | ×1,00 (5) | ×0,92 (3) |
| sorpresa | ×1,22 (6) | ×1,27 (6) | ×1,04 (6) | ×1,04 (6) | ×1,21 (6) | ×1,23 (6) |
| paura | ×1,12 (6) | ×1,11 (6) | ×0,94 (3) | ×0,88 (3) | ×1,24 (7) | ×1,17 (7) |
| disgusto | ×1,10 (6) | ×1,06 (6) | ×0,95 (4) | ×0,95 (4) | ×0,93 (4) | ×0,94 (4) |

- Rispetto alla v2 la tristezza è più netta (prima ×0,78–0,84, ora ×0,69–0,83): il tremolio attenuava l'effetto. Le altre righe cambiano di pochi punti.
- Clavicole, spalle e gomiti seguono testa e tronco (per esempio felicità ×1,32, ×1,31, ×1,34).
- In assoluto ogni riga è quasi uniforme (felicità circa +35% in tutto il corpo, tristezza circa −24%): è soprattutto un'energia globale.
- Rabbia: mani più attive (polsi ×1,14, 8/10) ma bacino e gambe meno (×0,86–0,88): in rabbia ci si sposta meno e si gesticola di più (ipotesi sul significato; i numeri sono verificati).

**Relativo al movimento globale** (gruppo / media geometrica dei gruppi della stessa cella, poi mediana tra speaker)

- **Paura** (risultato più solido): mani relativamente ferme e parte alta relativamente più attiva. Con il globale sui 7 gruppi della parte superiore: polsi ×0,92 (1/10), dita ×0,90 (2/10), braccia ×1,07 (10/10), tronco ×1,07 (9/10). Con il riferimento "ultime": polsi ×0,85 (2/10), dita ×0,84 (2/10). Regge anche con media e 90° percentile. Non si sa se sia un effetto vero o della catena cinematica (ipotesi).
- **Sorpresa:** dita ×0,89–0,91 (2/10). **Rabbia:** polsi ×1,10–1,13 (7–8/10).
- **Tristezza:** con il globale sulla parte superiore tutti i gruppi stanno tra ×0,95 e ×1,02. Nessun effetto relativo: il risultato della v2 è ritirato.
- **Composizione del globale:** calcolato su tutti i 9 gruppi (compresi bacino e gambe, misurati nel mondo), in tristezza la parte superiore risulterebbe "relativamente" sopra 1 (spalle 10/10) solo perché bacino e gambe calano di più: un effetto del calcolo, non un risultato. Per questo (decisione del 22 ottobre) la pagina calcola il globale sui soli 7 gruppi del gesto e mostra bacino e gambe a parte.

**Confronto con le altre emozioni (nuovo, `ratio_other`; corpo)** (misure con al massimo 1 speaker su 10 in direzione opposta)

- Felicità: tutto più alto, per esempio gambe e bacino ×1,33 (10/10), polsi ×1,31 (9/10); velocità angolare dei gomiti ×1,40.
- Tristezza: tutto più basso, per esempio gomiti ×0,65 (0/10), dita ×0,66, polsi ×0,67, bacino ×0,68.
- Paura: dita ×0,85 (0/10), polsi ×0,86 (1/10). Rabbia: polsi ×1,15 (9/10).
- Disprezzo, sorpresa, disgusto: nessun gruppo coerente rispetto alle altre emozioni.

**Sequenze fuori dalla fascia del neutro** (corpo, media su speaker e gruppi; per caso con 24 neutri ci si aspetta circa 0,08 = 2/(n+1), assumendo sequenze scambiabili): felicità 0,40, tristezza 0,39, sorpresa 0,35, rabbia 0,33, paura 0,29, disgusto 0,27, disprezzo 0,14.

**Riferimento "ultime" vs "tutte" (corpo, 630 celle):** il rapporto cambia in mediana del 6,7% (90° percentile 14,8%, massimo 83,5%, quasi sempre in bacino e gambe); 35 celle (6%) cambiano lato rispetto a ×1. Celle fragili (togliendo una sola sequenza, emotiva o neutra, il rapporto attraversa ×1): 41 su 630. Regola per il report: i risultati che reggono con entrambi i riferimenti e con il confronto con le altre emozioni sono i più solidi; valori tra ×0,85 e ×1,15 non vanno interpretati.

**Rapporti estremi** (≥ ×2 o ≤ ×0,5): 54 celle su 630 (45 con il riferimento "ultime"), soprattutto bacino (20) e gambe (10), cioè i gruppi nel mondo, che includono il camminare; per speaker: solomon 16, ayana 11, wayne 10, lawrence 7, nidal 6. Nella v2 erano 15 su 560: l'aumento viene dai nuovi gruppi nel mondo.

**Viso**

- **Rispetto al neutro le differenze sono generali** (verificato): in ogni emozione tra il 20% e il 29% delle sequenze cade fuori dalla fascia del neutro su *tutte* le 105 misure (per caso 8%). Tra le 83 misure valide per almeno 8 speaker, da 29 (tristezza) a 52 (disgusto) superano la soglia del test a permutazione (circa 0,22). Esempio: `eyeBlink` (peso medio) è ×1,5–3,0 rispetto al neutro in tutte le emozioni, ma ×0,65–1,54 rispetto alle altre emozioni. Ipotesi: effetto di blocco (il neutro è registrato prima e separatamente), come per il corpo.
- **Rispetto alle altre emozioni** (mediana tra speaker; tra parentesi quanti speaker sopra ×1; misure con almeno 8 speaker e al massimo 1 in direzione opposta):
  - felicità: `mouthSmile` peso ×1,47 (9/10), `cheekSquint` movimento ×1,36 (9/10), peso ×1,24;
  - rabbia: `jawOpen` movimento ×1,21 (10/10), `mouthRollLower` movimento ×1,26 (10/10), `jawForward` movimento ×1,17;
  - tristezza: movimento di mascella, naso, guance e bocca più basso (per esempio `jawLeft` ×0,59, `noseSneer` ×0,62, `cheekSquint` e `mouthUpperUp` ×0,63; 0 speaker su 10 sopra ×1);
  - disgusto: `browDown` movimento ×1,57 (9/9), `noseSneer` movimento ×1,30 (9/10), `mouthUpperUp` movimento ×1,21, `browOuterUp` peso ×0,54;
  - paura: `browDown` peso ×0,59 (1/8);
  - disprezzo e sorpresa: effetti piccoli (×0,88–1,23).
  Le associazioni (sorriso e guance con la felicità, naso e sopracciglia abbassate con il disgusto) sono plausibili, ma non sono verificate come effetto dell'emozione (ipotesi).
- Misure della v2 riviste: `mouthUpperUp` (movimento) rispetto al neutro era ×1,59 nel disgusto ma anche ×1,25–1,34 in felicità, rabbia e disprezzo; rispetto alle altre emozioni resta specifico del disgusto (×1,21). `cheekSquint` (peso) resta specifico della felicità con entrambi i riferimenti (×1,36 e ×1,24).

**Effetto di sessione e sequenza 1 (verificato, causa ipotesi)**

- **Deriva nel neutro** (Spearman tra numero di sequenza e valore, mediana tra speaker): tronco −0,35 (6 speaker su 10 con |ρ| > 0,4), clavicole −0,28, bacino −0,27, testa −0,25, gambe −0,24, spalle −0,22; gomiti, polsi e dita circa 0. Senza la seq 1: tronco −0,28, testa −0,17, gambe −0,21. La deriva resta togliendo il tremolio: è movimento vero della postura (ipotesi: stanchezza o abitudine).
- **Seq 1 del neutro** più attiva delle altre in 8 speaker su 8 per la testa (×1,34), 6 su 8 per bacino (×1,21), gambe (×1,17) e polsi (×1,10). Pesa 1/24: resta nei dati.
- **Solomon:** neutro delle spalle (giunto `Arm`) da 0,118 (seq 1) a 0,068 in media nelle seq 50–64, ρ = −0,71. Rapporto medio sul corpo: 0,61 con "tutte", 0,68 con "ultime". **Ayana:** 1,46 e 1,37. Una parte del "cala in tutte le emozioni" di solomon è deriva, non tutta.

**Speaker 8 (catherine)**

- Velocità angolare nel neutro (v3): il 64% dei suoi giunti supera il doppio della mediana degli altri speaker (gli altri 0–16%); valore mediano ×2,57; dita da ×2,1 a ×3,9. **Togliere il tremolio non ha ridotto il problema** (nella v2: 51%, ×2,14): il suo eccesso non è ad alta frequenza (ipotesi: rumore lento nelle rotazioni oppure movimento vero).
- Velocità di posizione nel neutro rispetto agli altri: tronco ×0,56, dita ×1,50.
- Senza speaker 8 le mediane tra speaker cambiano al massimo di 0,09; le conclusioni forti restano.

**Altre osservazioni (verificato)**

- **Mano dominante?** Nel neutro 7 speaker su 10 muovono di più il polso destro (da ×1,09 a ×1,88) e 3 il sinistro (sophie 0,84, miranda 0,84, nidal 0,56). Compatibile con la mano dominante: non verificato.
- **Sequenze anomale** (|z robusto| > 3,5 rispetto alla stessa cella, 2,5% dei valori): anomale in almeno 5 gruppi su 9: 4:92 (9 gruppi), 21:100 (8), 8:59 (7), 8:84, 11:102 (6), 2:37, 2:45, 9:1, 9:111, 11:1, 11:86 (5). Da guardare una per una.

## 9. Anomalie e qualità dei dati (invariate nella v3)

- **Segnalazioni:** 517 sequenze su 780 hanno almeno una segnalazione (quasi tutte fotogrammi con velocità angolare sopra 2000°/s, di solito 1–13, sulle dita).
- **Fotogrammi sospetti per speaker (media per sequenza):** 8: 64,8; 21: 8,0; 4: 3,8; 3: 3,4; 1: 2,9; 9: 1,8; 11: 1,4; 2: 1,2; 6: 0,8; 7: 0,5; massimo 197. Speaker 8 resta "qualità dubbia" (⚠, solo metriche del corpo).
- **BVH con meno righe del dichiarato:** 48 sequenze (20 con più di 100 fotogrammi persi, massimo 454), quasi tutte sui numeri di fine blocco (1, 64, 72, 80, 86, 94, 102, 110, 118) più seq 48 in 7 speaker e pochi altri casi. Non si sa se i fotogrammi mancano all'inizio, alla fine o nel mezzo. Restano nei dati con il flag `truncated` (■ nella griglia); da non usare per la timeline.
- **Sequenza 9:1** (etichetta happiness): esclusa dalle celle, presente nel JSON (✕). **11:118** (neutra, ultima della sessione): inclusa nel neutro di nidal; pesa 1/24.
- **Viso quasi fermo:** 5 sequenze neutre escluse dalle celle del viso. Speaker 11: naso quasi fermo in molte sequenze, rapporti sul naso instabili.

## 10. Fatti verificati, ipotesi e limiti

**Verificato**

- Struttura dei file, 75 giunti, 120 fps, 46 dita, 51 blendshape, ordine dei canali uguale in tutti i file.
- Ordine di composizione delle rotazioni (piedi fermi, mani fuori dal torace).
- Calcolo dei CSV (due implementazioni indipendenti), del JSON e dei confronti con il neutro e con le altre emozioni.
- Stesso testo per lo stesso numero di sequenza; ritmo del parlato simile tra emozioni.
- I numeri della sezione 8 (ricalcolati il 22 ottobre dai file della corsa v3) e le anomalie della sezione 9.

**Ipotesi**

- Rumore di tracciamento di speaker 8 (non ad alta frequenza) e fotogrammi sopra 2000°/s sulle dita.
- BVH troncati tagliati in fondo; 9:1 e 11:118 numerati in modo anomalo.
- Deriva nel neutro e seq 1 più attiva come effetti di sessione; differenze generali del viso rispetto al neutro come effetto di blocco.
- Mani relativamente ferme nella paura: effetto vero o della catena cinematica.
- Mano dominante; unità BVH in centimetri.
- Associazioni tra blendshape ed emozioni (sezione 8).

**Non verificato / sconosciuto**

- Che il numero di sequenza coincida con l'ordine di registrazione; che le emozioni siano recitate a blocchi fissi; speaker da 1 ora e altre lingue; che le annotazioni dei gesti siano confrontabili tra speaker.

**Limiti del progetto**

- 10 speaker su 30; 6–9 sequenze per emozione; neutro registrato in un blocco separato; testi diversi tra emozione e neutro (uguali tra speaker): le differenze **non provano** che la causa sia l'emozione. Le metriche misurano quantità di movimento, non il significato dei gesti.
- "Variabilità tra attori" è un'osservazione su questo campione, non una legge generale.

## 11. Visualizzazione: stato e cosa cambia con la v3

**Struttura della pagina (`project\codeSite`)**

```
codeSite/
  index.html         markup (menu, contenitori, note); carica D3 7.8.5 da cdnjs e gli script
  style.css          stili e variabili colore (tema chiaro e scuro)
  d3_summary.json    dati (copia di out_all, corsa v3 dal 22 ottobre; contiene anche meta.body_world_groups)
  js/
    reference.js     adaptCell(): rapporto, fascia e trattini per il riferimento scelto ("all", "late", "other")
    matrix_calc.js   computeMatrix(): numeri delle matrici del corpo e del viso (senza disegno)
    pose.js          BEAT_POSE: posa media dello scheletro (1_wayne_0_50_50, sistema del bacino)
    silhouette.js    drawSilhouette(): scheletro colorato per gruppo
    main.js          carica i dati, griglia, matrice del corpo, silhouette, matrice del viso, menu, tooltip
```

`index.html` include i file locali con un numero di versione (per esempio `js/main.js?v=6`): **va aumentato a ogni modifica del codice**, altrimenti il browser usa la copia vecchia in cache (è successo durante le prove). Copia della pagina prima delle modifiche del 22 ottobre: `C:\Users\frste\AppData\Local\Temp\claude\C--Users-frste-OneDrive-Documenti-EP-DV\5fa35e52-e244-43cf-9779-57a193ec8063\scratchpad\codeSite_backup_prima_della_vista_v3` (cartella temporanea della sessione: se serve, copiarla altrove).

**Le viste (stato al 22 ottobre)**

- **Riferimento** (`#ref`, in alto, vale per matrice del corpo, silhouette e griglia): neutro tutte (predefinito), neutro ultime (seq ≥ 43), altre emozioni dello stesso speaker.
- **Matrice del corpo** (`#msvg`): 7 emozioni × 9 gruppi in **due blocchi** con intestazione: *gesto* (7 gruppi nel sistema del bacino) e *spostamento del corpo* (bacino e gambe nel mondo). Modalità "relativo al globale" (predefinita): ogni gruppo del gesto diviso per la media geometrica dei **7 gruppi del gesto**; bacino e gambe restano sempre come rapporto con il riferimento. Cella = mediana tra speaker, "k/n sopra ×1", bordo spesso se almeno il 90% (o al massimo il 10%) degli speaker è sopra ×1; colore pieno a |log2| = 0,2 (relativo) o 0,5 (rapporto). Clic: la griglia passa al gruppo e la silhouette all'emozione.
- **Silhouette** (`#ssvg`): come prima, più un cerchio sul bacino (giunto `Hips`, all'altezza delle anche); elenco a sinistra con 9 gruppi, "(nel mondo)" per bacino e gambe.
- **Matrice del viso** (`#fsvg`, nuova): 7 emozioni × 35 unità raggruppate per zona (sopracciglia, guance, occhi, mascella, bocca, naso), etichette ruotate; menu propri per la misura (peso medio, variabilità, movimento; predefinito movimento) e per il confronto (**altre emozioni** predefinito, neutro tutte, neutro ultime). Cella = mediana tra speaker del rapporto; colore pieno a |log2| = 0,6 (×1,5); bordo spesso se almeno il 90% (o al massimo il 10%) degli speaker va nella stessa direzione, con almeno 8 speaker; grigio se il rapporto è calcolabile per meno di 5 speaker. Numeri solo nel tooltip (35 colonne). Clic: la griglia passa a quell'unità e il menu del riferimento in alto si allinea a quello della matrice del viso.
- **Griglia speaker × emozione** (`#svg`): come nella v2; la fascia grigia è ora la **fascia del riferimento** (con il neutro: min–max delle sequenze neutre; con le altre emozioni: min–max delle loro medie, più **6 trattini** sotto la fascia, uno per ogni altra emozione); pallino pieno = fuori dalla fascia del riferimento; il tooltip elenca le medie delle altre emozioni.

**Verifica della pagina (22 ottobre, nel browser):** nessun errore in console; matrice 7 × 9, matrice del viso 7 × 35, griglia 70 celle (420 trattini con "altre emozioni"); valori uguali al calcolo Python, per esempio paura relativo: polsi ×0,92 (1/10), dita ×0,90, spalle ×1,07 (10/10), bacino ×1,24, gambe ×1,17; viso con le altre emozioni: felicità `mouthSmile` peso ×1,48 (9/10), disgusto `browDown` movimento ×1,57 (9/9), rabbia `jawOpen` movimento ×1,21 (10/10). La pagina usa la mediana dei rapporti, la sezione 8 per il viso la mediana dei log2: con un numero pari di speaker possono differire di 0,01. Aspetto controllato con screenshot nel tema scuro; tema chiaro e daltonismo non ancora.

**Come il preprocessing condiziona la visualizzazione**

- Ogni valore è un rapporto con un riferimento dello stesso speaker: scale log2 centrate su ×1 e divergenti; il riferimento (neutro tutte, neutro ultime, altre emozioni) va mostrato e scelto esplicitamente.
- Con 6–9 sequenze per cella vanno mostrati i singoli punti e n, non solo medie; la fascia del neutro è la codifica dell'incertezza; valori tra ×0,85 e ×1,15 non vanno enfatizzati.
- I gruppi sono correlati (sezione 5): 9 colonne non sono 9 informazioni indipendenti; bacino e gambe sono in un altro sistema di riferimento e vanno distinti visivamente.
- Le segnalazioni di qualità (speaker 8, troncate, etichette dubbie, viso fermo) vengono dal preprocessing e devono restare visibili.
- Le timeline sono a 10 Hz (serie) e 30 fps (scheletro): l'animazione deve usare lo stesso orologio.

**Viste ancora da costruire**

| Vista | Dati | Stato |
| --- | --- | --- |
| **Strip plot per numero di sequenza** (prossima, scelta dall'utente): valori per sequenza lungo 1–118, cioè l'ordine dei blocchi; deriva del neutro, seq 1, salto tra blocchi | `d3_summary.json` | Da progettare |
| Timeline di una sequenza (velocità per gruppo, parole, gesti, audio, viso) | `timeline_*.json` | **File rigenerati nella v3**, pronti |
| Animazione dello scheletro | `skeleton.xyz` dei `timeline_*.json` (ora nel mondo) | Da costruire |
| Collegamento completo tra viste | evento `beat:select` | Parziale |

**Timeline: sequenze generate** (non troncate, viso non fermo, al massimo 7 fotogrammi sospetti, non seq 1)

| Sequenza | Emozione | Durata | Parole | Segmenti di gesto | Peso |
| --- | --- | --- | --- | --- | --- |
| 1:79 (wayne) | rabbia | 52 s | 163 | 5 | 2,0 MB |
| 1:50 (wayne) | neutro | 66 s | 172 | 5 | 2,6 MB |
| 3:78 (solomon) | rabbia | 55 s | 142 | 26 | 2,1 MB |
| 3:39 (solomon) | neutro | 66 s | 169 | 27 | 2,5 MB |

Contrasto voluto: in rabbia wayne si muove più del proprio neutro e solomon meno (testa, v3: wayne 0,137 in 1:79 contro 0,059 nel neutro 1:50; solomon 0,052 in 3:78 contro 0,083 nel neutro 3:39; valori del riepilogo delle timeline).

**Regole di design:** nessuna scala arcobaleno, nessun grafico a torta; scala divergente centrata su 1 (log2); palette adatta ai daltonici (arancio/blu, da simulare); mostrare sempre le singole sequenze e n; segnare la qualità dubbia; il report spiega perché ogni vista e come è codificata l'incertezza.

## 12. Decisioni prese

| Tema | Decisione | Motivo |
| --- | --- | --- |
| Numero di neutri | 24 per speaker | Con 8 la fascia e la media del neutro erano troppo incerte |
| Riferimento | Neutro "tutte" predefinito; "ultime" e "altre emozioni" come controlli | Deriva di sessione ed effetto di blocco |
| **Passo delle velocità (v3)** | 4 fotogrammi (1/30 s) | Il tremolio pesava fino al 38% e creava un falso risultato |
| **Sistema di riferimento (v3)** | Parte superiore nel bacino; bacino e gambe nel mondo | Le "gambe" nel bacino misuravano il bacino |
| **Giunti fermi e `Spine` (v3)** | Esclusi dalle medie (NaN) | Erano zeri per costruzione |
| **Ordine delle rotazioni** | Canali nell'ordine del file, intrinseche | Verificato sui piedi e sulle mani |
| Speaker 8 | Tenuto, segnato ⚠ (solo corpo) | Conclusioni forti reggono senza di lui |
| Sequenza 9:1 | Esclusa dalle celle, presente con flag | Etichetta anomala |
| Seq 1 neutra, 11:118 | Tenute | Pesano 1/24; dichiarate nel report |
| Viso fermo (5 sequenze) | Escluse dalle celle del viso | Causa ignota |
| Metrica del corpo predefinita | `pos_norm_median` | Meno colpita dal rumore angolare di speaker 8 |
| Viso | 35 unità × 3 metriche | La media di gruppo era una misura debole |
| **Soglie "base ≈ 0" del viso** | Invariate (0,02 / 0,01 / 0,02) | Alzarle toglie molte celle e cambia poco (provato) |
| Colori | Arancio sopra 1, blu sotto, scala log2 | Divergente; daltonismo da verificare |
| Nomi dei gruppi | spalle → clavicole, braccia → spalle, avambracci → gomiti; nuovo "bacino" | I gruppi sono giunti |
| **Globale della modalità relativa (22 ottobre, utente)** | Media geometrica dei soli 7 gruppi del gesto | Bacino e gambe misurano un'altra cosa; con 9 gruppi la tristezza mostrava un falso effetto |
| **Bacino e gambe nella pagina (22 ottobre, utente)** | Blocco separato "spostamento del corpo (nel mondo)", sempre come rapporto | Non confondere gesto e spostamento |
| **Confronto con le altre emozioni (22 ottobre, utente)** | Terza opzione del riferimento per tutte le viste + nuova matrice del viso (predefinito "altre emozioni") | Rispetto al neutro il viso cambia quasi ovunque (effetto di blocco) |
| **Ordine dei lavori (22 ottobre, utente)** | Pagina sistemata → strip plot → timeline e scheletro → controllo del design | Lo strip plot costa poco e porta l'incertezza |

## 13. Prossimi passi e decisioni aperte

0. **Guida alle scelte di visualizzazione** (22 ottobre): pagina per il gruppo con il percorso dei dati, un esempio reale, le scelte possibili con il loro costo e un questionario (https://claude.ai/artifact/Q8S3cJhws81XSUsYvACSYY). Le risposte si salvano nel database della pagina, collezione `risposte` (un documento per persona); un nuovo assistente le legge con lo strumento dei dati dell'artifact. Il questionario chiede anche scadenza, formato e ore a testa.
1. Chiedere scadenza, formato di consegna e ore a testa.
2. Discussione sulla visualizzazione alla luce della v3: **fatta il 22 ottobre** (decisioni nella sezione 12), pagina aggiornata.
3. **Prima visualizzazione semplice (12 novembre, decisa dal gruppo): cartella `project/viz1`**, in inglese, si apre con doppio clic (i dati sono in `viz1/data/viz1_data.js`, generato da `provaFile2/export_viz1.py` a partire da `out_all/d3_summary.json`, da rilanciare dopo ogni `export`). Due schede:
   - *Body*: scheletro con 5 parti cliccabili (testa; tronco = tronco + clavicole; braccia = spalle + gomiti; mani = polsi + dita; gambe e bacino = bacino + gambe, nel mondo). Per la parte scelta, una riga per emozione e un punto per attore (rapporto con il proprio neutro; per le parti composte, media geometrica dei rapporti dei gruppi), fascia = metà centrale degli attori (25°–75° percentile), linea = attore mediano, testo "k of n actors above ×1". Al passaggio del mouse si segue un attore in tutte le righe; clic per fissarlo.
   - *Face*: viso con 6 zone cliccabili; per la zona, tabella emozioni × movimenti con nome (15 movimenti in tutto, ognuno una delle 35 unità: per esempio Smile = mouthSmile, Brows lowered = browDown; esclusi i cursori quasi sempre a zero) e sotto lo stesso grafico a punti per il movimento scelto. Menu: misura (intensità = peso medio / movimento) e riferimento (neutro / altre emozioni).
   - Emozioni selezionabili con caselle (tutte e 7 di default). Il tempo (scheletro animato) è rimandato, come il violin plot (con 10 attori si usano i punti).
   Scelte confermate dall'utente: 5 parti, movimenti con nome, neutro con interruttore per le altre emozioni, emozioni come righe dello stesso grafico.
   **Aggiornamento del 12 novembre (richiesta dell'utente: concentrarsi sullo scheletro).** `index.html` ora è solo il corpo:
   - *Menu "da videogioco"*: 7 schede, una per emozione, ognuna con uno scheletro animato da 6 s di una registrazione vera di wayne (stesso attore, stessa scala; registrazione con velocità del corpo vicina alla sua media per quell'emozione, finestra tipica: 66 felicità, 82 tristezza, 74 rabbia, 101 sorpresa, 108 paura, 113 disgusto, 93 disprezzo). Animazione a 15 pose/s con pulsante Play/Pause; con "riduci animazioni" del sistema parte ferma.
   - *Pagina dell'emozione*: scheletro con le 5 parti nel colore dell'emozione; due grafici a scelta: **Speed** (righe: neutro + emozioni scelte, velocità vera per attore, asse logaritmico comune; a destra mediana e "k of 10 faster than neutral") e **Ratio to neutral** (righe: emozioni scelte). "+ Add emotion" aggiunge righe a entrambi; passando il mouse si segue un attore, con una linea tratteggiata tra le sue righe.
   - *Colori delle emozioni* (validati con lo script dell'assistente, coppie vicine distinguibili anche per daltonici, in tema chiaro e scuro): felicità giallo, tristezza blu, rabbia arancio, sorpresa verde acqua, paura viola, disgusto verde, disprezzo rosa; neutro grigio. Ordine di visualizzazione fisso: felicità, tristezza, rabbia, sorpresa, paura, disgusto, disprezzo. Tre colori sono chiari su fondo bianco: il nome dell'emozione è sempre scritto accanto.
   - *Definizione cambiata*: per le parti composte il rapporto è ora velocità media dell'emozione / velocità media del neutro (media dei gruppi della parte), non più la media geometrica dei rapporti dei gruppi; così i due grafici coincidono. Differenze minime (mani in felicità resta ×1,35).
   - La prima versione con il viso è in `face.html` (script `js/face_main.js`, invariata).
   - **Il menu parte subito** (animazione automatica, richiesta del gruppo; pulsante Pause). **Catherine resta tratteggiata in tutte le parti** (decisione dell'utente). Verificato che il suo rumore, nelle velocità di posizione, pesa soprattutto sulle mani (nel neutro: mani ×1,49 rispetto alla mediana degli altri attori, le altre parti ×0,56–0,83), mentre i suoi rapporti con il neutro sono nella norma (quarta più vicina alla mediana).
   - **Attore più tipico** (distanza media dei suoi rapporti log2 dalla mediana su 5 parti × 7 emozioni): sophie 0,16, carla 0,19, scott 0,24, catherine 0,27, lawrence 0,28, miranda 0,29, wayne 0,45, ayana 0,50, nidal 0,56, solomon 0,83. Sophie ha anche il tracciamento più pulito. Il menu resta con wayne (scelta dell'utente: effetti più visibili).
   - **Vista "Over time" (12 novembre): "stesse parole, dieci corpi"** (terzo pulsante accanto a Speed e Ratio to neutral; un'emozione alla volta). Lo stesso numero di registrazione è lo stesso testo per tutti, quindi i 10 attori sono allineati sulle parole invece che sui secondi (fare la media secondo per secondo non avrebbe senso, perché ognuno gesticola in momenti diversi). Registrazioni scelte (tutti e 10 completi e con il testo più simile): felicità 71, rabbia 74, tristezza 83, disprezzo 91, sorpresa 96, paura 108, disgusto 113. Riferimento: la lettura di sophie; parole in comune con lei 77–100% per attore. Per ogni attore: velocità della parte ogni 0,1 s divisa per la sua velocità tipica nel neutro, letta sui tempi di sophie (interpolazione lineare tra le parole uguali), lisciata su circa 1 s; asse verticale logaritmico. Linea colorata = attore mediano, fascia = metà centrale degli attori (le linee grigie dei singoli attori sono state tolte su richiesta dell'utente: troppo confuse); l'attore seguito (default sophie; si cambia dal menu "Follow", disegnato in bianco) ha lo scheletro animato a sinistra con i suoi tempi, Play e clic sul grafico per spostarsi. Dati: `provaFile2/export_viz1_time.py` (circa 5 minuti) → `viz1/data/time/time_<emozione>.js` e 70 file `skel_<emozione>_<attore>.js` (11 MB in tutto, caricati solo quando servono). Le durate di lettura variano molto (nidal fino a 84 s contro 57 s di sophie): l'allineamento compensa. Limite: neutro ed emozioni hanno testi diversi, quindi il confronto con il neutro è solo di livello (la linea ×1).
   Limite noto del grafico Speed: le differenze tra attori (fino a 4 volte) sono più grandi dell'effetto delle emozioni, quindi le mediane delle righe possono andare in direzione diversa dal confronto attore per attore (per esempio gambe in rabbia: mediana 0,026 → 0,034, ma solo 3 attori su 10 più veloci del proprio neutro). Il testo a destra ("k of 10 faster than neutral") e l'evidenziazione dell'attore servono per questo.
4. **Strip plot per numero di sequenza**; poi timeline e animazione dello scheletro (file pronti).
4. Collegamento tra le viste e controllo del design (daltonismo, tema chiaro, etichette sovrapposte).
5. Report: scelte di design, incertezza, limiti (sezione 10), decisioni (sezione 12), revisione e correzioni della v3.

**Decisioni aperte:** come trattare i risultati che cambiano tra riferimenti; se guardare lo scheletro di speaker 8 e le sequenze anomale (4:92, 21:100, 8:59, …); se dividere `main.js`; se usare testo e gesti nelle viste di riepilogo; speaker da 1 ora; piano B F1.

## 14. Errori passati e regole pratiche

**Errori trovati nella revisione del 22 ottobre (corretti nella v3)**

- Velocità tra fotogrammi consecutivi: il tremolio entrava nelle mediane e ha prodotto un risultato falso (tristezza, testa e tronco relativamente più attivi).
- Gambe nel sistema del bacino: il gruppo misurava il bacino che si muove sopra i piedi fermi.
- `verify_beat.py` era presentato come verifica completa, ma condivideva con lo script principale l'ipotesi sull'ordine delle rotazioni: ora verificata a parte.
- I risultati del viso rispetto al neutro erano presentati come specifici di un'emozione, ma il viso differisce dal neutro in quasi tutte le misure e in tutte le emozioni.
- Il test a permutazione del viso non diceva su quali misure era calcolato (la soglia cambia molto).
- Percorso degli script sbagliato nel documento (mancava `project`); 14 giunti fermi invece di 15.

**Dalle versioni precedenti (restano valide)**

- Il neutro ha 64 sequenze; le dita sono 46; lo scheletro non è universale; i blendshape sono 51; i wav float32 si leggono a mano.
- Ripresentare ogni file modificato e dire cosa è cambiato; provarlo prima.
- Usare `--per-emotion 24` per intero; stimare con cautela le dimensioni dei file e misurarle.

**Regole pratiche**

- Non dare nulla per scontato; citare il file di provenienza di ogni numero e ricalcolarlo.
- Una verifica tra due programmi controlla il codice, non le ipotesi comuni: le ipotesi vanno controllate sui dati (fisica, coerenza).
- Prima di interpretare un risultato, provarlo con varianti ragionevoli della misura (frequenza, statistica, sistema di riferimento, riferimento del neutro).
- Quando una misura mescola cose diverse (posa e attività, gesto e spostamento, emozione e sessione), dirlo nella pagina e nel report.

## 15. Cronologia

1–11. Vedi versione 2 (lavoro fino al 21 ottobre: script, corse a 619 e 780 sequenze, verifiche, pagina D3, timeline).
12. 22 ottobre: passaggio a Claude Code sul pc dell'utente; revisione completa di processing e scelte (ordine delle rotazioni, rumore, sistemi di riferimento, testi, viso).
13. Modifiche v3 a `preprocess_beat_all.py`, `extract_beat_extra.py`, `verify_beat.py`; nuova corsa su 780 sequenze (`out_all`, la precedente in `out_all_v2`); timeline rigenerate; verifiche; pagina provata con i nuovi dati.
14. Questo documento.
15. Discussione sulla visualizzazione: scelte dell'utente (sezione 12); pagina aggiornata (matrice in due blocchi con il relativo sul gesto, silhouette con il bacino, riferimento "altre emozioni", nuova matrice del viso, testi, numeri di versione dei file) e provata nel browser; `export` ora scrive anche `meta.body_world_groups` (dati per il resto identici, verificato).

## Appendice A – Schema di `d3_summary.json` (v3)

```
meta: { sources, n_sequences, n_cells, emotions: [{code, name}], body_groups (9), body_world_groups (["bacino", "gambe"]), face_groups,
        face_units: [{id, zone, merged, members}], lr_correlation, min_neutral, metrics: [{id, domain, label, unit}], notes }
speakers:  [{id, name, n_sequences, outlier_frames_mean, doubtful}]
sequences: [{speaker, seq, emotion_code, dur_s, frames_lost, truncated, n_frames_outlier, max_ang_speed,
             max_ang_joint, n_semantic_gestures, n_beat, has_face, label_doubtful, face_static, flags}]
cells:     [{metric, speaker, emotion_code, group, n, mean, min, max, values: [{seq, v}], excluded?,
             neutral_n, neutral_mean, neutral_min, neutral_max, ratio, log2_ratio, n_above, n_below, low_base,
             other_n, other_mean, ratio_other, log2_ratio_other}]      <- gli ultimi 4 solo per le celle emotive (nuovi)
```

- 10 speaker × 8 emozioni × (9 gruppi × 2 metriche del corpo + 35 unità × 3 metriche del viso) = **9840 celle**.
- `ratio` = `mean` / `neutral_mean`; `ratio_other` = `mean` / `other_mean` (media delle medie delle altre 6 emozioni); entrambi null se il riferimento è sotto `min_neutral`.

## Appendice B – Schema di `timeline_<stem>.json` (v3)

```
meta: { speaker, stem, emotion, emotion_code, dur_s, dt (0,1), n_bins, scale_arm, bvh_frames_declared,
        bvh_frames_read, bvh_dur_s, truncated, body_unit }
body: { series: {gruppo (9): [n_bins]}, summary_pos_norm_median: {gruppo: valore} }   stessa definizione dei CSV
face: { unit, units: [{id, zone, merged}], series: {unita' (35): [n_bins]} }          peso medio nell'intervallo
audio: { unit, rms: [n_bins] }
words: [{t0, t1, w}]            gestures: [{type, kind, t0, t1, score, keyword?, clipped?}]
skeleton: { fps (30), n_frames, frame, heading_deg, joints: [{name, parent, group}], xyz: [n_frames][75 × 3] }
```

- Scheletro **nel mondo**: ruotato attorno a Y in modo che lo speaker guardi verso +Z (la sua sinistra è +X), centrato sulla posizione media del bacino, Y = 0 circa al pavimento, unità BVH arrotondate a 0,1. Nella v2 era nel sistema del bacino (le gambe "galleggiavano").

## Appendice C – Glossario rapido

| Italiano (interfaccia) | Dati |
| --- | --- |
| felicità, rabbia, tristezza, disprezzo, sorpresa, paura, disgusto, neutro | happiness (1), anger (2), sadness (3), contempt (4), surprise (5), fear (6), disgust (7), neutral (0) |
| clavicole / spalle / gomiti | `spalle` / `braccia` / `avambracci` |
| bacino | `bacino` (giunto `Hips`, nel mondo) |
| Rapporto con il neutro | media dell'emozione / media del neutro dello stesso speaker, gruppo e metrica |
| Confronto con le altre emozioni | media dell'emozione / media delle medie delle altre 6 emozioni dello stesso speaker |
| Relativo al movimento globale | rapporto del gruppo / media geometrica dei rapporti dei gruppi della stessa cella |
| Fascia del neutro | [minimo, massimo] dei valori delle sequenze neutre |
| Passo della velocità | 4 fotogrammi = 1/30 s |
| Base ≈ 0 | riferimento sotto la soglia `min_neutral`: rapporto non calcolato |
