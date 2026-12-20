/**
 * Quello che è successo davvero durante l'ultima lettura, in numeri.
 *
 * ## Perché questo file esiste
 *
 * Perché la lettura del fronte non funziona su un telefono che non è qui, e
 * **non sappiamo che cosa legge**. Tre segnalazioni, due diagnosi sbagliate, e
 * ogni volta l'ipotesi era nostra: il tremolio della mano, la lentezza
 * dell'iPhone. Nessuna delle due era misurata, perché sul dispositivo non c'era
 * niente da misurare — gli asset arrivano, al server non arriva una sola
 * richiesta, e in mezzo c'è il buio.
 *
 * Lo stesso errore l'abbiamo già pagato lato server, quando la catena dei sei
 * gradini scriveva a `debug` con il logger a `info`. Lì si poteva almeno
 * leggere Mongo. Qui no.
 *
 * ## Le regole di questi numeri
 *
 *  - **Non escono dal dispositivo.** Nessuna telemetria, nessuna chiamata,
 *    niente nei log del server: si guardano sullo schermo e, se serve, si
 *    fotografa lo schermo. È lo stesso confine della scansione — l'immagine non
 *    parte, e nemmeno il racconto di che cosa c'era dentro.
 *  - **Si raccolgono solo quando qualcuno guarda.** `useOcrScan` li mette
 *    insieme soltanto dopo che il pannello è stato aperto almeno una volta in
 *    questa sessione: misurare la geometria di un fotogramma costa un calcolo
 *    di layout, quattro volte al secondo, sotto una fotocamera viva.
 *  - **Il testo grezzo è un dato, non un messaggio.** Viene dalla fotografia di
 *    una scatola che non abbiamo scelto noi: si mostra come testo e non si
 *    interpreta mai.
 *
 * Questo file non ha React dentro: è una forma e due funzioni pure, così il
 * test può chiedergli le cose senza montare niente.
 */
import type { FrameVerdict } from "./frameGate.js";
import type { RefineRefusal, RefineVerdict } from "./textGate.js";
import type { ScanFailure, ScanPhase } from "./scanPhase.js";

/**
 * La geometria vera, quella che da uno screenshot dice se il ritaglio cade dove
 * deve.
 *
 * L'aritmetica di `viewfinderCrop` è giusta e provata; quello che su iOS può non
 * esserlo sono **gli ingressi**. `videoWidth × videoHeight` è l'orientamento che
 * il sensore dichiara, non quello che si vede, e una fotocamera in verticale che
 * annuncia 1920×1080 dentro un elemento alto e stretto produce un ritaglio
 * legittimo e sbagliato. Nessuno di questi numeri si può dedurre da qui: vanno
 * letti dove nascono.
 *
 * Dichiarata di nuovo in `@nutrevo/design-system` (`scannerContract.ts`), come
 * `CapturedPicture`, perché i due pacchetti non possono importarsi: è la app il
 * posto in cui le due forme si incontrano, quindi una che diverge ferma il
 * typecheck della app.
 */
export interface ScanGeometry {
  /** Il flusso, nei suoi pixel. */
  readonly videoWidth: number;
  readonly videoHeight: number;
  /** L'elemento che lo mostra, in pixel CSS. */
  readonly elementWidth: number;
  readonly elementHeight: number;
  /** Quanto vale un rem qui: il tetto della finestra è scritto in rem. */
  readonly remPx: number;
  /** Il ritaglio che ne esce, nei pixel del flusso. */
  readonly cropX: number;
  readonly cropY: number;
  readonly cropWidth: number;
  readonly cropHeight: number;
  /** E quanto diventa grande dopo l'ingrandimento: è quello che si legge. */
  readonly canvasWidth: number;
  readonly canvasHeight: number;
}

/** Una lettura, con quello che è costata e quello che ha prodotto. */
export interface ScanReadingTrace {
  /** Quanto è durata. */
  readonly ms: number;
  /** Se la scadenza l'ha tagliata: tempo speso senza niente in mano. */
  readonly expired: boolean;
  /** Quanti caratteri ha prodotto. Zero è la risposta più interessante. */
  readonly characters: number;
  /**
   * Il testo grezzo. **Dato non fidato**: è la fotografia di una scatola, letta
   * da una macchina. Si mostra, non si interpreta.
   */
  readonly text: string;
}

