# BEAT – documento di passaggio per un nuovo assistente (versione 2, aggiornata)

Aggiornato il 21 ottobre 2026 · @franz · sostituisce la versione del 18 ottobre 2026

Questo documento serve a due scopi: permettere a un nuovo assistente di continuare senza rifare il lavoro, e permettere al gruppo di sapere con precisione cosa è stato fatto, come e con quali limiti. Le sezioni sul dataset e sui formati (3 e 4) restano quelle della versione 1, con le correzioni segnalate. Le sezioni sui risultati, sulle verifiche, sulle viste e sui prossimi passi sono nuove o riscritte.

Convenzione usata ovunque: **(verificato)** = controllato su file reali o con un ricalcolo indipendente; **(ipotesi)** = plausibile ma non dimostrato; **(non verificato)** = detto da altri o dedotto, mai controllato.

## 0. Stato in breve

- **Dati elaborati:** 10 speaker (1, 2, 3, 4, 6, 7, 8, 9, 11, 21), tutte e 8 le emozioni, **780 sequenze** di parlato inglese. Per il neutro ne abbiamo 24 per speaker (campionate in modo equidistante su 64), per le altre emozioni tutte quelle disponibili (6–9). Corpo e viso sono elaborati per tutte le sequenze. Il risultato sta in `C:\dati\beat\out_all`.
- **Controlli:** i CSV del corpo e del viso sono stati ricalcolati con un'implementazione indipendente e coincidono (0 discordanze, sezione 7). Anche il JSON per D3 è stato ricalcolato da zero (9680 celle, 0 discordanze).
- **Viste costruite (pagina D3 in HTML + CSS + JavaScript separati):** matrice emozione × parte del corpo, silhouette dello scheletro, griglia speaker × emozione (corpo e 35 unità del viso), menu per il riferimento del neutro (tutte le neutre oppure solo le ultime). Le viste sono collegate: clic sulla matrice o sulla silhouette cambia la griglia.
- **Da fare:** strip plot, timeline (da rigenerare con il viso corretto), animazione dello scheletro, controllo del design (daltonismo, etichette sovrapposte), report.
- **Scadenza del progetto e formato di consegna: non noti.** Il laboratorio s09 del 27 novembre 2026 è fisso.
- **Cosa non è stato verificato:** l'aspetto grafico reale. Le pagine sono state provate in un browser simulato (jsdom) e nei due screenshot mandati dall'utente, ma mai aperte in un browser dall'assistente.

## 1. Obiettivo e contesto

Il gruppo sta costruendo una visualizzazione web interattiva sul dataset BEAT (motion capture di gesti durante il parlato) per un corso universitario.

**Corso e gruppo**

- Corso CSC\_51052, progetto di data visualization interattiva con D3 o Vega-Lite.
- Gruppo di 3 studenti: Edoardo Paccagnella, Francesco Stefanutti, Leo Shi (il corso ammette gruppi da 2 a 4).
- Laboratorio s09 il 27 novembre 2026, obbligatorio, su D3/Vega-Lite. L'uso dell'AI è ammesso, ma lo studente deve capire D3.
- Scadenza del progetto e formato di consegna: **non noti**. Vanno chiesti all'utente (i segnaposto `[data]` e `[N]` ore a testa non sono mai stati riempiti).

**Criteri di valutazione (dal PDF della consegna)**

- Report con la motivazione delle scelte di design.
- Nessun errore grave di design: niente scale arcobaleno, niente grafici a torta, mappature visive corrette.
- Ricchezza e varietà delle rappresentazioni.
- Rappresentazioni avanzate, tra cui l'incertezza (Session 4 del corso).
- Qualità del software: preprocessing dei dati e interattività.

**Scelta del dataset e idea**

