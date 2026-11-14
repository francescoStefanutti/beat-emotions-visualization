# BEAT – documento di passaggio per un nuovo assistente

Oct 18, 2026 · @franz

## 1. Obiettivo e contesto

Il gruppo sta costruendo una visualizzazione web interattiva sul dataset BEAT (motion capture di gesti durante il parlato) per un corso universitario; questo documento contiene tutto ciò che serve a un nuovo assistente per continuare senza rifare il lavoro già fatto.

**Corso e gruppo**

- Corso CSC\_51052, progetto di data visualization interattiva con D3 o Vega-Lite.
- Gruppo di 3 studenti: Edoardo Paccagnella, Francesco Stefanutti, Leo Shi (il corso ammette gruppi da 2 a 4).
- Laboratorio s09 il 27 novembre 2026, obbligatorio, su D3/Vega-Lite. L'uso dell'AI è ammesso, ma lo studente deve capire D3.
- Scadenza del progetto e formato di consegna: **non noti**. Vanno chiesti all'utente.

**Criteri di valutazione (dal PDF della consegna)**

- Report con la motivazione delle scelte di design.
- Nessun errore grave di design: niente scale arcobaleno, niente grafici a torta, mappature visive corrette.
- Ricchezza e varietà delle rappresentazioni.
- Rappresentazioni avanzate, tra cui l'incertezza (Session 4 del corso).
- Qualità del software: preprocessing dei dati e interattività.

**Scelta del dataset**

