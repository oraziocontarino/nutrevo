# Scansione di un cilindro: protocollo a rotazione (sweep)

Decisioni dell'Orchestratore del 2026-12-20. Riferimento per gli agenti di questa ondata e per la
successiva. Stato: **ondata 1 e 2 in corso**, ondata 3 (cucitura a livello di immagine) decisa ma
rinviata e gated da misura.

## Il problema, misurato

L'utente inquadra un oggetto **cilindrico** (lattina, barattolo). Il protocollo attuale chiede
l'opposto di ciò che serve:

- `frameGate.ts` **scarta ogni fotogramma mosso** (`MAX_STILL_DRIFT`);
- il mirino dice «Tieni fermo» / «resta fermo»;
- un cilindro tenuto fermo mostra **sempre la stessa fascia** di etichetta: la ricetta, che occupa
  60–90° del perimetro, non entra mai tutta in un fotogramma fermo;
- se l'utente ruota — il gesto naturale — **ogni fotogramma è "moving" e viene buttato**: zero
  fotogrammi raccolti, zero letture, esito `unreadable`. Questo è il difetto segnalato.

Sul cilindro la raccolta **deve** avvenire durante il movimento. La rotazione è il gesto, non il
nemico.

## Cosa è già stato misurato (non lo si re-inventa)

Dai banchi precedenti (`capturePipeline.test.ts`, `tools/ocrbench/run.mts`, sezioni in
`STATUS.md`):

1. **La binarizzazione (Sauvola) peggiora** il recupero testo: crop nudo **14/24**, allargamento di
   contrasto **11/24**, Sauvola **10/24**. `tesseract` binarizza meglio e da sé. → **Niente
   binarizzazione, niente contrasto nel preprocessing.** Resta la sola scala di grigi, già nel
   pipeline di cattura.
2. **L'upscaling oltre `MAX_UPSCALE = 2` non aggiunge informazione.** Il ritaglio non va ingrandito
   più di così.
3. Una lettura costa 0,03–0,74 s misurata su Mac; il vincolo non è il tempo di lettura.
4. `ocr.native.ts` è uno **stub dichiarato** (ML Kit non agganciato): il web è l'unico banco di
   prova reale dell'OCR. L'app mobile dedicata arriverà dopo le licenze; l'algoritmo va provato qui.

## Il protocollo nuovo (ondata 1)

```
idle ──primo fotogramma──► arming (1 s, invariato) ──► collecting (5 s di SWEEP)
  ▲                                                      │  l'utente RUOTA lentamente la confezione
  │                                                      ▼
  └── reset ── done/failed ◄── recognising: per ogni fotogramma tenuto,
                                       banda centrale → OCR → merge per accordo
```

Durante `collecting` (nome della fase resta, cambia il significato):