- Il gruppo ha scelto BEAT (alternativa scartata: F1 con OpenF1, FastF1, Jolpica, che resta piano B). Fonte: [github.com/PantoMatrix/BEAT](https://github.com/PantoMatrix/BEAT); i dati sono su Hugging Face, repo `H-Liu1997/BEAT` (tipo dataset).
- Idea: **"Come attori diversi performano le emozioni? Movimento, variabilità e incertezza"**. L'incertezza (differenze tra attori, variabilità tra sequenze, rumore del neutro, effetti di sessione) è il filo conduttore.

## 2. Come lavorare con l'utente e ambiente

**Regole di comportamento (richieste dall'utente)**

- Rispondere in italiano, in modo breve, onesto e diretto. Evitare ripetizioni.
- Distinguere sempre ciò che è verificato dai dati da ciò che è ipotesi. "Non dare nulla per scontato."
- Spiegare in modo semplice cosa fa uno script o una vista, prima di chiedere di lanciarlo. L'utente ha detto più volte di non aver capito del tutto i passaggi: quando chiede "spiegami meglio" conviene seguire un solo esempio concreto dall'inizio alla fine.
- Dire sempre quale versione di un file si consegna e provarla prima. L'utente può inviare al massimo 20 file per messaggio.
- Basarsi sui numeri dei file, non sulla memoria; ricalcolare i valori prima di citarli.
- Se l'utente fa notare qualcosa di strano nei risultati, prenderlo sul serio e cercare la causa sui dati (in questa chat è successo più volte e ha portato a scoperte vere: viso, speaker 8, solomon).

**Cosa può e non può fare l'assistente**

- L'ambiente dell'assistente **non raggiunge Hugging Face**: non può scaricare il dataset. L'utente scarica ed esegue gli script sul proprio pc e rimanda i file di output (piccoli).
- L'assistente può leggere i file allegati, eseguire Python e Node nel suo ambiente, provare gli script su file reali di esempio, pubblicare una pagina di anteprima e restituire file scaricabili.
- Per provare le pagine web l'assistente ha usato `jsdom` + `d3` installati con npm (browser simulato, senza grafica) e test Python indipendenti. Non vede la grafica: serve lo screenshot dell'utente.

**Ambiente dell'utente**

- Windows, PowerShell, VS Code. Python 3.9.13, numpy 2.0.2, scipy installato (serve a `verify_beat.py`).
- Cartella degli script: `C:\Users\frste\OneDrive\Documenti\EP\DV\provaFile2`.
- Cartella dei dati: `C:\dati\beat` (fuori da OneDrive). Sottocartelle: `hf` (dati grezzi scaricati), `out_all` (risultati correnti, corsa con 24 neutri), `out_all_8neutri` (copia di sicurezza della corsa precedente con 8 neutri, 619 sequenze), `out` (vecchissimo script).
- Per aprire la pagina in locale: Live Server di VS Code oppure `python -m http.server` nella cartella del progetto (con il doppio clic il browser blocca il caricamento del JSON).

**File da farsi allegare in una nuova chat** (due messaggi, massimo 20 file ciascuno)

1. Questo documento; `preprocess_beat_all.py`; `extract_beat_extra.py`; `verify_beat.py`.
2. La pagina: `index.html`, `style.css`, `js/reference.js`, `js/matrix_calc.js`, `js/pose.js`, `js/silhouette.js`, `js/main.js`.
3. Da `out_all`: `d3_summary.json`, `sequences.csv`, `activity_by_group.csv`, `listing.json`, `face_by_blendshape.csv`, `report.txt`, `verification_report.txt`, i 4 `timeline_*.json`. Facoltativo: `activity_by_joint.csv` (5 MB).
4. Scadenza, formato di consegna, ore per persona.

## 3. Il dataset BEAT: struttura e contenuto

Per il progetto si usa solo la parte inglese, sequenze di parlato (tipo 0).

**Cosa dice il README (non verificato file per file)**

- Circa 76 ore, 30 speaker, 4 lingue. Speaker da 4 ore secondo il README: 1, 2, 3, 4, 6, 7, 8, 9, 11, 21. Gli speaker da 1 ora e le altre lingue **non sono mai stati controllati**; non è stato verificato cosa siano le altre cartelle viste su Hugging Face.

**Percorso e nomi dei file (verificato)**

- Percorso nel repo: `beat_english_v0.2.1/beat_english_v0.2.1/<id speaker>/`. Nome file: `<id>_<nome>_<tipo>_<seq>_<seq>.<estensione>`, per esempio `1_wayne_0_100_100.bvh`.
- Tipo `0` = parlato inglese; tipo `1` = conversazione (12 sequenze per speaker, tutte neutre; non usate).
- Ogni sequenza ha 6 file: `bvh`, `csv`, `json`, `txt`, `TextGrid`, `wav`.

**Speaker usati**

| Id | Nome | scala braccio (unità BVH) | Id | Nome | scala braccio |
| --- | --- | --- | --- | --- | --- |
| 1 | wayne | 75,8 | 7 | sophie | 70,1 |
| 2 | scott | 75,6 | 8 | catherine | 62,5 |
| 3 | solomon | 80,5 | 9 | miranda | 68,3 |
| 4 | lawrence | 70,9 | 11 | nidal | 77,8 |
| 6 | carla | 74,1 | 21 | ayana | 66,6 |

**Sequenze di parlato per emozione (dal `report.txt` e da `listing.json`, verificato)**

- Codici emozione: 0 neutral (scritto `00_netural` nei file), 1 happiness, 2 anger, 3 sadness, 4 contempt, 5 surprise, 6 fear, 7 disgust.
- Blocchi di numeri di sequenza: 1–64 neutro, 65–72 happiness, 73–80 anger, 81–86 sadness (6), 87–94 contempt, 95–102 surprise, 103–110 fear, 111–118 disgust. Valido per gli speaker con 118 sequenze (1, 2, 3, 4, 6, 7, 8, 11); l'emozione si legge sempre dal csv, non dal numero.
- **Eccezioni (verificato):** speaker 9 ha nel repo solo 111 sequenze (mancano le seq 2–8); speaker 21 ha 110 (mancano le seq 1–8). Perciò i loro neutri vanno da 9 a 64 (56 sequenze). Per speaker 9 la seq 1 esiste ma il suo csv dice **happiness** (anomalia: ha i tratti della seq 1 di altri speaker, che è neutra; che l'etichetta sia sbagliata è un'ipotesi). Speaker 11: 65 neutre, perché la seq 118 è neutra, e solo 7 disgust (111–117). Speaker 9 ha 9 happiness (compresa la seq 1).
- Durata delle sequenze: da 26 a 117 s, mediana 58 s.

**Dimensioni medie per sequenza:** bvh 15,4–15,8 MB; json (viso) 3,3–3,4 MB; wav 1,9 MB; TextGrid 0,1 MB. Circa 21–25 MB per sequenza completa.

## 4. Formato dei file, uno per uno (verificato su file reali)

**`.bvh` (movimento)**
- 75 giunti, **120 fotogrammi al secondo** (verificato su 619 sequenze); `Hips` ha 6 canali (3 posizioni + 3 rotazioni), gli altri 74 hanno 3 rotazioni nell'ordine scritto nel file. L'ordine dei canali e l'elenco dei giunti sono **identici in tutti i file** (verificato dalla corsa di `verify_beat.py`).
- Rotazioni locali rispetto al padre; le posizioni non sono nel file e si ricavano con la cinematica diretta. Gli offset della gerarchia cambiano da speaker a speaker (lunghezza del braccio da 62,5 a 80,5).
- 46 giunti sono dita. Unità probabilmente centimetri (testa-bacino circa 67, bacino-piedi circa 85 nella posa media): **è un'inferenza**.
- **14 giunti hanno velocità angolare esattamente 0 in tutte le sequenze:** `HeadEnd`, `RightToeBaseEnd`, `LeftForeFoot`, `RightForeFoot` e le 10 punte delle dita (`…Thumb4`, `…Index4`, `…Middle4`, `…Ring4`, `…Pinky4`, destra e sinistra). Sono giunti terminali con rotazione fissa; la loro velocità di **posizione** invece non è zero (seguono il segmento padre).
- File troncati: vedi sezione 9.

**`.csv`:** una riga `label,start,end,duration,code`, per esempio `05_surprise,0.0,57.0,57.0,5`.

**`.TextGrid`:** formato Praat, livelli `words` e `phones`. Nella sequenza campione da 57 s: 193 intervalli di parole (170 non vuoti) e 621 di fonemi. Le parole con i tempi si estraggono con il comando `timeline` (solo per le sequenze scelte).

**`.txt` (gesti):** colonne separate da tabulazione: tipo, inizio, fine, durata, punteggio, e per i semantici una parola chiave. Tipi: `01_beat_align` (beat), `02`–`04` deittici, `05`–`07` iconici, `08`–`10` metaforici, poi `habit`, `need_cut`, `00_nogesture`. Possono sovrapporsi; alcuni superano la durata della sequenza (il comando `timeline` li accorcia e li marca `clipped`). Su tutte le sequenze abbiamo solo i conteggi (`n_semantic_gestures`, `n_beat`).

**`.json` (viso):** `{"names": [...], "frames": [...]}`, 51 blendshape ARKit (senza `tongueOut`), circa 60 fps (59,97–60 in tutte le sequenze), campo `rotation` sempre vuoto. Pesi tra 0 e 1,0: in alcune sequenze il massimo è esattamente 1,0 (saturazione: 0,27% delle coppie sequenza-blendshape, misura sulla corsa a 619 sequenze, soprattutto `eyeLookUp`). I 51 nomi per prefisso: brow 5, cheek 3, eye 14, jaw 4, mouth 23, nose 2.

**`.wav`:** mono, 16 kHz; 772 sequenze su 780 in PCM 16 bit, 8 in float 32 bit (lo script legge l'intestazione a mano).

## 5. Metriche e pipeline di preprocessing

**Corpo (da `preprocess_beat_all.py`, per ogni BVH)**

1. Leggere HIERARCHY e movimento; rotazioni locali come prodotto di rotazioni elementari nell'ordine dei canali del file.
2. Cinematica diretta: `G_j = G_padre · R_j`, `P_j = P_padre + G_padre · offset_j`.
3. **Velocità angolare locale** (gradi/s): angolo tra rotazioni locali consecutive × fps.
4. **Velocità di posizione nel sistema del bacino** (unità/s): posizione di ogni giunto espressa nel riferimento di `Hips` (`G_Hips^T · (P - P_Hips)`), poi differenza tra fotogrammi × fps. Divisa per la lunghezza dell'arto superiore destro (somma degli offset di `RightArm`, `RightForeArm`, `RightHand`) → colonne `pos_norm_*`, unità "lunghezze d'arto al secondo".
5. Statistica principale: la **mediana** nel tempo per giunto (`pos_norm_median`), poi media sui giunti del gruppo. Altre colonne: medie, percentili 90 per giunto.
6. Segnalazioni: frame con velocità angolare sopra 2000°/s (solo contati, nessun taglio), BVH con meno righe del dichiarato, incoerenze di durata tra csv, bvh, TextGrid, wav, json.

**Gruppi di giunti (id nei dati → etichetta nell'interfaccia)**

Attenzione: **i gruppi sono nomi di GIUNTI, non di segmenti** (verificato sulla posa media: `RightArm` sta in alto, all'attacco del braccio; `RightForeArm` è il gomito; `RightHand` è il polso). Nell'interfaccia le etichette sono state corrette; gli id nei CSV e nel JSON non sono cambiati.

| Id nei dati | Etichetta nell'interfaccia | Giunti |
| --- | --- | --- |
| testa | testa | `Neck`, `Neck1`, `Head`, `HeadEnd` |
| tronco | tronco | `Hips`, `Spine`, `Spine1`, `Spine2`, `Spine3` |
| spalle | **clavicole** (base del collo) | `RightShoulder`, `LeftShoulder` |
| braccia | **spalle** (attacco del braccio) | `RightArm`, `LeftArm` |
| avambracci | **gomiti** | `RightForeArm`, `LeftForeArm` |
| polsi | polsi (mano) | `RightHand`, `LeftHand` |
| dita | dita | 46 giunti `*Hand*` (esclusi i polsi) |
| gambe | gambe | 12 giunti (`UpLeg`, `Leg`, `Foot`, `ForeFoot`, `ToeBase`, `ToeBaseEnd`, destra e sinistra) |

**Limiti delle metriche (da dichiarare nel report)**

- La velocità di posizione di `Hips` non è definita (NaN) e quella di `Spine` è 0 per costruzione nel sistema del bacino.
- I gruppi **non sono misure indipendenti**: nello stesso confronto, tra sequenze della stessa cella, testa e gambe correlano a 0,88, polsi e dita a 0,98, testa e polsi a 0,51 (verificato). Ipotesi: la mano porta con sé il movimento di braccio e avambraccio, e il bacino che ruota muove le gambe rispetto a sé. Il rapporto per gruppo misura in gran parte un'energia globale (per questo la matrice ha anche la modalità "relativo al globale").
- Le medie di gruppo della velocità **angolare** includono i 14 giunti sempre fermi: i livelli assoluti ne sono diluiti, ma i **rapporti con il neutro non cambiano**.
- Per la velocità di posizione la scala è la lunghezza del solo braccio destro.

**Viso (da `extract_beat_extra.py faceaudit` ed `export`)**

- `face_by_blendshape.csv`: per sequenza e blendshape: media, deviazione standard, 5° e 95° percentile, massimo, movimento (`motion` = media di |Δpeso|/Δt, in peso/s).
- **Unità del viso:** 35. I 51 blendshape si riducono unendo sinistro e destro (media dei due) quando la correlazione tra le medie delle sequenze è ≥ 0,9: 16 coppie unite; 4 coppie restano separate perché direzionali (`eyeLookIn`, `eyeLookOut`, `jaw` → `jawLeft`/`jawRight`, `mouth` → `mouthLeft`/`mouthRight`; correlazioni negative). Più 11 blendshape singoli.
- **Tre metriche per unità:** `bs_mean` (peso medio), `bs_std` (variabilità nel tempo; per le unità unite è la media delle due deviazioni standard), `bs_motion` (movimento).
- **Perché non si usa più il peso medio di gruppo** (verificato): in mediana il 69% (naso), 64% (guance), 56% (bocca), 49% (mascella) della media è una posa fissa (somma dei 5° percentili / somma delle medie); i livelli di base cambiano molto tra speaker; il "naso" sono due blendshape quasi identici (correlazione 1,00 tra sinistro e destro, 0,92 con `mouthUpperUp` e 0,89 con `cheekSquint` su una sequenza). Nel neutro il naso va da 0,04 a 0,30 a seconda dello speaker.
- **Cella senza rapporto ("base ≈ 0"):** se la media del neutro è sotto una soglia scelta da noi (arbitraria: `bs_mean` 0,02; `bs_std` 0,01; `bs_motion` 0,02) il rapporto non è affidabile e non viene calcolato (circa 13% delle celle emotive del viso).
- **Sequenze con viso quasi fermo:** `motion` < 0,001 in tutte le zone tranne il naso. Sono 5, tutte neutre: 7:28, 7:31, 21:59, 21:62, 21:64. Sono escluse dalle celle del viso (restano nel JSON con `face_static`). Causa sconosciuta (ipotesi: problema di cattura del viso).

**Confronto con il neutro (incertezza)**

- Ogni speaker è confrontato con il **proprio** neutro (livelli assoluti di movimento molto diversi tra speaker: nel neutro scott si muove 2,2–3,2 volte la mediana degli speaker, nidal circa 0,6).
- **Rapporto di una cella** = media dei valori delle sequenze dell'emozione / media dei valori delle sequenze neutre dello stesso speaker, stesso gruppo e stessa metrica.
- **Fascia del neutro** = [minimo, massimo] dei valori delle sequenze neutre. Una sequenza emotiva "fuori fascia" è sopra il massimo o sotto il minimo.
- **Riferimento del neutro (due opzioni, scelta nell'interfaccia):** "tutte" = le 24 neutre campionate; "ultime" = solo quelle con seq ≥ 43 (8–9 per speaker), le più vicine nel tempo alle emozioni.

## 6. Script, comandi e stato dei dati

**Tre script (tutti sul pc dell'utente, nella stessa cartella)**

| Script | Autore | Cosa fa |
| --- | --- | --- |
| `preprocess_beat_all.py` | versione 1 (invariato) | Scopre i file su Hugging Face, scarica, elabora il corpo, scrive i CSV |
| `extract_beat_extra.py` | scritto in questa chat | Sottocomandi `face`, `faceaudit`, `export`, `timeline` (sotto) |
| `verify_beat.py` | scritto in questa chat | Ricalcolo indipendente (scipy) di corpo e viso dai file grezzi |

**`preprocess_beat_all.py`** (563 righe): elenca i file con `list_repo_files` (salva `listing.json`), legge l'emozione di ogni sequenza dal suo csv, prende al massimo `--per-emotion` sequenze per emozione (equidistanti nel blocco), scarica con `hf_hub_download` in parallelo (`--workers`), elabora ogni sequenza in try/except. Opzioni: `--speakers`, `--emotions`, `--per-emotion` (nome intero: `--per` funziona come abbreviazione ma è meglio non usarla), `--extras` (scarica anche wav e json), `--delete-bvh` (da **non** usare: servono per timeline e verifica), `--skip-download`. Scrive sempre in `<root>\out_all`: prima di una nuova corsa va rinominata la cartella precedente. I file già scaricati vengono riusati.

**`extract_beat_extra.py`** (sottocomandi, tutti con `--root C:\dati\beat`):

| Comando | Output in `out_all` | Note |
| --- | --- | --- |
| `face` | `face_by_group.csv` | Media dei pesi e movimento per i 6 gruppi per prefisso (misura debole, tenuta per compatibilità) |
| `faceaudit` | `face_by_blendshape.csv` | Statistiche per sequenza e blendshape (circa 40 mila righe) |
| `export` | `d3_summary.json` | JSON per D3 (schema nella sezione 11). Opzioni: `--doubtful 8` (speaker con qualità dubbia, default 8), `--label-doubtful 9:1` (sequenze con etichetta dubbia, escluse dalle celle ma presenti, default 9:1), `--keep-face-static`, `--merge-lr-corr 0.9`. Usa `face_by_blendshape.csv` se esiste, altrimenti ripiega sui gruppi |
| `timeline --seqs 1:79,1:50` | `timeline_<stem>.json` | Serie a 10 Hz (velocità per gruppo, viso, audio RMS), parole, gesti, scheletro a 30 fps. Opzioni `--dt 0.1`, `--skel-fps 30`, `--download` (non testato) |

**`verify_beat.py`:** `python verify_beat.py --root C:\dati\beat [--sample 60] [--only 8:55]`; scrive `verification_report.txt` e `verification_details.csv`. Circa 2,3 s per sequenza.

**Sequenza di comandi per rifare tutto da zero (dopo aver rinominato `out_all`)**

```
python preprocess_beat_all.py --root C:\dati\beat --emotions 0,1,2,3,4,5,6,7 --per-emotion 24 --extras
python extract_beat_extra.py face --root C:\dati\beat
python extract_beat_extra.py faceaudit --root C:\dati\beat
python extract_beat_extra.py export --root C:\dati\beat
python verify_beat.py --root C:\dati\beat --sample 60
python extract_beat_extra.py timeline --root C:\dati\beat --seqs 1:79,1:50,3:78,3:39
```

**Storia delle corse**

1. **300 sequenze** (neutro 8, happiness 8, anger 8, sadness 6; 4 emozioni): base della versione 1 di questo documento. I suoi numeri sono superati.
2. **619 sequenze**, 8 emozioni, 8 neutri per speaker: copia di sicurezza in `out_all_8neutri`.
3. **780 sequenze** (neutro 240 = 24 per speaker, happiness 81, anger 80, sadness 60, contempt 80, surprise 80, fear 80, disgust 79): è la corsa corrente in `out_all`. Rispetto alla 2: +202 neutri nuovi, −42 neutri vecchi usciti dal campionamento (il passo equidistante cambia), +1 happiness di speaker 9.

**File in `out_all` (corsa corrente):** `report.txt`, `sequences.csv` (780 righe), `activity_by_group.csv` (6240 righe = 780 × 8), `activity_by_joint.csv` (58.500 righe, 5 MB), `face_by_group.csv`, `face_by_blendshape.csv` (39.780 righe), `d3_summary.json` (5,2 MB, 9680 celle), `listing.json`, `verification_report.txt`, `verification_details.csv`, `timeline_*.json` (4 file, 1,8–2,3 MB), `skeleton_check_*.png`.

## 7. Verifiche eseguite

L'utente ha chiesto di verificare sia i calcoli sia la sensatezza dei risultati. Le due cose sono state tenute separate.

**Calcoli (verificato)**

- **Corpo, dal grezzo ai CSV:** `verify_beat.py` ricalcola tutto con un parser BVH proprio e la cinematica di scipy (`Rotation.from_euler` con assi maiuscoli = rotazioni intrinseche, che equivale all'ordine dei canali del file). Sulle 619 sequenze della corsa precedente: 0 sequenze oltre la tolleranza (1,2·10⁻⁴, dovuta all'arrotondamento a 4 decimali); scarto massimo 8·10⁻⁵ (`ang_median`), 5·10⁻⁵ per le altre colonne; numero di frame sospetti uguale in 619 casi su 619; giunto del picco uguale; etichette emozione dei csv grezzi uguali a `sequences.csv` (0 differenze); una sola firma dei canali BVH (stesso ordine in tutti i file); 0 segnalazioni. Sulla corsa corrente (780 sequenze) è stato eseguito su un campione di 60: stesso esito.
- **Viso, dal json grezzo ai CSV:** 0 sequenze oltre la tolleranza (2·10⁻⁵), scarto massimo 5·10⁻⁶; nomi e ordine dei 51 blendshape uguali in tutti i file; nessun NaN; passo temporale uniforme; numero di frame uguale a `sequences.csv`.
- **Valori delle vecchie sequenze nella nuova corsa:** identici (differenza massima 0,0 su 4616 righe di gruppo ritrovate). Le 202 sequenze neutre nuove sono coperte dal solo campione di 60 di `verify_beat.py` (non verificate tutte): è la parte meno controllata.
- **Prova che lo script di verifica funziona:** alterando di proposito un valore del 5%, un'etichetta e un conteggio di frame, li ha segnalati tutti e tre.
- **`d3_summary.json`:** ricalcolate da zero, con altro codice (solo pandas), tutte le 9680 celle (n, media, rapporto, fascia del neutro, sopra e sotto, base bassa): 0 discordanze. Le unioni sinistro/destro sono state prese dal JSON.
- **Riferimento "ultime" del neutro:** ricalcolate in Python le 8470 celle emotive e confrontate con il codice JavaScript della pagina: 0 discordanze, scarto massimo 5,6·10⁻⁵ (arrotondamento).
- **File della timeline:** i 4 JSON sono validi: nessuna sequenza troncata, lunghezza delle serie = numero di bin, nessun bin vuoto, riepilogo per gruppo uguale al CSV al decimale, 75 giunti identici nei 4 file.
- **Pagina:** calcolo della matrice provato in Node contro la tabella Python (per esempio paura, polsi, relativo ×0,87, 1 speaker su 10 sopra 1); prova in jsdom: nessun errore, 56 celle nella matrice, 70 nella griglia, 74 ossa e 5 cerchi nella silhouette, collegamenti tra le viste, cambio di metrica, riferimento e modalità. L'unico errore del browser simulato è `scrollIntoView` (funzione che jsdom non ha).

**Non verificato**

- L'aspetto grafico reale (colori, sovrapposizioni, tema chiaro; l'utente ha mandato due screenshot del tema scuro).
- La simulazione per daltonici.
- Che i punti della posa/scheletro nei JSON della timeline siano esatti: le velocità che ne derivano coincidono con il ricalcolo indipendente, ma i punti in sé non hanno una verifica separata.
- Il comando `timeline --download`.

## 8. Risultati ottenuti (corsa corrente: 10 speaker, 8 emozioni, 780 sequenze)

I valori esatti per cella sono in `d3_summary.json`. Le tabelle della versione 1 (300 sequenze, 8 neutri, 4 emozioni) sono superate: i rapporti cambiano di circa il 5% con 24 neutri. Con 6–9 sequenze per emozione i numeri sono indicativi, non statistiche forti.

**Risultato principale (verificato):** la stessa emozione produce comportamenti motori molto diversi tra gli attori. Le differenze di livello tra speaker sono grandi (nel neutro scott si muove 2,2–3,2 volte la mediana degli speaker, nidal circa 0,6), quindi si confronta sempre con il neutro dello stesso speaker.

**Corpo, matrice (pos\_norm\_median, mediana tra 10 speaker, riferimento "tutte le neutre")**

| Emozione | testa | polsi | dita |
| --- | --- | --- | --- |
| felicità | ×1,29 (8/10 speaker sopra ×1) | ×1,34 (9/10) | ×1,34 (9/10) |
| tristezza | ×0,82 (2/10) | ×0,84 (0/10) | ×0,83 (0/10) |
| paura | ×1,11 (6/10) | ×0,95 (3/10) | ×0,88 (3/10) |

- In assoluto ogni riga è quasi uniforme (felicità circa +30% in tutto il corpo, tristezza circa −18%): è un'energia globale.
- **Relativo al movimento globale** (ogni gruppo diviso per la media geometrica degli 8 gruppi della stessa cella, poi mediana tra speaker): paura, testa e spalle ×1,06 (9–10 speaker su 10 sopra 1) e polsi ×0,87, dita ×0,84 (1 su 10); con il riferimento "ultime" ×1,09, ×0,86, ×0,84. Tristezza: testa e tronco ×1,04–1,05 (9 su 10), gomiti ×0,94 (1 su 10). Sorpresa: polsi e dita ×0,91. Le altre combinazioni stanno tra 0,96 e 1,04, cioè dentro l'incertezza del neutro (circa 5%). Quindi in paura e tristezza le mani si muovono relativamente meno del resto. **Non si sa** se sia un effetto vero o della catena cinematica (ipotesi).
- Sequenze emotive fuori dalla fascia del neutro (corpo, media su speaker e gruppi; per puro caso con 24 neutri ci si aspetta circa 0,08, cioè 2/(n+1) assumendo sequenze scambiabili): felicità 0,44, tristezza 0,35, sorpresa 0,33, rabbia 0,30, disgusto 0,25, paura 0,23, disprezzo 0,13.

**Effetto del numero di neutri (8 → 24, verificato)**

- Il rapporto del corpo cambia in mediana del 4,6% (90° percentile 8,5%, massimo 19,3%). 33 celle su 560 cambiano lato rispetto a ×1, tutte già comprese tra ×0,85 e ×1,15: i valori in quell'intervallo non vanno interpretati. I rapporti estremi (≥2 o ≤0,5) scendono da 21 a 15; le celle fragili (togliendo una sola sequenza il rapporto attraversa ×1) da 51 a 41 su 560.
- Con 8 neutri la probabilità che una sequenza qualsiasi cada fuori fascia è circa 0,22 (2/9), con 24 circa 0,08: la "fascia grigia" con 8 era troppo stretta.

**Viso, 24 neutri (verificato, test a permutazione)**

- Misura: quota di sequenze emotive fuori dalla fascia del neutro, media sugli speaker, confrontata con la soglia al 95% del massimo su 105 misure (35 unità × 3 metriche) ottenuta rimescolando le etichette: circa 0,21–0,23. Il caso puro vale circa 0,08.
- Sopra soglia, per ogni emozione: felicità `cheekSquint` (media) 0,54; rabbia `jawForward` (movimento) 0,62 e `jawOpen` (movimento) 0,57; disgusto `mouthUpperUp` (movimento) 0,70; disprezzo `mouthUpperUp` (movimento) 0,46; sorpresa `mouthDimple` e `browInnerUp` circa 0,35; paura `mouthDimple` e `mouthStretch` circa 0,5. Con 8 neutri tristezza, sorpresa e paura non avevano nessuna misura sopra soglia.
- Cautele: i blendshape migliori sono stati cercati sugli stessi dati (la soglia tiene conto delle 105 misure provate, ma non basta a eliminare il rischio); che `mouthUpperUp` corrisponda al disgusto è plausibile ma non verificato; il neutro è un blocco separato (vedi sotto).

**Effetto di sessione e sequenza 1 (verificato, causa ipotesi)**

- **Deriva nel neutro:** testa, tronco e gambe diventano più calmi con il numero della sequenza (correlazione di Spearman mediana −0,31, −0,37, −0,32; in 6 speaker su 10 |ρ| > 0,4, mentre per caso se ne aspetta circa 0,5). Senza la seq 1: −0,22, −0,30, −0,25. Polsi e dita non mostrano deriva. Se la tendenza continuasse oltre il blocco neutro, le emozioni (registrate dopo) apparirebbero più calme per un effetto di sessione (ipotesi).
- **Seq 1 del neutro** è più attiva delle altre 23 in 8 speaker su 8 per la testa (×1,26), 7 su 8 per le gambe (×1,23), 6 su 8 per i polsi (×1,09). È la prima registrazione e ha durata non intera e wav float32 in 6 speaker su 8. Pesa 1/24 nella media del neutro (circa 1%): resta nei dati. Il motivo è ignoto.
- **Caso solomon (verificato):** il suo neutro per le braccia (giunto della spalla) cala da circa 0,12 (seq 1) a circa 0,07 (seq 50–64), ρ = −0,75, il più forte dei 10 speaker. Le sue sequenze neutre sono lunghe 71 s contro 61 s e hanno 0,43 gesti/s contro 0,24 delle emozioni (il rapporto 0,56 è il più basso di tutti; dentro solomon gesti/s e movimento delle braccia correlano a 0,59). Il suo rapporto medio sul corpo con il riferimento "ultime" sale da 0,69 a 0,77: una parte del "cala in tutte le emozioni" è deriva, non tutta. Caso opposto, ayana: neutro che sale, rapporto medio da 1,28 a 1,15. Tra speaker, chi ha il neutro che cala di più ha rapporti più bassi (Spearman 0,65 per le braccia, n = 10, significatività non calcolata); con il riferimento delle ultime la relazione scende a 0,39. Il rapporto dei gesti/s non spiega i rapporti tra speaker (−0,14).
- **Riferimento "ultime" vs "tutte" (corpo, 560 celle):** il rapporto cambia in mediana del 5,9% (p90 11,6%, massimo 20%); 49 celle (9%) cambiano lato rispetto a ×1; i rapporti estremi scendono da 15 a 10. Regola per il report: i risultati che reggono con entrambi i riferimenti sono i più solidi.

**Speaker 8 (catherine)**

- Velocità angolare nel neutro: il 51% dei suoi giunti ha oltre il doppio della mediana degli altri speaker (0–13% per gli altri) e il valore mediano su tutto lo scheletro è ×2,14; i giunti più alti sono le dita (×3,2–3,4). Non è quindi solo un problema delle mani. Il rapporto tra 90° percentile e mediana è simile agli altri speaker: è un livello alto in generale, non pochi picchi (ma ha anche frame sopra 2000°/s, vedi sezione 9). Origine: ipotesi di rumore continuo nelle rotazioni.
- La metrica di posizione (quella di default) è meno colpita: nel neutro il suo tronco è ×0,73 rispetto alla mediana degli speaker mentre dita ×1,43. Non verificata giunto per giunto.
- Senza speaker 8 le mediane tra speaker cambiano al massimo di 0,09; le conclusioni forti (felicità su, tristezza giù) restano; contempt (testa) e surprise (polsi) passano da poco sopra a poco sotto ×1, valori comunque non interpretabili.

**Altre osservazioni (verificato)**

- **Mano dominante?** Nel neutro 7 speaker su 10 muovono di più la mano destra (polsi da ×1,11 a ×1,80) e 3 la sinistra (sophie 0,83, miranda 0,84, nidal 0,57). Compatibile con la mano dominante: non verificato.
- **Rapporti estremi:** 15 celle su 560 (≥2 o ≤0,5), concentrate in pochi speaker (con 8 neutri: solomon 8, lawrence 6, ayana 4, wayne 3).
- **Sequenze anomale** (|z robusto| > 3,5 rispetto alla stessa cella, 2,4% dei valori; con 8 neutri): alcune sono anomale in 5–7 gruppi insieme: 4:92, 21:100, 6:1, 8:84, 9:111, 9:1. Da guardare una per una (movimento vero o problema dei dati).
- **Gruppi ridondanti:** vedi sezione 5. In modalità "relativo" testa e spalle fanno quasi gli stessi valori (per esempio ×0,99 e ×0,99), tronco e clavicole ×0,96 e ×0,96 (felicità).

## 9. Anomalie e qualità dei dati (corsa corrente, 780 sequenze)

- **Segnalazioni:** 517 sequenze su 780 hanno almeno una segnalazione (quasi tutte frame con velocità angolare sopra 2000°/s, di solito 1–13 su 5000–10000, sulle dita; ipotesi non verificata: rumore di tracciamento). Scelta: usare la mediana e non tagliare i dati.
- **Frame sospetti per speaker (media per sequenza):** speaker 8: 64,8; speaker 21: 8,0; speaker 4: 3,8; 3: 3,4; 1: 2,9; 9: 1,8; 11: 1,4; 2: 1,2; 6: 0,8; 7: 0,5; massimo 197 in una sequenza. Speaker 8 resta "qualità dubbia" (⚠ nell'interfaccia, solo per le metriche del corpo: il rumore riguarda il BVH, non il viso).
- **BVH con meno righe del dichiarato:** 48 sequenze (20 con più di 100 frame persi, massimo 454), più una con più righe del dichiarato. 35 su 48 cadono sui numeri di sequenza di fine blocco (1, 64, 72, 80, 86, 94, 102, 110, 118); le altre 13 sono in mezzo al blocco neutro: seq 48 in 7 speaker (1, 2, 4, 6, 7, 8, 11), seq 56 (speaker 1 e 7), 40 (11 e 21), 26 (speaker 3), 16 (speaker 21). Nella corsa precedente (619 sequenze, 36 troncate) l'intestazione del BVH dichiarava esattamente la durata del csv in 35 casi su 36 (eccezione 9:1: 57,0 s dichiarati contro 53,0 s del csv) e wav, json e TextGrid coincidevano con il csv: compatibile con un file tagliato in fondo, ma **non si sa se i frame mancano all'inizio, alla fine o nel mezzo**. Nel file troncato 3:72 l'ultima parola finisce a 63,2 s e il BVH a 64,2 s. Le sequenze troncate restano nei dati con il flag `truncated` (■ nella griglia) e non vanno usate per la timeline.
- **Sequenza 9:1:** etichettata happiness; esclusa dalle celle (`--label-doubtful 9:1`), presente nel JSON (✕ nella griglia). Con lei il rapporto di speaker 9 felicità sulla testa era 1,13, senza 1,07.
- **Viso quasi fermo:** 5 sequenze neutre (7:28, 7:31, 21:59, 21:62, 21:64), escluse dalle celle del viso. Senza l'esclusione 168 rapporti salivano fino a circa 0,5.
- **Speaker 11:** in 12 sequenze (misura sulla corsa a 619) il naso è quasi fermo: i suoi rapporti sul naso sono instabili.
- **Dalla versione 1:** speaker 2 seq 1 con wav float32 e durata del csv non intera (63,908 s); speaker 6 seq 46 con BVH e TextGrid di 62 s contro 60 s del csv; speaker 4 seq 1 con più righe del dichiarato (8836 contro 8657). Non gravi.

## 10. Fatti verificati, ipotesi e limiti

**Verificato (file reali o ricalcolo indipendente)**

- Struttura dei file, nomi, 75 giunti, 120 fps, 46 dita, 51 blendshape, canali BVH identici in tutti i file.
- Calcolo dei CSV del corpo e del viso dai file grezzi; calcolo del JSON per D3; ricalcolo dei rapporti con il riferimento "ultime".
- I numeri della sezione 8 (ricalcolati dai CSV e dal JSON durante la chat) e le anomalie della sezione 9.
- I gruppi del corpo corrispondono a giunti precisi (posizioni nella posa media).
- Sequenze mancanti negli speaker 9 e 21 (da `listing.json`).

**Ipotesi (plausibili, non dimostrate)**

- Rumore di tracciamento: speaker 8 (velocità angolare di tutto lo scheletro) e frame sopra 2000°/s sulle dita.
- I BVH troncati sono tagliati in fondo; i tagli cadono ai bordi dei blocchi di registrazione.
- 9:1 è un neutro con etichetta sbagliata.
- La deriva nel neutro e la seq 1 più attiva sono effetti di sessione (riscaldamento o stanchezza); le emozioni, registrate dopo, ne sono toccate.
- La velocità alta di solomon nel neutro viene in parte da sequenze più lunghe e più ricche di gesti.
- Le gambe si muovono per la rotazione del bacino; le mani seguono il braccio (correlazioni alte tra gruppi).
- Mano dominante: asimmetria destra/sinistra.
- I 5 casi di viso quasi fermo sono un problema di cattura del viso.
- `mouthUpperUp` e il disgusto, `cheekSquint` e la felicità, `jawOpen` e la rabbia: associazioni plausibili, non verificate come effetto dell'emozione.

**Non verificato / sconosciuto**

- Unità del BVH (cm?); che il numero di sequenza coincida con l'ordine di registrazione; che le emozioni siano recitate su richiesta a blocchi fissi; speaker da 1 ora e altre lingue; che il testo letto sia uguale tra sequenze; che le annotazioni dei gesti siano confrontabili tra speaker; l'asse "avanti" dello scheletro nei JSON della timeline.

**Limiti del progetto**

- 10 speaker su 30; 6–9 sequenze per emozione; confronto con un neutro registrato in un blocco separato: le differenze **non provano** che la causa sia l'emozione. Le metriche misurano quantità di movimento per giunto, non il significato dei gesti né la qualità dell'interpretazione.
- "Variabilità tra attori" è un'osservazione su questo campione, non una legge generale.
- Piano B: tornare a F1 se BEAT non regge.

## 11. Progetto di visualizzazione: stato attuale

**Storia da raccontare:** "stessa emozione, strategie motorie diverse tra attori, e quanta incertezza resta" (neutro campionato, effetti di sessione, rumore, n piccolo). Meglio poche viste collegate che molte separate.

**Struttura della pagina (cartella `beat_viz`, caricata con Live Server o `python -m http.server`)**

```
beat_viz/
  index.html         solo markup (menu, contenitori, note); carica D3 7.8.5 da cdnjs e gli script
  style.css          stili e variabili colore (tema chiaro e scuro)
  d3_summary.json    dati (da out_all)
  js/
    reference.js     adaptCell(): ricalcola rapporto e fascia con il riferimento del neutro "late"
    matrix_calc.js   computeMatrix(): numeri della matrice (senza disegno)
    pose.js          BEAT_POSE: posa media dello scheletro (1_wayne_0_50_50, sistema del bacino)
    silhouette.js    drawSilhouette(): disegno dello scheletro colorato per gruppo
    main.js          carica i dati, griglia (draw), matrice (drawMatrix), silhouette (drawSil), menu, tooltip
```

Ordine degli script in `index.html`: D3, `reference.js`, `matrix_calc.js`, `pose.js`, `silhouette.js`, `main.js`. I dati si leggono con `window.__DATA__` (usato dall'anteprima) oppure `fetch("d3_summary.json")`. L'anteprima pubblicata (una sola pagina HTML con CSS, JavaScript e dati incorporati, 5,3 MB) è su https://claude.ai/artifact/64Ju1xXHoWTy6sxNfZQDhc (pubblicata dall'assistente per l'utente; una nuova chat può non vederla).

**Vista 1 – Matrice emozione × parte del corpo** (`#msvg`; menu `#mmode`: "relativo al movimento globale" (predefinito) / "rapporto con il neutro")
- 7 emozioni × 8 gruppi (etichette: testa, tronco, clavicole, spalle, gomiti, polsi, dita, gambe), solo metrica `pos_norm_median`. Cella = mediana tra speaker; sotto, quanti speaker su n stanno sopra ×1; bordo spesso se almeno il 90% (o al massimo il 10%) degli speaker è sopra ×1.
- Relativo: rapporto del gruppo diviso per la media geometrica degli 8 gruppi dello stesso speaker ed emozione (serve il quadro completo degli 8 gruppi). Colore arancio sopra 1, blu sotto; intensità = |log2| / dominio (±0,2 relativo, ±0,5 assoluto: valori scelti da noi).
- Clic su una cella: la griglia passa al gruppo e la silhouette all'emozione.

**Vista 2 – Silhouette** (`#ssvg`; menu `#semo`, parte da "paura"; didascalia `#scap` con misura e riferimento in uso)
- Scheletro in vista frontale (x, y) della posa media; ogni osso ha il valore del gruppo del suo giunto finale (il tratto spalla-gomito è colorato come "gomiti"); cerchi per testa, clavicole (due giunti coincidenti alla base del collo) e polsi; a sinistra l'elenco dei gruppi con valore e "k/n sopra ×1". Clic su una parte: la griglia passa a quel gruppo.
- Assi (verificato su una posa): Y verso l'alto (testa +67, piedi −85), la mano destra a X ≈ −27 e la sinistra a X ≈ +19; Z: mani +22, piedi −19. Quale direzione sia "avanti" non è verificato. La posa è di una sola sequenza (wayne, neutro) e serve solo da disegno: i veri speaker hanno proporzioni diverse.

**Vista 3 – Griglia speaker × emozione** (`#svg`; menu `#metric` con 5 metriche e `#group`)
- Metriche: velocità di posizione normalizzata, velocità angolare (corpo); peso medio, variabilità, movimento (viso, 35 unità raggruppate per zona nel menu; predefinita `jawOpen`).
- Per cella: un punto per sequenza su asse log2 del rapporto con la media del neutro (da ¼ a 4); fascia grigia = [min, max] del neutro; barra verticale spessa = media; riga sottile = ×1; sfondo arancio/blu in base al rapporto medio (saturazione a ×2 o ×0,5); testo ×rapporto e n. Pallino pieno = fuori dalla fascia, vuoto = dentro; ■ BVH troncato; ✕ valore escluso (etichetta dubbia o viso fermo); ▶/◀ triangolo = punto fuori scala (oltre ×4 o sotto ×¼, disegnato sul bordo: 2,3% dei punti, 503 celle su 7476); "base ≈ 0" = rapporto non calcolato; riga tratteggiata e ⚠ per speaker 8 (solo metriche del corpo).
- Tooltip con rapporto, n del neutro (`neutral_n`), media e min–max del neutro, sopra e sotto la fascia. Clic su una cella: la seleziona, aggiorna la riga di testo e lancia sulla finestra l'evento `beat:select` con `{speaker, emotion_code, metric, group}` (pensato per collegare altre viste).

**Controllo globale – Riferimento del neutro** (`#ref`): "Tutte le neutre campionate (24 per speaker)" (predefinito) oppure "Solo le ultime (seq 43–64, 8–9 per speaker)"; cambia matrice, silhouette e griglia (costante `LATE_FROM = 43` in `main.js`; servono almeno 3 neutre).

**Difetti grafici noti, non corretti** (osservati nello screenshot dell'utente): le etichette ×… si sovrappongono ai punti in alcune celle (per esempio solomon e lawrence, tristezza); la riga ×1 sottile e la barra spessa della media si confondono; pallini pieni e vuoti si distinguono male a quella dimensione. Nessuna simulazione per daltonici è stata fatta; il tema chiaro non è mai stato visto.

**Viste ancora da costruire**

| Vista | Cosa mostra | Dati | Stato |
| --- | --- | --- | --- |
| Strip plot | Una riga per speaker, punti = sequenze, per emozione; idea: mostrare anche l'andamento nel blocco (deriva del neutro) e i due riferimenti | `d3_summary.json` (valori per sequenza già dentro) | Nessun nuovo processing; da progettare |
| Timeline di una sequenza | Velocità per gruppo nel tempo (10 Hz), parole, gesti, audio, un segnale del viso | `timeline_*.json` | **File esistenti, ma il viso va rigenerato** (vedi sotto) |
| Animazione dello scheletro | Scheletro a 30 fps in sincronia con la timeline | `skeleton.xyz` dei `timeline_*.json` | Dati presenti; da costruire |
| Collegamento completo | Selezione condivisa tra tutte le viste | evento `beat:select` | Parziale (matrice ↔ silhouette ↔ griglia) |
| Opzionali | Matrice di correlazione tra gruppi, barre per tipo di gesto, proiezione delle sequenze | CSV / `.txt` | Da valutare |

**Timeline: sequenze scelte e già generate** (sul pc dell'utente, in `out_all`; criteri: non troncate, viso non fermo, al massimo 7 frame sospetti, valori entro l'8% della mediana della cella su testa, polsi e gambe, non seq 1)

| Sequenza | Emozione | Durata | Parole | Segmenti di gesto nel JSON | Peso |
| --- | --- | --- | --- | --- | --- |
| 1:79 (wayne) | rabbia | 52 s | 163 | 5 | 1,8 MB |
| 1:50 (wayne) | neutro | 66 s | 172 | 5 | 2,3 MB |
| 3:78 (solomon) | rabbia | 55 s | 142 | 26 | 1,9 MB |
| 3:39 (solomon) | neutro | 66 s | 169 | 27 | 2,3 MB |

Contrasto voluto: in rabbia wayne si muove più del proprio neutro (testa 0,148 contro 0,077) e solomon meno (0,063 contro 0,094). **Modifica necessaria prima di costruire la timeline:** nel comando `timeline` il viso è la media dei 6 gruppi per prefisso (la misura debole). Va sostituito con le 35 unità (sinistro e destro uniti secondo `face_units` di `d3_summary.json`) a 10 Hz, poi rilanciato per le stesse 4 sequenze: circa 80 KB in più per file (stima, non misurata).

**Regole di design da rispettare**

- Nessuna scala arcobaleno, nessun grafico a torta. Rapporti: scala divergente centrata su 1 (log2). Palette adatta ai daltonici (arancio/blu usati finora, non ancora simulati) e leggibile in tema chiaro e scuro.
- Mostrare sempre le singole sequenze e il numero di sequenze; segnare qualità dubbia (speaker 8, file troncati, etichette dubbie, viso fermo).
- Il report deve spiegare perché ogni vista è stata scelta e come è codificata l'incertezza.

**Come è stata provata la pagina** (da ripetere dopo ogni modifica): in una cartella temporanea `npm i jsdom@24 d3@7.8.5`; uno script Node carica `index.html` in jsdom con D3 locale e un `fetch` finto che legge `d3_summary.json`; poi conta gli elementi disegnati (celle, ossa, righe), simula clic e cambi di menu e stampa gli errori. Attenzione: nelle sostituzioni di stringhe con regex usare una funzione come sostituto, perché i simboli `$` del codice di D3 vengono interpretati.

## 12. Decisioni prese

| Tema | Decisione | Motivo / nota |
| --- | --- | --- |
| Numero di neutri | 24 per speaker (`--per-emotion 24`) | Con 8 la fascia e la media del neutro erano troppo incerte (errore standard circa doppio) |
| Riferimento del neutro | "tutte" predefinito; "ultime (seq ≥ 43)" come controllo | Deriva di sessione nel neutro |
| Speaker 8 | Tenuto, segnato ⚠ (solo corpo) | Rumore sospetto; conclusioni forti reggono senza di lui |
| Sequenza 9:1 | Esclusa dalle celle, presente con flag | Etichetta anomala |
| Seq 1 neutra | Tenuta | Pesa 1/24; dichiarata nel report |
| Viso fermo (5 sequenze) | Escluse dalle celle del viso (regola automatica) | Causa ignota |
| Metrica del corpo predefinita | `pos_norm_median` (posizione, nel sistema del bacino, normalizzata) | Meno colpita dal rumore angolare di speaker 8 |
| Viso | 35 unità × 3 metriche; niente peso medio di gruppo | Misura debole (sezione 5) |
| Unione sinistro/destro | Correlazione ≥ 0,9 (4 coppie separate) | Dato dai dati, parametro `--merge-lr-corr` |
| Base troppo bassa | Soglie 0,02 / 0,01 / 0,02 → rapporto non calcolato | Soglie arbitrarie (`MIN_NEUTRAL`) |
| Colori | Arancio sopra 1, blu sotto, scala log2 | Divergente, adatto a daltonici da verificare |
| Matrice | Predefinita "relativo al globale" | L'assoluto mostra solo l'energia globale |
| Nomi dei gruppi | spalle → clavicole, braccia → spalle, avambracci → gomiti | I gruppi sono giunti, non segmenti |
| Punti fuori scala | Triangoli sul bordo | Prima erano cerchi falsi |
| Progetto web | HTML, CSS, JavaScript separati (5 file JS) | Richiesta dell'utente; `main.js` ancora da dividere in griglia e matrice, se richiesto |

## 13. Prossimi passi e decisioni aperte

**Ordine consigliato**

1. Chiedere all'utente scadenza, formato di consegna e ore a testa, e controllare che il piano (tutto incluso per ora) sia realistico.
2. Costruire lo **strip plot** (non richiede nuovo processing); decidere con l'utente cosa mostrare (valori per sequenza e per emozione, andamento nel blocco, i due riferimenti).
3. Modificare `extract_beat_extra.py` (viso della timeline in 35 unità), far rilanciare `timeline` per le 4 sequenze e validare i nuovi JSON.
4. Costruire la **timeline** (velocità per gruppo, parole, gesti, audio, un segnale del viso) e l'**animazione dello scheletro** (30 fps, vista frontale come nella silhouette, in sincronia con la timeline).
5. Completare il collegamento tra le viste (evento `beat:select`) e **controllare il design**: simulazione per daltonici, tema chiaro, etichette sovrapposte e le altre criticità della sezione 11.
6. Scrivere il **report**: scelte di design (perché ogni vista e ogni codifica), incertezza (neutro campionato, deriva di sessione, n piccolo, soglie scelte da noi), limiti e ipotesi (sezione 10), decisioni (sezione 12).

**Decisioni aperte**

- Come trattare nel report i risultati che cambiano molto tra i due riferimenti del neutro.
- Se guardare lo scheletro di speaker 8 per capire se il rumore è reale; se guardare una a una le sequenze anomale (4:92, 21:100, 6:1, 8:84, 9:111, 9:1).
- Se dividere `main.js` in `grid.js` e `matrix.js` (richiede di rendere condivise alcune variabili).
- Se aggiungere analisi di testo o gesti alle viste di riepilogo (oggi solo i conteggi di gesti per sequenza).
- Se controllare gli speaker da 1 ora e le altre lingue (servirebbe l'elenco dei file di una cartella).
- Se il numero di sequenza è l'ordine di registrazione (README o documentazione del dataset).
- Piano B: F1.

## 14. Errori passati e regole pratiche

**Dalla versione 1 (restano valide)**

- Il neutro ha 64 sequenze; le dita sono 46 giunti; lo scheletro non è universale (offset per speaker); i blendshape sono 51; il campo `rotation` del json è vuoto; gli angoli sono continui; la "anomalia audio" da 128 s era un wav float32 letto come 16 bit.
- Il primo script usava `wave` e si fermava su un wav float32: ora l'intestazione si legge a mano.
- Dire sempre quale versione di un file si consegna e provarla prima.

**Errori e correzioni in questa chat**

- Nell'esempio di comando per la timeline ho messo la sequenza 3:72, che è troncata, pur avendo consigliato di evitarle. Corretto con 1:79, 1:50, 3:78, 3:39.
- Ho aggiornato `extract_beat_extra.py` negli output senza riproporlo: l'utente aveva ancora la versione vecchia (`export` senza `label_doubtful`). Regola: ripresentare ogni file modificato e dire che cosa è cambiato.
- Ho scritto `--per 24` invece di `--per-emotion 24` (funzionava solo per abbreviazione).
- Ho stimato il JSON in 3–4 MB: erano 4,6 MB, poi 5,2 MB. Stimare con cautela e misurare.
- Ho detto che il rumore di speaker 8 era soprattutto sulle mani: nella velocità angolare è su tutto lo scheletro.
- Un valore (gambe di speaker 9 senza la seq 1) l'ho riportato come 1,00 mentre era 1,02: i due numeri venivano da calcoli diversi.
- Ipotesi iniziale sul naso ("base piccola") sbagliata: il livello di base era simile a quello della bocca; la differenza era nella variazione assoluta e nel rumore. Verificare sui dati prima di spiegare.
- I nomi dei gruppi "braccia" e "avambracci" erano fuorvianti (sono giunti): scoperto solo dopo lo screenshot dell'utente. Nei messaggi di questa chat, dove compaiono i vecchi nomi, vanno letti con le nuove etichette (per esempio "avambracci" = gomiti).
- Bug nel mio ambiente di prova (non nella pagina): `String.replace` con codice contenente `$`.
- Nel costruire `index.html` ho perso una volta il marcatore `<!--DATA-->` usato per incorporare i dati nell'anteprima: l'anteprima usciva senza dati.

**Regole pratiche**

- Non dare nulla per scontato; citare il file di provenienza di ogni numero e ricalcolarlo dai CSV.
- Per grandi file leggere a pezzi o con codice. Fare riferimento ai file per nome.
- Prima di costruire una vista, controllare se la misura ha senso (la media dei pesi del viso aveva superato i controlli di calcolo ma non quelli di sensatezza).
- Quando una misura mescola cose diverse (posa fissa e attività, gruppi con numero diverso di componenti, neutro e sessione), dirlo nella pagina e nel report.

## 15. Cronologia del lavoro in questa chat

1. Lettura del documento versione 1; accordo sul piano in sei passi; i segnaposto di scadenza e ore restano vuoti.
2. Scritto `extract_beat_extra.py` (viso, export JSON, timeline) e provato su una sequenza reale (1:100); verificato contro `preprocess_beat_all.py`.
3. Prima corsa completa a 8 emozioni (619 sequenze, 8 neutri); controlli: sequenze mancanti, BVH troncati (36), speaker 8, seq 9:1 con etichetta anomala.
4. Prima griglia D3; il viso come peso medio di gruppo; segnalato dall'utente come poco convincente.
5. Analisi del viso per singolo blendshape (`faceaudit`): la media di gruppo è debole; 35 unità e 3 metriche; test a permutazione.
6. Scritto `verify_beat.py`; ricalcolo indipendente dei CSV su tutte le 619 sequenze: 0 discordanze.
7. Controllo del campionamento con `listing.json`: solo il neutro è sottocampionato; decisa la corsa con 24 neutri (780 sequenze); JSON ricalcolato (9680 celle, 0 discordanze) e confronto 8 contro 24 neutri.
8. Controlli di sensatezza sul corpo (deriva del neutro, seq 1, solomon, gruppi correlati, speaker 8, giunti fermi) e correzione dei punti fuori scala.
9. Matrice emozione × parte del corpo; pagina divisa in HTML, CSS e JavaScript; menu del riferimento del neutro; silhouette; nomi dei gruppi corretti.
10. Scelta e generazione delle 4 sequenze per la timeline; validazione dei 4 file.
11. Questo documento.

## Appendice A – Schema di `d3_summary.json`

```
meta: { sources, n_sequences, n_cells, emotions: [{code, name}], body_groups, face_groups,
        face_units: [{id, zone, merged, members}], lr_correlation: {coppia: corr},
        min_neutral: {bs_mean, bs_std, bs_motion}, metrics: [{id, domain, label, unit}], notes }
speakers:  [{id, name, n_sequences, outlier_frames_mean, doubtful}]
sequences: [{speaker, seq, emotion_code, dur_s, frames_lost, truncated, n_frames_outlier, max_ang_speed,
             max_ang_joint, n_semantic_gestures, n_beat, has_face, label_doubtful, face_static, flags}]
cells:     [{metric, speaker, emotion_code, group, n, mean, min, max, values: [{seq, v}],
             excluded?: [{seq, v}], neutral_n, neutral_mean, neutral_min, neutral_max, ratio, log2_ratio,
             n_above, n_below, low_base}]
```

- Metriche (`metric`): `pos_norm_median`, `ang_median` (corpo, 8 gruppi); `bs_mean`, `bs_std`, `bs_motion` (viso, 35 unità). 10 speaker × 8 emozioni × (8 × 2 + 35 × 3) = **9680 celle**, comprese le celle del neutro (`emotion_code` 0), che contengono i valori delle sequenze neutre usati dal riferimento "ultime".
- `values`: una voce per sequenza contata; `excluded`: sequenze escluse (9:1 e viso fermo) mostrate ma non contate. `ratio` = `mean` / `neutral_mean`; `n_above`/`n_below` = sequenze sopra il massimo o sotto il minimo del neutro (0 per le celle neutre). Dove la media del neutro è sotto soglia: `ratio` = null e `low_base` = true.

## Appendice B – Schema di `timeline_<stem>.json`

```
meta: { speaker, stem, emotion, emotion_code, dur_s, dt (0,1), n_bins, scale_arm, bvh_frames_declared,
        bvh_frames_read, bvh_dur_s, truncated, body_unit }
body: { series: {gruppo: [n_bins valori]}, summary_pos_norm_median: {gruppo: valore} }
face: { unit, series: {zona per prefisso: [n_bins]} }      <- DA SOSTITUIRE con le 35 unità
audio: { unit, rms: [n_bins] }
words: [{t0, t1, w}]            gestures: [{type, kind, t0, t1, score, keyword?, clipped?}]
skeleton: { fps (30), n_frames, joints: [{name, parent, group}], xyz: [n_frames][75 × 3 valori, unità BVH arrotondate a 0,1] }
```

- `kind` dei gesti: beat, deittico, iconico, metaforico, altro. Le serie hanno `None` dove il BVH non copre il tempo (sequenze troncate). Le posizioni dello scheletro sono nel sistema del bacino, con orientamento fisso, unità BVH (probabilmente cm), arrotondate a 0,1.

## Appendice C – Glossario rapido

| Italiano (interfaccia) | Dati |
| --- | --- |
| felicità, rabbia, tristezza, disprezzo, sorpresa, paura, disgusto, neutro | happiness (1), anger (2), sadness (3), contempt (4), surprise (5), fear (6), disgust (7), neutral (0) |
| clavicole / spalle / gomiti | `spalle` / `braccia` / `avambracci` |
| Rapporto con il neutro | media dei valori dell'emozione / media dei valori del neutro dello stesso speaker, gruppo e metrica |
| Relativo al movimento globale | rapporto del gruppo / media geometrica degli 8 gruppi della stessa cella |
| Fascia del neutro | [minimo, massimo] dei valori delle sequenze neutre |
| Fuori scala | |log2 rapporto| > 2, cioè oltre ×4 o sotto ×¼ |
| Base ≈ 0 | media del neutro sotto la soglia `MIN_NEUTRAL`: rapporto non calcolato |