/**
 * Perché un fotogramma non è entrato nella raccolta. I motivi del cancello,
 * che dal 20 dicembre 2026 sono due sole: col protocollo a rotazione il mosso
 * non è più un motivo — è il gesto (SCAN-SWEEP.md).
 */
export type FrameRejection = Exclude<FrameVerdict, "clear">;

/** Tutti, per il pannello che li elenca sempre, anche quando sono a zero. */
export const FRAME_REJECTIONS: readonly FrameRejection[] = [
  "too_dark",
  "no_contrast",
];

/** L'ultima scansione, come la si guarda. */
export interface ScanDiagnostics {
  /** Se si stanno raccogliendo. Falso finché nessuno ha aperto il pannello. */
  readonly on: boolean;
  /** L'ultima geometria misurata, o `null` se non ne è arrivata nessuna. */
  readonly geometry: ScanGeometry | null;
  /** Quanti fotogrammi la fotocamera ha consegnato. */
  readonly framesSeen: number;
  /** Quanti ne sono entrati nella raccolta. */
  readonly framesKept: number;
  /** E gli altri, per motivo del cancello. */
  readonly rejected: Readonly<Record<FrameRejection, number>>;
  /**
   * Fotogramma buoni scartati dalla selezione: il loro bucket teneva già tre
   * immagini più nitide. Non è un giudizio del cancello e non va confuso con
   * gli altri due numeri — è la tassa della rotazione, e senza questa riga
   * `framesSeen` smetterebbe di quadrare.
   */
  readonly outOfBucket: number;
  /** Le letture, in ordine. */
  readonly readings: readonly ScanReadingTrace[];
  /** Il testo dopo `mergeReadings`, o `null` se non si è arrivati fin lì. */
  readonly mergedText: string | null;
  /** E che cosa ne ha detto il cancello del testo, con la regola che ha deciso. */
  readonly verdict: RefineVerdict | null;
}

/** Niente ancora, o niente mai: è anche quello che si vede a pannello spento. */
export const noDiagnostics: ScanDiagnostics = {
  on: false,
  geometry: null,
  framesSeen: 0,
  framesKept: 0,
  rejected: { too_dark: 0, no_contrast: 0 },
  outOfBucket: 0,
  readings: [],
  mergedText: null,
  verdict: null,
};

/**
 * La stessa cosa mentre la si riempie.
 *
 * Mutabile di proposito: vive in un `ref` e cambia quattro volte al secondo
 * sotto una fotocamera viva, dove un ridisegno per fotogramma è l'unico errore
 * di prestazioni che questa schermata non si può permettere. Si pubblica a
 * fotogrammi fermi — il battito del conto alla rovescia, che ridisegna comunque.
 */
export interface DiagnosticsDraft {
  geometry: ScanGeometry | null;
  framesSeen: number;
  framesKept: number;
  rejected: Record<FrameRejection, number>;
  outOfBucket: number;
  readings: ScanReadingTrace[];
  mergedText: string | null;
  verdict: RefineVerdict | null;
}

/** Una scansione nuova parte da zero: la precedente non è più l'ultima. */
export function newDraft(): DiagnosticsDraft {
  return {
    geometry: null,
    framesSeen: 0,
    framesKept: 0,
    rejected: { too_dark: 0, no_contrast: 0 },
    outOfBucket: 0,
    readings: [],
    mergedText: null,
    verdict: null,
  };
}

/** Una copia immutabile, che un componente può tenere senza vederla cambiare. */
export function snapshotOf(draft: DiagnosticsDraft): ScanDiagnostics {
  return {
    on: true,
    geometry: draft.geometry,
    framesSeen: draft.framesSeen,
    framesKept: draft.framesKept,
    rejected: { ...draft.rejected },
    outOfBucket: draft.outOfBucket,
    readings: [...draft.readings],
    mergedText: draft.mergedText,
    verdict: draft.verdict,
  };
}

/**
 * Le righe del pannello, una per fatto.
 *
 * L'ordine è quello in cui si legge una diagnosi: dove siamo, dove cade il
 * ritaglio, che cosa è passato dalla fotocamera, che cosa ne è uscito.
 */
export const SCAN_DIAGNOSTIC_KEYS = [
  "phase",
  "failure",
  "video",
  "element",
  "remPx",
  "crop",
  "canvas",
  "framesSeen",
  "framesKept",
  "tooDark",
  "noContrast",
  "outOfBucket",
  "readings",
  "mergedChars",
  "verdict",
] as const;