- Il gruppo ha valutato due opzioni: F1 (OpenF1, FastF1, Jolpica) e BEAT. Ha scelto BEAT. F1 resta il piano B se BEAT non regge. Fonti F1: [OpenF1](https://openf1.org/docs/), [FastF1](https://docs.fastf1.dev/), [Jolpica](https://github.com/jolpica/jolpica-f1/).
- Fonte BEAT: [github.com/PantoMatrix/BEAT](https://github.com/PantoMatrix/BEAT); i dati sono su Hugging Face, repo `H-Liu1997/BEAT` (tipo dataset).
- Idea del progetto: **"Come attori diversi performano le emozioni? Movimento, variabilità e incertezza"**. L'incertezza (differenze tra attori, variabilità tra sequenze, rumore del neutro) è il filo conduttore e risponde al criterio del corso.

## 2. Come lavorare con l'utente e ambiente

L'utente vuole risposte oneste, in italiano, concise (la chat precedente costava troppi token) e senza cose date per scontate.

**Regole di comportamento**

- Rispondere in italiano, in modo breve e diretto. Evitare ripetizioni e riassunti inutili.
- Distinguere sempre ciò che è verificato dai dati da ciò che è ipotesi (vedi sezione 9). L'utente ha chiesto esplicitamente "non dare nessuna informazione per scontata".
- Spiegare cosa fa un comando o uno script prima di chiedere di lanciarlo.
- L'utente può inviare al massimo 20 file per messaggio.
- Prima di dare un giudizio sul progetto, basarsi sui numeri reali dei file di output, non sulla memoria.

**Cosa può e non può fare il nuovo assistente**

- L'assistente lavora in un ambiente cloud che, nella sessione precedente, **non raggiungeva Hugging Face** (rete limitata ai registri dei pacchetti). Non può scaricare il dataset.
- Quindi: l'utente scarica ed esegue gli script sul proprio computer e rimanda all'assistente i file di output, che sono piccoli.
- L'assistente può leggere i file allegati dall'utente e provare gli script su dati di esempio.

**Ambiente dell'utente**

- Windows, PowerShell, VS Code. Python 3.9.13, numpy 2.0.2, matplotlib 3.9.4, huggingface\_hub 1.8.0.
- Il comando `huggingface-cli` non è nel PATH: si usa Python (`hf_hub_download`, `snapshot_download`).
- Cartella degli script: `C:\Users\frste\OneDrive\Documenti\EP\DV\provaFile2`.
- Cartella dei dati: `C:\dati\beat` (volutamente fuori da OneDrive). Sottocartelle: `hf` (dati scaricati), `out` (risultati del vecchio script), `out_all` (risultati dello script multi-speaker).
- Gli avvisi di Hugging Face sulle richieste non autenticate sono innocui.

**Cosa chiedere subito all'utente**

1. Il file `preprocess_beat_all.py` (non è riportato in questo documento: è lungo 563 righe).
2. Da `C:\dati\beat\out_all`: `report.txt`, `sequences.csv`, `activity_by_group.csv`. Opzionale: `activity_by_joint.csv` (circa 400 KB, da leggere a pezzi).
3. La scadenza del progetto, il formato di consegna e quante ore ha il gruppo.

## 3. Il dataset BEAT: struttura e contenuto

BEAT contiene motion capture del corpo, audio, testo allineato, volto e annotazioni dei gesti per sequenze di parlato; per il progetto usiamo solo la parte inglese, sequenze di parlato (tipo 0).

**Cosa dice il README (non verificato file per file)**

- Circa 76 ore, 30 speaker, 4 lingue (inglese, cinese, spagnolo, giapponese).
- Speaker da 4 ore (secondo il README): 1, 2, 3, 4, 6, 7, 8, 9, 11, 21. Gli speaker da 1 ora hanno una suddivisione diversa, **mai controllata**.
- Su Hugging Face l'utente vede 30 cartelle. Non è stato verificato cosa siano (speaker inglesi, o altre lingue).

**Percorso e nomi dei file (verificato)**

- Percorso nel repo: `beat_english_v0.2.1/beat_english_v0.2.1/<id speaker>/`.
- Nome file: `<id>_<nome>_<tipo>_<seq>_<seq>.<estensione>`, ad esempio `1_wayne_0_100_100.bvh`.
- Tipo `0` = parlato inglese, tipo `1` = conversazione (12 sequenze per speaker, tutte neutre, 380–670 s ciascuna; non usate).
- Ogni sequenza ha 6 file: `bvh`, `csv`, `json`, `txt`, `TextGrid`, `wav`.

**Speaker che abbiamo incontrato (nomi letti dai file)**

| Id | Nome | Id | Nome |
| --- | --- | --- | --- |
| 1 | wayne | 7 | sophie |
| 2 | scott | 8 | catherine |
| 3 | solomon | 9 | miranda |
| 4 | lawrence | 11 | nidal |
| 6 | carla | 21 | ayana |

**Sequenze di parlato per emozione (conteggi dai csv)**

- Speaker 1, 2, 3, 4, 6, 7, 8: neutro 64, happiness 8, anger 8, sadness 6, contempt 8, surprise 8, fear 8, disgust 8 (totale 118).
- Speaker 9: neutro 56, happiness 9, le altre uguali. Speaker 21: neutro 56. Speaker 11: neutro 65, disgust 7.
- Per speaker 9 e 21 mancano alcune sequenze rispetto a 118: **non spiegato**.
- Codici emozione nei csv: 0 neutral (scritto "00\_netural" nei file), 1 happiness, 2 anger, 3 sadness, 4 contempt, 5 surprise, 6 fear, 7 disgust.
- Negli speaker 1 e 2 le sequenze sono in blocchi: 1–64 neutro, 65–72 happiness, 73–80 anger, 81–86 sadness, poi 87–118 per le altre quattro emozioni. Negli speaker 3–21 gli intervalli osservati nei flag coincidono; la selezione però legge sempre l'emozione dal csv.
- Le sequenze durano circa 25–90 s; per emozione circa 6–8 minuti per speaker, circa 65 minuti per il neutro.

**Dimensioni medie per sequenza**

| File | MB |
| --- | --- |
| bvh | 15,4–15,8 |
| json (viso) | 3,3–3,4 |
| wav | 1,9 |
| TextGrid | 0,1 |
| txt, csv | trascurabili |

Uno speaker intero (118 sequenze di parlato) pesa circa 1,85 GB di soli BVH e circa 2,5 GB con wav e json. La cartella di uno speaker con anche le conversazioni pesa circa 5 GB.

## 4. Formato dei file, uno per uno

Tutti i dettagli qui sotto sono stati verificati su file reali (speaker 1 e 2 in dettaglio, gli altri tramite i risultati dello script), salvo dove indicato.

**`.bvh` (movimento dello scheletro)**

- 75 giunti, 120 fotogrammi al secondo. `Hips` ha 6 canali (3 posizioni + 3 rotazioni); gli altri 74 giunti hanno 3 canali di rotazione, nell'ordine X, Y, Z come scritto nel file.
- Le rotazioni sono **locali, relative al giunto padre**. Le posizioni dei giunti non sono nel file: si ricavano con la cinematica diretta (sezione 5).
- La sezione HIERARCHY ha **offset diversi per ogni speaker** (stessi nomi, ordine e canali). Lo scheletro non è un modello universale: ogni BVH va letto con la sua gerarchia.
- 46 giunti sono dita (23 per mano). Nomi esempio: `RightHandRing2`, `LeftHandMiddle2`, `RightHandPinky1`, `RightToeBase`, `LeftToeBaseEnd`, `HeadEnd`.
- Le unità sono probabilmente centimetri (circa 167 unità da testa a piedi): **è un'inferenza**, non scritta nel file.
- Gli angoli sono continui anche oltre ±180°; nessun NaN.
- A volte il numero di righe lette è diverso dai frame dichiarati nell'intestazione (file troncati, vedi sezione 8).

**`.csv` (etichetta della sequenza)**

- Una sola riga: `label,start,end,duration,code`. Esempio: `05_surprise,0.0,57.0,57.0,5`. `code` è il codice emozione (0–7). La durata è in secondi.

**`.TextGrid` (testo parlato)**

- Formato Praat con due livelli: `words` (parole con intervallo di tempo; gli intervalli vuoti sono silenzi) e `phones` (fonemi). Nella sequenza campione da 57 s: 193 intervalli di parole e 621 di fonemi.
- Il testo è quindi disponibile, parola per parola con i tempi. Non è mai stato analizzato; non è stato verificato se i testi si ripetono tra speaker o tra emozioni.

**`.txt` (annotazione dei gesti)**

- Colonne separate da tabulazione: tipo, inizio, fine, durata, punteggio, e per i gesti semantici una sesta colonna con la parola chiave.
- Tipi: `01_beat_align` (gesti ritmici, 5 colonne); `02`–`04` deittici (l/m/h), `05`–`07` iconici, `08`–`10` metaforici; poi `habit`, `need_cut`, `00_nogesture` (non sono gesti).
- I segmenti possono sovrapporsi e alcuni superano la durata della sequenza.
- La frequenza di gesti semantici per minuto cambia molto tra speaker; non si può dire se è lo speaker o chi annota.

**`.json` (volto)**

- Struttura: `{"names": [...], "frames": [...]}` con 51 blendshape (ARKit senza `tongueOut`), circa 60 fps. Ogni frame ha `weights`, `time` e `rotation` (lista sempre vuota).
- **Per ora non è usato per nessuna metrica**, solo per controllare durata e numero di blendshape.

**`.wav` (voce)**

- Mono, 16 kHz. Quasi sempre PCM a 16 bit; almeno una sequenza (speaker 2, seq 1) è float a 32 bit. Il modulo `wave` di Python non legge il float32: lo script legge l'intestazione a mano.

## 5. Metriche e pipeline di preprocessing

Per ogni sequenza lo script ricostruisce lo scheletro dai dati locali e misura quanto si muove ciascuna parte del corpo; questi numeri sono la base di tutte le viste finora previste.

**Pipeline (per ogni BVH)**

1. Leggere la sezione HIERARCHY di quel file (nomi, padre, offset, canali) e le righe di movimento.
2. Costruire per ogni frame la rotazione locale di ogni giunto come prodotto di rotazioni elementari nell'ordine dei canali del file (`R = Rx · Ry · Rz`).
3. Cinematica diretta: `G_j = G_padre · R_j` e `P_j = P_padre + G_padre · offset_j`; la radice usa la posizione del file.
4. Calcolare le velocità (sotto) e riassumerle per giunto (media, mediana, 90° percentile) e per gruppo (media dei giunti del gruppo).
5. Confrontare le durate di csv, bvh, TextGrid, wav, json e segnalare le incoerenze; contare i frame con velocità angolare sopra 2000°/s (solo segnalazione, nessun taglio).

**Le due metriche**

- **Velocità angolare locale** (gradi/s): angolo geodetico tra rotazioni locali consecutive dello stesso giunto, moltiplicato per i frame al secondo. Misura quanto ruota il giunto rispetto al padre.
- **Velocità di posizione nel sistema del bacino** (unità/s): velocità della posizione del giunto espressa nel riferimento di `Hips`, quindi senza traslazione e rotazione del corpo intero.
- **Normalizzazione:** la velocità di posizione si divide per la lunghezza dell'arto superiore dello speaker (somma degli offset di `RightArm`, `RightForeArm`, `RightHand`; tra 62,5 e 80,5 unità a seconda dello speaker, 75,8 per lo speaker 1). Colonna `pos_norm_*`; l'unità è "lunghezze d'arto al secondo".
- **Statistica principale:** la **mediana** nel tempo (`pos_norm_median`), perché è robusta ai picchi di rumore. La media è secondaria.

**Gruppi di giunti**

| Gruppo | Giunti |
| --- | --- |
| testa | `Neck`, `Neck1`, `Head`, `HeadEnd` |
| tronco | `Hips`, `Spine`, `Spine1`, `Spine2`, `Spine3` |
| spalle | `RightShoulder`, `LeftShoulder` |
| braccia | `RightArm`, `LeftArm` |
| avambracci | `RightForeArm`, `LeftForeArm` |
| polsi | `RightHand`, `LeftHand` |
| dita | 46 giunti `*Hand*` (esclusi i polsi) |
| gambe | 12 giunti (`UpLeg`, `Leg`, `Foot`, `ForeFoot`, `ToeBase`, `ToeBaseEnd`, destra e sinistra) |

**Limiti delle metriche (da dichiarare nel report)**

- Nel sistema del bacino la posizione di `Hips` e `Spine` è costante per costruzione: la velocità di posizione di quei giunti è zero. Il gruppo tronco è quindi guidato da `Spine1`–`Spine3`.
- La velocità di posizione delle dita è dominata dal movimento della mano: per l'articolazione vera delle dita conta la velocità angolare.
- Il gruppo gambe comprende anche i passi.
- L'ordine di rotazione `Rx·Ry·Rz` è stato verificato solo visivamente su un frame; è stata verificata anche la simmetria della direzione dei piedi nel sistema dei fianchi (su una sola sequenza).

**Confronto con il neutro (incertezza)**

- Ogni speaker viene confrontato con il proprio neutro: le 64 sequenze neutre danno una fascia di variabilità normale (rumore di riferimento).
- Lo script campiona 8 sequenze neutre equidistanti nel blocco (1, 10, 19, …, 64). Un risultato è considerato netto quando le sequenze emotive cadono tutte fuori dall'intervallo \[minimo, massimo\] del neutro.

## 6. Script, comandi e stato dei dati

Lo script da usare è `preprocess_beat_all.py` (563 righe, funziona su tutti gli speaker da 4 ore); il vecchio `preprocess_beat.py` è limitato agli speaker 1 e 2 e non serve più.

**Cosa fa `preprocess_beat_all.py`**

- Scopre da solo i nomi dei file e le sequenze di parlato di ogni speaker dall'elenco dei file su Hugging Face (`list_repo_files`) e li salva in `out_all/listing.json`.
- Legge l'emozione di ogni sequenza dal suo csv. Per ogni emozione prende al massimo `--per-emotion` sequenze (default 8) equidistanti nel blocco.
- Scarica con `hf_hub_download` in parallelo (`--workers`, default 8). Per default scarica solo `bvh`, `csv`, `txt`, `TextGrid`; con `--extras` anche `wav` e `json`.
- Elabora ogni sequenza dentro un try/except: una sequenza rotta non ferma il resto.
- `--delete-bvh` cancella ogni BVH dopo l'elaborazione. `--skip-download` salta il download e riusa `listing.json`.
- Test: provato offline su file reali di esempio (compresa una sequenza finta troncata e un wav float32) e sui nomi reali dei file; **il download e l'elenco da Hugging Face non erano testabili dall'ambiente dell'assistente**, ma hanno funzionato sul computer dell'utente.

**Comandi**

```
cd C:\Users\frste\OneDrive\Documenti\EP\DV\provaFile2
python preprocess_beat_all.py --root C:\dati\beat
```

Opzioni utili: `--speakers 1,2,3`, `--emotions 0,1,2,3,4,5,6,7`, `--per-emotion 8`, `--extras`, `--delete-bvh`, `--skip-download`. Prova breve: `--speakers 3 --per-emotion 2`.

**File prodotti in `C:\dati\beat\out_all`**

| File | Contenuto |
| --- | --- |
| `report.txt` | Riepilogo, sequenze con segnalazioni, tabelle per speaker, confronto tra speaker |
| `sequences.csv` | Una riga per sequenza (25 colonne): speaker, seq, stem, emotion\_code, emotion, csv\_dur\_s, bvh\_dur\_s, bvh\_frames\_declared, bvh\_frames\_read, textgrid\_dur\_s, wav\_dur\_s, wav\_format, json\_frames, json\_fps, json\_dur\_s, json\_n\_blendshape, n\_joints, scale\_arm, root\_speed\_mean, max\_ang\_speed, max\_ang\_joint, n\_frames\_outlier, n\_semantic\_gestures, n\_beat, flags |
| `activity_by_group.csv` | Una riga per sequenza e gruppo (2400 righe): speaker, seq, emotion\_code, group, n\_joints, ang\_mean, ang\_median, pos\_mean, pos\_norm\_mean, pos\_norm\_median |
| `activity_by_joint.csv` | Una riga per sequenza e giunto (circa 400 KB): speaker, seq, emotion\_code, joint, group, side, ang\_mean, ang\_median, ang\_p90, pos\_mean, pos\_median, pos\_p90, pos\_norm\_mean, pos\_norm\_median |
| `listing.json` | Speaker, nomi e sequenze trovati nel repo |
| `skeleton_check_*.png` | Immagine di controllo dello scheletro (un frame, vista frontale e laterale) |

**Stato dei dati (18 ottobre 2026)**

- Scaricati ed elaborati: 10 speaker (1, 2, 3, 4, 6, 7, 8, 9, 11, 21), 30 sequenze ciascuno = **300 sequenze**: neutro 8 (equidistanti), happiness 8, anger 8, sadness 6. Circa un quarto delle sequenze di parlato di questi speaker.
- File scaricati: `bvh`, `csv`, `txt`, `TextGrid` per tutti. `wav` e `json` solo per speaker 1 e 2 e solo per la prima selezione (sequenze 1–8 e 65–86).
- **Non** ancora elaborati: emozioni 4–7 (contempt, surprise, fear, disgust), le conversazioni, gli altri 20 speaker, qualsiasi metrica su viso, audio, testo e gesti (le annotazioni dei gesti sono solo contate).
- Tempi (stime): circa 2,2 s di elaborazione per una sequenza da 57 s nell'ambiente dell'assistente; download circa 12 MB/s sul computer dell'utente. Spazio: circa 0,47 GB per speaker (30 sequenze, solo BVH e file piccoli); circa 5,5 GB in `C:\dati\beat` in tutto. Il tempo totale della corsa completa sul pc dell'utente non è stato misurato.
- Per includere anche il viso: `--extras` aggiunge circa 5,3 MB per sequenza (circa 1,3 GB per 8 speaker), ma lo script non calcola ancora metriche sul viso.

## 7. Risultati ottenuti finora

Lo stesso nome di emozione produce comportamenti motori molto diversi tra gli attori: è il risultato principale e regge l'idea del progetto. I numeri sono indicativi (8 sequenze per cella, 6 per la sadness), non conclusioni statistiche forti.

**Come leggere le tabelle**

Valore = rapporto tra la media di `pos_norm_median` delle sequenze di quell'emozione e quella del neutro dello stesso speaker. 1,00 = come il neutro; sopra 1 = più movimento. La colonna "Neutro" è il valore assoluto del neutro (lunghezze d'arto al secondo). Fonte: `report.txt` di `out_all`, sezione "Confronto tra speaker".

**Testa**

| Speaker | Neutro | Happiness | Anger | Sadness |
| --- | --- | --- | --- | --- |
| 1 | 0,078 | 1,44 | 1,78 | 0,80 |
| 2 | 0,145 | 1,24 | 1,36 | 0,94 |
| 3 | 0,102 | 0,78 | 0,59 | 0,47 |
| 4 | 0,099 | 1,29 | 0,84 | 0,47 |
| 6 | 0,061 | 1,38 | 0,98 | 0,88 |
| 7 | 0,053 | 1,26 | 1,07 | 0,90 |
| 8 | 0,051 | 1,41 | 1,04 | 1,35 |
| 9 | 0,068 | 1,13 | 1,04 | 0,80 |
| 11 | 0,039 | 0,90 | 0,92 | 0,78 |
| 21 | 0,062 | 2,08 | 1,50 | 1,10 |

**Polsi**

| Speaker | Neutro | Happiness | Anger | Sadness |
| --- | --- | --- | --- | --- |
| 1 | 0,168 | 1,82 | 2,36 | 0,80 |
| 2 | 0,514 | 1,09 | 1,26 | 0,89 |
| 3 | 0,273 | 0,63 | 0,61 | 0,41 |
| 4 | 0,323 | 1,52 | 1,12 | 0,56 |
| 6 | 0,159 | 1,27 | 1,13 | 0,87 |
| 7 | 0,151 | 1,44 | 1,41 | 0,90 |
| 8 | 0,246 | 1,48 | 1,11 | 0,98 |
| 9 | 0,203 | 1,26 | 1,10 | 0,54 |
| 11 | 0,169 | 0,93 | 0,88 | 0,82 |
| 21 | 0,198 | 2,08 | 1,28 | 0,88 |

**Gambe**

| Speaker | Neutro | Happiness | Anger | Sadness |
| --- | --- | --- | --- | --- |
| 1 | 0,090 | 1,46 | 1,85 | 0,66 |
| 2 | 0,267 | 1,38 | 1,56 | 0,85 |
| 3 | 0,164 | 0,84 | 0,50 | 0,36 |
| 4 | 0,111 | 1,23 | 0,77 | 0,40 |
| 6 | 0,100 | 1,52 | 1,04 | 0,88 |
| 7 | 0,050 | 1,34 | 1,03 | 0,95 |
| 8 | 0,066 | 1,57 | 1,01 | 1,49 |
| 9 | 0,077 | 1,14 | 0,96 | 0,75 |
| 11 | 0,050 | 0,84 | 0,95 | 0,81 |
| 21 | 0,078 | 2,43 | 1,48 | 1,03 |

Il gruppo tronco segue lo stesso andamento della testa (rapporti quasi identici).

**Cosa dicono i numeri**

- **Happiness:** più movimento della testa in 7 speaker su 10 (per esempio speaker 21, circa 2,1 volte il neutro, con tutte le 8 sequenze sopra il massimo del neutro). Eccezioni: speaker 3 (0,78), 11 (0,90) e, quasi neutro, 9.
- **Anger:** molto eterogenea. Aumenta in speaker 1, 2, 21; resta come il neutro in 6, 7, 9, 11; **diminuisce** in speaker 3 (0,61 con la mediana; tutte e 8 le sequenze sotto il minimo del neutro) e 4 (0,86).
- **Sadness:** riduce il movimento in circa 6 speaker su 10 (speaker 3 e 4 a circa 0,47 sulla testa). Speaker 2, 6, 7 restano vicini al neutro; speaker 8 e 21 salgono (speaker 8 ha dati rumorosi, vedi sezione 8).
- **Speaker 1** è il caso "da manuale": anger circa 2,4 volte il neutro sui polsi, sadness 0,8. **Speaker 2** è molto più attivo nel neutro (polsi 0,514 contro 0,168) e quasi non cambia con la sadness.

**Rumore del neutro (incertezza di riferimento)**

- Il neutro varia anche del ±25% tra sequenze: speaker 2, testa, da 0,103 a 0,184; speaker 1, testa, da 0,061 a 0,093. Rapporti come 0,9 o 1,1 non permettono di dire che l'emozione abbia un effetto.
- Conteggio delle sequenze emotive fuori dall'intervallo \[minimo, massimo\] del neutro (testa): per esempio speaker 1 happiness 7/8 sopra, anger 8/8 sopra, sadness 3/6 sotto; speaker 3 anger 8/8 sotto, sadness 6/6 sotto; speaker 21 happiness 8/8 sopra.

**Andamento dentro i blocchi (ipotesi, non verificata)**

- Con la correlazione di Spearman tra numero di sequenza e attività della testa: nell'anger tutti i 10 speaker hanno correlazione positiva (da 0,17 a 0,88), nella sadness 9 su 10, nel neutro 8 su 10 hanno correlazione negativa. Con 6–8 punti per blocco nessuna singola correlazione è forte.
- Esempio: speaker 2, sadness, mediana della testa da 0,087 (seq 81) a 0,170 (seq 86), contro un neutro tra 0,109 e 0,145; anche la happiness dello speaker 2 sale da 0,153 a 0,213.
- Non si sa se dipenda dall'attore che entra nell'emozione, dalla fatica o dal testo letto. Non si sa nemmeno se il numero di sequenza coincida con l'ordine di registrazione.

**Anomalia non spiegata**

- Speaker 1, sadness: la velocità angolare delle dita è più alta del neutro in tutte e 6 le sequenze (circa 25 contro 18 gradi/s) mentre la velocità di posizione è uguale.

## 8. Anomalie e qualità dei dati

Su 300 sequenze, 194 hanno almeno una segnalazione; quasi tutte sono pochi frame con velocità angolare sopra 2000°/s, ma ci sono due problemi concreti: lo speaker 8 e i file BVH troncati.

**Frame con velocità angolare sopra 2000°/s**

- Di solito 1–13 frame su 5000–10000, quasi sempre su giunti delle dita (`Ring2`, `Middle2`), anche nel neutro (media 0,9–1,4 per sequenza negli speaker 1 e 2).
- Ipotesi, **non verificata**: rumore di tracciamento delle dita. Potrebbe anche essere movimento reale molto veloce.
- Caso sicuramente anomalo: speaker 1, seq 68, `RightToeBase` a 14.942°/s (circa 125° in un frame), 8 frame sospetti.
- Scelta: usare la **mediana** come metrica principale e **non tagliare** i dati; i frame sospetti restano segnalati.

**Speaker 8: rumore di tracciamento**

| Speaker | Frame sospetti per sequenza (media) | Massimo |
| --- | --- | --- |
| 8 | 66,0 | 118 |
| 21 | 6,8 | 51 |
| 3 | 3,7 | 27 |
| 1 | 3,0 | 13 |
| 4 | 2,7 | 12 |
| 2 | 1,5 | 7 |
| 9 | 1,3 | 13 |
| 6 | 1,0 | 9 |
| 11 | 0,9 | 8 |
| 7 | 0,4 | 5 |

- Per lo speaker 8 il picco massimo è su `RightForeArm` in 14 sequenze su 30, cioè su un avambraccio e non su un dito. La sua lunghezza d'arto è la più piccola (62,5).
- Il suo risultato sulla sadness (1,35–1,49 volte il neutro) va in controtendenza e va trattato con sospetto. Proposta: tenerlo, segnarlo come "qualità dubbia" e controllare che le conclusioni reggano anche senza di lui. Per capire se è rumore o movimento vero bisogna guardare il suo scheletro (finora esiste solo l'immagine di una sequenza).
- Speaker 21 ha 51 frame sospetti nel caso peggiore, con picchi anche su `Neck`.

**File BVH con meno righe di quelle dichiarate**

- 23 sequenze su 300 hanno un numero di righe diverso dal dichiarato; 22 hanno meno righe (da 4 a 307 frame persi, mediana circa 75). Una (speaker 4, seq 1) ne ha di più: 8836 contro 8657.
- Le sequenze di numero 1, 64, 72, 80, 86 hanno 5, 5, 5, 3, 3 casi: cadono ai bordi dei blocchi emotivi. Ipotesi, non verificata: i tagli della registrazione cadono lì.
- Casi con perdita sopra 100 frame: speaker 1 seq 72 (214), speaker 3 seq 72 (218), speaker 7 seq 72 (307) e seq 86 (247), speaker 8 seq 64 (211), speaker 9 seq 64 (119), speaker 21 seq 64 (175) e seq 72 (103), speaker 7 seq 80 (112), speaker 9 seq 1 (232).
- Per scarti sotto 100 frame l'effetto sulle mediane è trascurabile. Le sequenze restano nei dati, marcate dal campo `flags`.

**Altre incoerenze di durata**

- 9 sequenze hanno durata del BVH diversa dal csv di più di 1 s (la maggior parte tra quelle troncate; altri casi: speaker 6 seq 46 (BVH e TextGrid 62 s contro csv 60 s) e speaker 4 seq 1 (BVH con più righe del dichiarato)).
- Speaker 2, seq 1: è l'unica con wav float32 e con durata del csv non intera (63,908 s); le durate di BVH, wav e json differiscono di 0,2–0,4 s. Sequenza registrata o esportata in modo un po' diverso, non grave.
- Il json di quella sequenza ha 3848 frame a circa 60 fps, quindi normale. Il sospetto precedente sul "peso doppio" del file non è sostenuto dai dati.
- Mancano alcune sequenze negli speaker 9 e 21 rispetto a 118 (sezione 3): non spiegato.

## 9. Fatti verificati, ipotesi e limiti

L'utente ha chiesto di non presentare supposizioni come fatti: questa sezione separa ciò che i dati mostrano da ciò che è solo plausibile.

**Verificato sui dati (file reali o output dello script)**

- Struttura dei file e nomi (6 file per sequenza; speaker 1 e 2 in dettaglio, gli altri 8 tramite i nomi trovati dallo script).
- 75 giunti, 120 fps, 46 giunti di dita; gli offset del BVH cambiano da speaker a speaker.
- 51 blendshape nel json; il campo `rotation` è sempre vuoto.
- Conteggi di sequenze per emozione (dai csv) per i 10 speaker.
- Tutti i valori delle tabelle della sezione 7 e le anomalie della sezione 8.
- Il TextGrid contiene parole e fonemi con i tempi (letto su una sequenza).
- Per speaker 1 e 2 il wav quasi sempre PCM 16 bit; una sequenza float32.

**Non verificato o solo inferito**

- Che le unità del BVH siano centimetri (inferenza dall'altezza).
- Che l'ordine di rotazione `Rx·Ry·Rz` sia corretto per tutti i giunti: controllo visivo su un frame e simmetria dei piedi su una sequenza.
- Che il numero di sequenza coincida con l'ordine di registrazione.
- Che le emozioni siano recitate su richiesta e registrate a blocchi di numero fisso (suggerito dalla struttura, non dal contenuto): possibile effetto di ordine o fatica.
- Che gli speaker da 1 ora e le altre lingue abbiano la stessa struttura.
- Che i frame sopra 2000°/s siano rumore delle dita.
- Che il testo letto sia uguale tra sequenze o speaker.
- Che le annotazioni dei gesti siano confrontabili tra speaker (non si può separare l'effetto dello speaker da quello di chi annota).

**Limiti del progetto**

- 10 speaker su 30, 4 emozioni su 8, un quarto delle sequenze di questi speaker: i risultati sono indicativi.
- 6–8 sequenze per cella: nessuna statistica forte; le viste devono mostrare le singole sequenze e la fascia del neutro.
- Le metriche misurano quantità di movimento per parte del corpo; non misurano il significato dei gesti né la qualità dell'interpretazione dell'emozione.
- Con pochi attori (anche con 10) "variabilità tra attori" va dichiarata come osservazione su questo campione, non come legge generale.
- Un'alternativa già considerata per evitare troppa dipendenza da questi dati: tornare a F1 (piano B).

## 10. Progetto di visualizzazione

I dati attuali bastano per 4–5 viste ben collegate; la storia da raccontare è "stessa emozione, strategie motorie diverse tra attori, e quanta incertezza resta". Meglio poche viste collegate che molte separate.

**Viste proposte**

| Vista | Cosa mostra | Dati | Stato |
| --- | --- | --- | --- |
| Griglia speaker × emozione | Rapporto con il neutro per ogni speaker ed emozione, con la fascia del neutro e i punti delle singole sequenze | `activity_by_group.csv` | Dati pronti |
| Matrice emozione × parte del corpo | 8 gruppi di giunti, colori divergenti rispetto al neutro, incertezza codificata (per esempio opacità o barra di intervallo) | `activity_by_group.csv` | Dati pronti |
| Silhouette del corpo | Figura SVG colorata per gruppo, collegata alla matrice (clic su una parte filtra le altre viste) | `activity_by_group.csv` | Dati pronti, da disegnare |
| Strip plot per speaker | Una riga per speaker, punti = sequenze, con intervallo; mostra anche l'andamento dentro il blocco | `activity_by_group.csv` | Dati pronti |
| Timeline di una sequenza | Velocità per gruppo nel tempo, parole del `TextGrid`, segmenti gesto del `.txt`, eventualmente intensità della voce | Serie temporali per frame | **Da estrarre** (non esistono ancora) |
| Animazione dello scheletro | Scheletro di una sequenza scelta | Posizioni per frame (da BVH, ridotte a circa 30 fps) | **Da estrarre** |
| Opzionali | Matrice di correlazione tra gruppi; barre impilate per tipi di gesto (un Sankey sarebbe troppo scarso); proiezione UMAP/t-SNE delle sequenze | CSV attuali / `.txt` | Da valutare |

**Come codificare l'incertezza (criterio del corso)**

- Mostrare sempre le singole sequenze (6–8 punti) e non solo la media. Niente violini su 8 punti.
- Mostrare la fascia \[minimo, massimo\] del neutro dello speaker come rumore di riferimento; un effetto vale solo se i punti ne escono.
- Mostrare il numero di sequenze (n) in ogni cella e la variabilità tra speaker.
- Segnare gli speaker o le sequenze con qualità dubbia (speaker 8, file troncati).

**Regole di design da rispettare**

- Nessuna scala arcobaleno e nessun grafico a torta (sono errori gravi per il corso).
- Rapporti rispetto al neutro: scala divergente centrata su 1. Poiché sono rapporti moltiplicativi, valutare una scala logaritmica (per esempio log2) in modo che 0,5 e 2 siano simmetrici.
- Palette adatte ai daltonici e testo leggibile in tema chiaro e scuro.
- Il report deve spiegare perché ogni vista è stata scelta e come è codificata l'incertezza.

**Esportazione dei dati per D3**

- Convertire i CSV in JSON o CSV piccoli e puliti (per esempio un file per le viste di riepilogo con rapporti, n e intervalli per speaker × emozione × gruppo). Le serie temporali e le posizioni dello scheletro vanno estratte con uno script apposito solo per le poche sequenze mostrate.
- Il lab s09 del 27 novembre 2026 è obbligatorio su D3/Vega-Lite: conviene prototipare almeno la griglia in D3 prima di quella data.

## 11. Prossimi passi e decisioni aperte

Il passo già concordato con l'utente è esportare i dati in formato D3 e costruire un primo prototipo (griglia speaker × emozione, matrice e silhouette collegate); le altre voci dipendono da risposte dell'utente.

**Ordine consigliato**

1. Chiedere all'utente la scadenza, il formato di consegna e le ore disponibili per persona, e verificare che il piano sia realistico.
2. Decidere come trattare lo speaker 8 (tenerlo segnato, escluderlo, o guardarne lo scheletro).
3. Esportare dai CSV un JSON per D3 con rapporti, n, intervalli del neutro e singole sequenze per speaker × emozione × gruppo.
4. Prototipare in D3 la griglia speaker × emozione, poi matrice e silhouette collegate.
5. Solo dopo: timeline di una sequenza (richiede uno script che estragga le serie temporali per frame) e animazione dello scheletro.
6. Scrivere il report con le scelte di design, l'incertezza e le limitazioni della sezione 9.

**Decisioni aperte**

- Estendere l'analisi alle altre 4 emozioni (`--emotions 0,1,2,3,4,5,6,7`) o restare su 4? Più emozioni aumentano il tempo e lo spazio (circa il doppio) ma arricchiscono la matrice.
- Aggiungere il viso (json, `--extras`) e una metrica sul viso, per esempio attività media dei blendshape per gruppo (bocca, occhi, sopracciglia)? Richiede un'aggiunta allo script.
- Aggiungere testo e gesti (TextGrid, `.txt`) alla timeline: dati già scaricati per tutti gli speaker elaborati.
- Controllare se gli speaker da 1 ora e le altre lingue hanno la stessa struttura (servirebbe un elenco dei file di una cartella).
- Piano B: se BEAT non regge, tornare a F1.
- Se il numero di sequenza è l'ordine di registrazione: potrebbe verificarsi leggendo i README o la documentazione del dataset; finora non è stato controllato.

## 12. Errori passati da non ripetere

Nella chat precedente l'assistente ha commesso errori che l'utente ha dovuto notare; questa lista serve a non ripeterli.

**Affermazioni corrette lungo il percorso**

- Il neutro ha **64** sequenze (non circa 65).
- Le dita sono **46** giunti (non circa 40).
- Lo scheletro non è un modello universale: gli offset cambiano per speaker.
- I blendshape sono **51** (non 52); il campo `rotation` del json è sempre vuoto.
- L'avviso su angoli non "unwrapped" era inutile: gli angoli sono continui.
- Una presunta "anomalia audio" (wav da 128 s) era sbagliata: nasceva dall'assumere WAV a 16 bit, mentre quel file è float32.

**Errori di codice**

- Il primo script usava il modulo `wave` di Python e si è fermato su un WAV float32 (`wave.Error: unknown format: 3`). Ora l'intestazione WAV si legge a mano.
- Una versione dello script sul disco dell'assistente risultava diversa da quella inviata all'utente, con origine ignota. Lezione: dire sempre quale versione si manda e provarla prima di consegnarla.
- Il più recente dei risultati dell'utente è stato ottenuto con `preprocess_beat_all.py`; i numeri della sezione 7 vengono da lì (neutro campionato su tutto il blocco), quindi differiscono leggermente da quelli del primo test su 8 sequenze neutre consecutive.

**Regole pratiche**

- Non dare per scontato nulla sui dati: leggere i file, controllare i conteggi, citare il file di provenienza.
- Non citare numeri a memoria: ricalcolarli dai CSV (`pandas`) o dire che sono stime.
- Se una domanda dell'utente è "su cosa lo dici?", rispondere distinguendo README, dati reali e inferenza.
- Per grandi file (come `activity_by_joint.csv`) leggere a pezzi o con codice, non per intero.
- Fare riferimento ai file per nome; l'utente può non avere gli stessi percorsi dell'assistente.