- Il cancello di qualità **non misura più l'immobilità**: `too_dark` e `no_contrast` restano, la
  deriva (`drift`/`MAX_STILL_DRIST`/**`"moving"` fuori dall'enum**) **si elimina** con tutta la sua
  storia. Il fotogramma buono si chiama `clear`.
- Ogni `clear` entra in candida: `capture()` + `sharpnessOf` (già gratis sul ritaglio).
- **Selezione per bucket temporali**: la finestra di 5 s è divisa in **4 bucket** da 1,25 s; per
  bucket si tengono i **3 più nitidi**. Totale `COLLECT_KEEP = 12`. Il bucket garantisce che i
  fotogrammi tengano **angoli diversi** — la classifica globale per sola nitidezza prenderebbe
  tre volte lo stesso angolo.
- A zero il conto: fotocamera chiusa (invariato). `READINGS_PER_SCAN = 6` (i 6 migliori tra i 12,
  sempre ordinati per nitidezza ma **uno per bucket finché ce ne sono** — l'ordine di lettura
  copre l'angolo prima della nitidezza), `RECOGNISE_CEILING_MS = 90_000` (30 + 6×10).
- **Banda centrale**: ogni lettura OCR non prende l'intero ritaglio del mirino ma la **fascia
  verticale centrale** — `BAND_WIDTH_RATIO = 0.55` della larghezza, altezza piena. Motivo: su un
  cilindro la stampa fuori dalla fascia frontale è compressa dalla curvatura e illeggibile;
  tagliarla via costa un `drawImage` e **impedisce alle parole-spazzatura dei bordi di
  accordarsi fra due fotogrammi** e di avvelenare l'unione. Il ritaglio è una funzione pura di
  geometria (`band.ts`); l'applicazione su canvas vive nel gemello web `ocr.ts` (Metro non la
  vede).
- **Unione per accordo (`mergeReadings.ts`) resta la legge**: sul sweep ogni zona di etichetta
  attraversa la banda frontale in 2–4 fotogrammi, quindi l'accordo fra letture è più forte di
  prima, non più debole. Soglia 0,6 invariata finché la misura non la smentisce.
- `textGate`, raffinamento in backend, `grounding`, limiti, codice a barre che vince: **invariati**.
  Nessun cambiamento di contratto, nessuna rotta nuova, nessuna riga di `openapi.json`.

## Le parole (ondata 1, `@nutrevo/i18n`)

- `hold_still` e `holding` **fuori** da `ViewfinderStatus` (insegnano il gesto sbagliato). Nuova
  chiave positiva `turning`: mentre si raccoglie e il fotogramma è buono → «Così, ruota
  lentamente». Base durante il conto, fotogramma buono o ignoto → `rotate` «Ruota lentamente la
  confezione». Una chiave, uno stato.
- `too_dark` e `move_closer` restano identici; `countdownHint` del conto: «Tieni la confezione nel
  riquadro» → «Ruota lentamente la confezione nel riquadro».
- Regola del progetto: **l'interfaccia non promette ciò che non fa** — sparisce ogni invito alla
  fermata, e nessuna frase dice «ho letto tutto il giro».

## L'animazione guida (ondata 2)

Sostituisce il riquadro bianco opaco **dentro `BarcodeScanner`**, web e mobile, stesse props
(`scannerContract.ts` invariato):

- **Il gesto che l'algoritmo chiede è ruotare la confezione tenendo fermo il telefono** (il
  telefono che scorre sul cilindro introdurrebbe mosso su tutta l'immagine; il polso ruota la
  scatola, la fotocamera resta stabile e i bucket temporali funzionano). L'animazione mostra
  quindi un **cilindro bianco che ruota** con una **fascia verticale chiara che lo attraversa**
  nel verso della rotazione — la stessa fascia che `band.ts` taglia dal fotogramma — freccia di
  verso, e il conto alla rovescia che resta dove sta.
- SVG/CSS animato sul web (niente GIF: peso e sgranatura su fondo video), `Animated` nativo sul
  gemello mobile. **`prefers-reduced-motion`**: versione statica (fascia + frecce). Overlay
  decorativo: `aria-hidden`, mai un comando dentro l'inquadratura (regola esistente).
- **Vincolo duro**: la geometria di `viewfinderWindow.ts` (`VIEWFINDER_WINDOW`, `viewfinderCrop`)
  **non cambia di un pixel** — lì sopra ci sono test di pipeline di cattura già misurati.

## Cucitura a livello di immagine (ondata 3 — decisa, rinviata, gated)

L'«appiattimento» vero (panorama del cilindro per feature matching / OpenCV.js, ~8–10 MB) è
**accettato nel peso dall'utente** ma parte solo se la misura lo chiede, perché:

- il merge a livello di testo è l'equivalente onesto del "unire i frame" per il nostro scopo
  (ricavare marca+nome+ricetta, non l'immagine del prodotto);
- il banco `capturePipeline.test.ts` impone che ogni preprocessing sia **misurato contro nudo**
  prima di essere spedito — la stessa disciplina decide lo stitching;
- OpenCV.js si aggiunge agli asset **nostri** (pattern del plugin `nutrevo-tesseract-assets`,
  niente CDN) solo quando serve.

**Cancello per riaprire la decisione (dai numeri del pannello di diagnostica in uso reale):**
se con il sweep completo `framesKept ≥ 8` ma il testo unito continua a non superare `textGate`
su cilindri veri → si costruisce l'ondata 3. Finché il guasto è «0 fotogrammi buoni» o il motore,
la colpa non è della cucitura.

## Banco di prova dell'ondata 1

`bench/scene.ts` cresce di una scena **«rotazione»**: una striscia larga (etichetta completa:
marca, nome, «Composizione: …») da cui si tagliano **N finestre scorrevoli** con leggero mosso —
il cilindro che gira riproduce esattamente una sequenza di finestre che scorrono su una fascia.
Affermazione del banco, sul modello delle precedenti: marca e nome recuperati **X/N con la
finestra piena singola**, **Y/N con banda + bucket + merge**. Il numero va nel rapporto.

## Accettanza (verde per dire «fatto»)

- `npx nx run-many -t typecheck lint test -p @nutrevo/business-logic @nutrevo/i18n
  @nutrevo/design-system @nutrevo/web`
- `npm run test:e2e` (chromium **e** webkit, percorso scansione aggiornato; nessun
  `waitForTimeout`)
- Test TDD: ogni file nuovo/ cambiato è passato dal rosso al verde, dichiarato nel rapporto.
- Nessun `any`/`as`, nessun `fetch`, nessuna frase in business-logic o nei contratti, chiavi
  `ViewfinderStatus` ↔ `scanViewfinder` coperte dal compilatore.