export type ScanDiagnosticKey = (typeof SCAN_DIAGNOSTIC_KEYS)[number];

/**
 * Le parole che una riga può portare, come chiavi.
 *
 * `business-logic` non sa l'italiano, e un pannello di diagnostica non è una
 * deroga: anche qui il valore che è una parola viaggia come chiave e la app la
 * traduce con `@nutrevo/i18n`. «unknown» è la misura che non c'è stata,
 * «none» il fatto che non si è verificato, «worth» il testo che è passato.
 */
export type ScanDiagnosticWord =
  ScanPhase | ScanFailure | RefineRefusal | "none" | "unknown" | "worth";

/**
 * Una riga: la sua etichetta come chiave, e o un valore di soli numeri o una
 * parola come chiave. Mai tutt'e due, e mai una frase.
 */
export interface ScanDiagnosticFact {
  readonly key: ScanDiagnosticKey;
  /** Numeri e segni, già disposti. Vuoto quando la riga porta una parola. */
  readonly value: string;
  /** La parola, come chiave, o `null` quando la riga porta dei numeri. */
  readonly word: ScanDiagnosticWord | null;
}

/** Due numeri come li legge un occhio: «1920 × 1080». */
function pair(width: number, height: number): string {
  return `${String(Math.round(width))} × ${String(Math.round(height))}`;
}

export interface ScanDiagnosticInput {
  readonly diagnostics: ScanDiagnostics;
  readonly phase: ScanPhase;
  readonly failure: ScanFailure | null;
}

/**
 * I fatti dell'ultima lettura, pronti da mettere in tabella.
 *
 * Le etichette e le parole le mette la app: qui escono chiavi e numeri, come
 * per ogni altra cosa che attraversa questo pacchetto.
 */
export function scanDiagnosticFacts(
  input: ScanDiagnosticInput,
): readonly ScanDiagnosticFact[] {
  const { diagnostics: scan, phase, failure } = input;
  const geometry = scan.geometry;

  const word = (
    key: ScanDiagnosticKey,
    value: ScanDiagnosticWord,
  ): ScanDiagnosticFact => ({ key, value: "", word: value });
  const measured = (
    key: ScanDiagnosticKey,
    value: string,
  ): ScanDiagnosticFact =>
    geometry === null ? word(key, "unknown") : { key, value, word: null };
  const counted = (
    key: ScanDiagnosticKey,
    value: number,
  ): ScanDiagnosticFact => ({ key, value: String(value), word: null });

  return [
    word("phase", phase),
    failure === null ? word("failure", "none") : word("failure", failure),
    measured(
      "video",
      geometry === null ? "" : pair(geometry.videoWidth, geometry.videoHeight),
    ),
    measured(
      "element",
      geometry === null
        ? ""
        : pair(geometry.elementWidth, geometry.elementHeight),
    ),
    measured("remPx", geometry === null ? "" : String(geometry.remPx)),
    measured(
      "crop",
      geometry === null
        ? ""
        : `${pair(geometry.cropWidth, geometry.cropHeight)} @ ${String(
            geometry.cropX,
          )}, ${String(geometry.cropY)}`,
    ),
    measured(
      "canvas",
      geometry === null
        ? ""
        : pair(geometry.canvasWidth, geometry.canvasHeight),
    ),
    counted("framesSeen", scan.framesSeen),
    counted("framesKept", scan.framesKept),
    counted("tooDark", scan.rejected.too_dark),
    counted("noContrast", scan.rejected.no_contrast),
    counted("outOfBucket", scan.outOfBucket),
    scan.readings.length === 0
      ? word("readings", "none")
      : {
          key: "readings",
          /*
           * «320 ms · 12 car» per lettura, con una croce su quelle che la
           * scadenza ha tagliato. Nessuna parola: i millisecondi e i caratteri
           * sono la stessa cosa in tutte le lingue, e il resto è un segno.
           */
          value: scan.readings
            .map(
              (reading) =>
                `${String(reading.ms)} ms · ${String(reading.characters)}${
                  reading.expired ? " ✕" : ""
                }`,
            )
            .join(" | "),
          word: null,
        },
    scan.mergedText === null
      ? word("mergedChars", "none")
      : counted("mergedChars", scan.mergedText.length),
    scan.verdict === null
      ? word("verdict", "none")
      : scan.verdict.worth
        ? word("verdict", "worth")
        : word("verdict", scan.verdict.reason),
  ];
}
