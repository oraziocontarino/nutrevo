/**
 * Leggere il fronte di una confezione: cinque secondi dichiarati, poi la
 * fotocamera si chiude e si legge.
 *
 * ## Perché il disegno è cambiato
 *
 * Prima l'innesco era l'immobilità: si teneva ferma l'inquadratura per 900 ms,
 * partiva una raffica, e il cancello **si disarmava** finché l'inquadratura non
 * si muoveva di nuovo. Chi teneva ferma una lattina otteneva quindi **una sola**
 * raffica, e se quella non bastava non ne otteneva mai una seconda: niente in
 * volo, niente che sarebbe mai successo, e sullo schermo «Sto leggendo…». È
 * esattamente la segnalazione che è costata due diagnosi sbagliate.
 *
 * Il conto alla rovescia toglie quel meccanismo alla radice. Non c'è più niente
 * da armare o disarmare: c'è una finestra dichiarata, la si vede scorrere, e a
 * zero succede qualcosa comunque.
 *
 * ```
 * inquadri → CINQUE SECONDI visibili, e in quei secondi la confezione RUOTA:
 *          i fotogrammi buoni si raccolgono muovendosi (banda centrale, bucket
 *          temporali, classifica per nitidezza)
 *          → a zero: la fotocamera si chiude, «ricerca in corso»
 *          → riuscita: la proposta · fallita: lo si dice, con «prova di nuovo»
 * ```
 *
 * **Il cancello ha cambiato mestiere, e il gesto con lui.** Non decide più
 * *quando* leggere, e dal 20 dicembre 2026 non decide più nemmeno *se ci si
 * muove*: durante i cinque secondi scarta soltanto il buio e il vuoto
 * (`frameGate.ts`), e chi inquadra **ruota lentamente la confezione** — è il
 * protocollo a rotazione (`SCAN-SWEEP.md`): un cilindro tenuto fermo mostra
 * sempre la stessa fascia, la ricetta sta dietro. I fotogrammi buoni si
 * raccolgono muovendosi, la selezione per bucket temporali (tre più nitidi per
 * fetta di 1,25 s) tiene gli angoli distinti, e la banda centrale (`band.ts`)
 * legge solo la striscia di etichetta che guarda davvero la fotocamera.
 *
 * **Chiudere la fotocamera non è solo esperienza.** Il riconoscimento non
 * contende più il processore al flusso video, e soprattutto separa due cose che
 * erano mescolate: **raccogliere**, che ha un tempo fisso e dichiarato, e
 * **leggere**, che può prendersi il tempo che serve, perché chi aspetta sa che
 * stiamo lavorando e vede a che punto siamo.
 *
 * **Il codice a barre vince sempre.** Se compare durante il conto, il conto si
 * interrompe e si va: è un dato esatto, e una lettura è una probabile.
 *
 * ## Dove vanno i soldi, e le quattro cose che li fermano
 *
 * Solo il raffinamento costa. Tutto quello che gli sta davanti serve a non
 * spenderlo su una richiesta che non poteva aiutare:
 *
 *  1. **l'installazione deve saperlo fare** — `enabled` viene da
 *     `GET /api/capabilities`; dove non c'è, il lettore non si scarica nemmeno
 *     e **nessun conto parte**, in silenzio;
 *  2. **i fotogrammi devono avere luce e stampa** — buio e vuoto non entrano
 *     nella raccolta (`frameGate.ts`); la rotazione sì, che è il gesto, e tra
 *     le rotazioni vince chi è a fuoco entro la sua fetta di tempo;
 *  3. **la lettura deve essere ricca abbastanza** da poter nominare un prodotto
 *     (`textGate.ts`);
 *  4. **una chiamata per scansione**, mai una per fotogramma.
 *
 * ## Niente resta appeso
 *
 * Ogni fase ha una scadenza o un bottone, e la regola è scritta accanto alle
 * fasi in `scanPhase.ts`, non qui: la preparazione del motore ha
 * `PREPARE_DEADLINE_MS`, ogni lettura ha `READ_DEADLINE_MS`, la raccolta ha i
 * cinque secondi, e chi aspetta ha sempre `giveUp()`.
 *
 * ## Dal dispositivo non esce niente, tranne parole
 *
 * Il riconoscimento avviene nella pagina o nell'app. Il fotogramma non viene mai
 * caricato, salvato né registrato: sulla rete passa il testo, e solo quando
 * tutte e quattro le regole lo hanno lasciato passare. Le durate che la
 * schermata mostra sono durate e conteggi, mai contenuto (`timings.ts`).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useRefineScanTextMutation } from "@nutrevo/api-client";
import type { Species } from "@nutrevo/contracts";
import { frameVerdict, type FrameVerdict, type Luma } from "./frameGate.js";
import { awaitWithin } from "./deadline.js";
import { refineVerdict } from "./textGate.js";
import { mergeReadings } from "./mergeReadings.js";
import {
  noTimings,
  withPrepare,
  withRead,
  type ScanTimings,
} from "./timings.js";
import { sharpnessOf } from "./sharpness.js";
import {
  ARM_WINDOW_MS,
  COLLECT_WINDOW_MS,
  type ScanFailure,
  type ScanPhase,
} from "./scanPhase.js";
import {
  newDraft,
  noDiagnostics,
  snapshotOf,
  type DiagnosticsDraft,
  type ScanDiagnostics,
  type ScanGeometry,
} from "./diagnostics.js";
import {
  prepareRecognizer as platformPrepareRecognizer,
  recognizeText as platformRecognizeText,
} from "./ocr.js";
import type {
  PrepareRecognizer,
  Reading,
  ReaderReadiness,
  RecognizeText,
} from "./ocrContract.js";
import {
  viewfinderStatus,
  type ReaderPhase,
  type ViewfinderStatus,
} from "./viewfinderStatus.js";

/**
 * Un fotogramma, come serve a questo hook.
 *
 * Strutturalmente il `ScannedFrame` che consegna `@nutrevo/design-system`, e
 * dichiarato di nuovo qui perché i due pacchetti non possono importarsi: un
 * design system che conoscesse la logica applicativa, o il contrario, è la
 * freccia che il lint di questo progetto esiste per vietare. La duplicazione è
 * sicura nell'unico modo che conta — la app è dove la fotocamera e questo hook
 * si incontrano, quindi una forma che diverge ferma il typecheck della app.
 */
export interface CapturedPicture {
  /** Il ritaglio trattato, nella forma che il lettore di questa piattaforma prende. */
  readonly imageUri: string;
  /**
   * Una griglia grigia **dello stesso ritaglio**, `DETAIL_SIDE` di lato, per la
   * misura di messa a fuoco. Non la miniatura 8×8 del cancello, che è troppo
   * grossolana per distinguere un'immagine nitida da una mossa.
   */
  readonly detail: readonly number[];
}

export interface CapturedFrame {
  /**
   * Disegna la parte di fotogramma che il mirino ha chiesto di riempire, pronta
   * da leggere. Si chiama solo mentre si gestisce questo fotogramma.
   */
  readonly capture: () => CapturedPicture | null;
  /** Una miniatura grigia 8×8: 64 valori da 0 a 255. */
  readonly luma: Luma;
  /**
   * Dove cade il ritaglio su questo dispositivo, misurato adesso.
   *
   * Una funzione e non un valore, per lo stesso motivo di `capture`: sul web
   * misurarlo vuol dire chiedere al browser un calcolo di layout, e quattro
   * volte al secondo sotto una fotocamera viva è un costo che nessuno ha
   * chiesto. Si chiama **solo** a pannello di diagnostica aperto.
   *
   * Assente dove la piattaforma non sa dirlo: il pannello allora lo dichiara
   * sconosciuto, che è meglio di un numero inventato.
   */
  readonly geometry?: () => ScanGeometry | null;
}

/**
 * Quanti fotogrammi buoni la raccolta tiene da parte.
 *
 * Dodici, ma non è una classifica: sono **quattro bucket temporali da 1,25 s e
 * tre immagini per bucket, le più nitide**. La finestra di raccolta è cinque
 * secondi divisi in quattro fette, e ogni fetta conta da sola. Il motivo è il
 * gesto: su un cilindro due fotogrammi vicini raccontano lo stesso angolo, e
 * una classifica globale per sola nitidezza — come era prima — prenderebbe tre
 * volte la stessa fascia di etichetta buttando via gli altri tre quarti del
 * giro. Il bucket è la garanzia che ciò che si legge copra **angoli diversi**;
 * dentro il bucket, la nitidezza decide. Tenere tutti i venti fotogrammi di
 * cinque secondi vorrebbe dire tenere venti JPEG in memoria su un telefono per
 * leggerne sei: la classifica per fetta tiene il costo fisso qualunque cosa
 * faccia la fotocamera.
 */
export const COLLECT_KEEP = 12;

/** Quante fette di tempo conta la raccolta: una per angolo del giro. */
export const COLLECT_BUCKETS = 4;

/** Quanti fotogrammi, i più nitidi, stanno in ciascuna fetta. */
export const KEEP_PER_BUCKET = 3;

/**
 * Quanti se ne leggono davvero, quando il conto è finito.
 *
 * **Sei, e il numero è la conseguenza del protocollo, non un coraggio nuovo.**
 * Con lo sweep ogni lettura mostra una fascia diversa dell'etichetta che gira:
 * è il caso in cui più testimoni aggiungono informazione vera, dove prima — a
 * confezione ferma — dal terzo in poi si rilegge la stessa striscia. L'unione
 * per accordo (`mergeReadings.ts`) guadagna a ogni angolo in più: la ricetta
 * occupa 60–90° del perimetro, e con quattro angoli per lettura a disposizione
 * sei letture coprono il giro. Il costo è gratis dove costa niente: una lettura
 * di `tesseract` sul ritaglio misura 0,03–0,74 s su un Mac
 * (`tools/ocrbench/run.mts`), a fotocamera chiusa, sul dispositivo. E il tetto
 * della fase — `RECOGNISE_CEILING_MS` in `scanPhase.ts` — è la somma dei pezzi:
 * 30 s di preparazione più sei letture da 10 s.
 */
export const READINGS_PER_SCAN = 6;

/** Ogni quanto il conto alla rovescia si ridisegna. */
const COUNTDOWN_TICK_MS = 200;

/**
 * Quando l'arrivo del motore smette di essere un'attesa che nessuno nota.
 *
 * Cinque secondi — e ora cadono **dentro** la raccolta, perché la preparazione
 * parte insieme al conto: i cinque secondi in cui si inquadra sono gli stessi in
 * cui il motore scende, e nel caso normale quando il conto finisce il motore è
 * già lì.
 */
export const PREPARE_SLOW_MS = 5_000;

/**
 * E quando smette di essere un'attesa del tutto.
 *
 * Trenta secondi. Il motore e il dizionario italiano sono circa quattro
 * megabyte: su una rete che li consegnerà arrivano molto prima, su una che non
 * li consegnerà non arriveranno nemmeno in questa scansione. Esiste perché la
 * sua assenza era il difetto: una richiesta **bloccata** non si risolve e non
 * fallisce, e la schermata aspettava per sempre.
 */
export const PREPARE_DEADLINE_MS = 30_000;

/**
 * Quanto può durare una lettura.
 *
 * **Dieci secondi, ed è sceso da venti perché adesso sappiamo quanto dura una
 * lettura vera**: 0,74 s nel caso peggiore misurato, su un Mac. Dieci è più di
 * dieci volte tanto, cioè copre un telefono molto più lento di qualunque
 * telefono, e resta abbastanza stretto che tre letture appese non facciano una
 * schermata ferma per un minuto. Chi non vuole aspettare nemmeno quelli ha
 * `giveUp()`.
 */
export const READ_DEADLINE_MS = 10_000;

/** Quello che la schermata offre quando una lettura è stata messa in ordine. */
export interface ScanSuggestion {
  readonly brand: string | null;
  readonly name: string | null;
}

export interface OcrScanOptions {
  /**
   * Se questa installazione sa mettere in ordine una lettura
   * (`capabilities.textRefinement`).
   *
   * Quando non sa, **non si legge niente** e nessun conto parte. È una decisione
   * e non una dimenticanza: una lettura grezza è `PURlNA 0NE ADUIT`, inutile come
   * ricerca e, mostrata, è rumore nostro spacciato per quello che la fotocamera
   * ha visto. Il codice a barre basta a sé, e una funzione che un'installazione
   * non ha non è un guasto da annunciare.
   */
  readonly enabled: boolean;
  readonly species?: Species;
  /** Il lettore. Quello della piattaforma, se un test non ne passa uno suo. */
  readonly recognize?: RecognizeText;
  /** La preparazione del lettore. Idem. */
  readonly prepare?: PrepareRecognizer;
  /**
   * Se raccogliere i numeri del pannello di diagnostica.
   *
   * Falso finché, in questa sessione, nessuno ha aperto il pannello. Misurare
   * la geometria costa un calcolo di layout per fotogramma, e la scansione non
   * deve pagare una finestra che nessuno ha aperto.
   */
  readonly diagnostics?: boolean;
}

export interface OcrScan {
  /** Dove siamo. Vedi `scanPhase.ts`, dove sta anche la via d'uscita di ognuna. */
  readonly phase: ScanPhase;
  /** Perché non è venuto fuori niente, quando `phase` è `failed`. */
  readonly failure: ScanFailure | null;
  /** I secondi che mancano, durante la raccolta; `null` fuori da quella. */
  readonly secondsLeft: number | null;
  /** Quanti fotogrammi buoni la raccolta ha tenuto finora. */
  readonly collected: number;
  /** Quante letture sono finite, mentre la ricerca è in corso. */
  readonly readingsDone: number;
  /** E quante ne erano previste: «ricerca in corso» non deve sembrare ferma. */
  readonly readingsPlanned: number;
  /** Il testo messo in ordine, per l'anteprima. `null` finché non c'è. */
  readonly preview: string | null;
  /**
   * La marca e il nome da cercare, quando il server ci ha messo la firma.
   *
   * `null` quando non ce l'ha messa — il modello non era abbastanza sicuro, o
   * quello che proponeva non era nel testo che gli abbiamo dato. L'anteprima può
   * esserci mentre questo è `null`, ed è il punto: si vedono le parole messe in
   * ordine senza sentirsi dire una marca che nessuno ha letto.
   */
  readonly suggestion: ScanSuggestion | null;
  /**
   * Quanto ci ha messo questo dispositivo. Solo durate e conteggi: vedi
   * `timings.ts` per il perché non ci può entrare altro.
   */
  readonly timings: ScanTimings;
  /** Che cosa dovrebbe dire il mirino, come chiave che la app traduce. */
  readonly status: ViewfinderStatus;
  /** A che punto è la ricerca, mentre `phase` è `recognising`. */
  readonly searchingStep: SearchingStep;
  /**
   * Se la fotocamera serve ancora.
   *
   * Falso dal momento in cui il conto arriva a zero: la fotocamera si chiude, il
   * processore torna al riconoscimento, e chi guarda smette di vedere
   * un'anteprima viva sotto una schermata che sta facendo altro.
   */
  readonly isCameraWanted: boolean;
  /** Un fotogramma dalla fotocamera. Si passa dritto a `BarcodeScanner`. */
  readonly onFrame: (frame: CapturedFrame) => void;
  /** È arrivato un codice a barre: si lascia perdere tutto, lui vince. */
  readonly abandon: () => void;
  /** Da capo, fotocamera compresa. È il «prova di nuovo». */
  readonly reset: () => void;
  /** Chi aspetta rinuncia. Non è un guasto, ed è un esito come un altro. */
  readonly giveUp: () => void;
  /**
   * Che cosa è successo davvero, per il pannello di diagnostica.
   *
   * Vuoto, e `on: false`, finché nessuno l'ha aperto. Non esce dal dispositivo:
   * vedi `diagnostics.ts`.
   */
  readonly diagnostics: ScanDiagnostics;
}

/**
 * A che punto è la ricerca, mentre la fotocamera è chiusa.
 *
 * Tre valori e non una percentuale finta: «ricerca in corso» non deve sembrare
 * ferma, e l'unico modo onesto di mostrarlo è dire che cosa si sta facendo —
 * il motore sta ancora arrivando, ci sta mettendo tanto, oppure si sta leggendo
 * (e allora `readingsDone` su `readingsPlanned` dice quanto manca).
 */
export type SearchingStep = "preparing" | "preparing_slowly" | "reading";

/** Un fotogramma raccolto, con la sua nitidezza già misurata. */
interface KeptPicture {
  readonly picture: CapturedPicture;
  readonly focus: number;
}

/** La classifica per fotogrammi, in fette di tempo: `COLLECT_BUCKETS` array. */
type KeptBuckets = KeptPicture[][];

const emptyBuckets = (): KeptBuckets =>
  Array.from({ length: COLLECT_BUCKETS }, () => []);

const keptCount = (buckets: KeptBuckets): number =>
  buckets.reduce((total, bucket) => total + bucket.length, 0);

/**
 * La fetta di giro in cui cade un fotogramma, dalla sua elapsed nella finestra.
 *
 * `COLLECT_WINDOW_MS / COLLECT_BUCKETS` per parte, e l'ultimo bucket assorbe
 * tutto ciò che arriva in coda alla finestra: un fotogramma di 20 ms in ritardo
 * è ancora l'ultimo angolo del giro, non un quinto angolo inesistente.
 */
export function bucketOf(elapsedMs: number): number {
  const bucketMs = COLLECT_WINDOW_MS / COLLECT_BUCKETS;
  if (elapsedMs <= 0) return 0;

  return Math.min(COLLECT_BUCKETS - 1, Math.floor(elapsedMs / bucketMs));
}

/**
 * L'ordine di lettura: un fotogramma per bucket, finché ce ne sono; poi si
 * risale per nitidezza.
 *
 * È la regola della rotazione scritta come selezione: l'angolo viene prima del
 * dettaglio, perché sei fotogrammi nitidissimi dello stesso quarto di giro non
 * ricompongono niente che tre angolazioni diverse non ricompongano meglio. I
 * bucket sono già tenuti ordinati per nitidezza, quindi il giro `rank`-esimo di
 * ogni bucket è il `rank`-esimo migliore: le prime quattro scelte coprono le
 * quattro angolazioni, la quinta e la sesta tornano al merito.
 *
 * Generica su ciò che ha una `focus`: l'hook ci passa i fotogramma catturati,
 * il banco di `sweepPipeline.test.ts` ci passa finestre sintetiche, e la
 * selezione è la stessa identica funzione — che è il motivo per cui il numero
 * del banco descrive la catena che spedisce e non un suo ritratto.
 */
export function readingOrder<T extends { readonly focus: number }>(
  buckets: readonly (readonly T[])[],
  limit: number = READINGS_PER_SCAN,
): T[] {
  const chosen: T[] = [];

  for (let rank = 0; chosen.length < limit; rank += 1) {
    let pickedThisRound = false;
    for (const bucket of buckets) {
      const entry = bucket[rank];
      if (entry === undefined) continue;
      if (chosen.length >= limit) break;
      chosen.push(entry);
      pickedThisRound = true;
    }
    if (!pickedThisRound) break;
  }

  return chosen;
}

export function useOcrScan(options: OcrScanOptions): OcrScan {
  const { enabled, species } = options;
  const isDiagnosing = options.diagnostics ?? false;
  const recognize = options.recognize ?? platformRecognizeText;
  const prepare = options.prepare ?? platformPrepareRecognizer;

  const [phase, setPhase] = useState<ScanPhase>("idle");
  const [failure, setFailure] = useState<ScanFailure | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [collected, setCollected] = useState(0);
  const [readingsDone, setReadingsDone] = useState(0);
  const [readingsPlanned, setReadingsPlanned] = useState(0);
  const [preview, setPreview] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<ScanSuggestion | null>(null);
  const [verdict, setVerdict] = useState<FrameVerdict | null>(null);
  const [reader, setReader] = useState<ReaderPhase>("unknown");
  const [timings, setTimings] = useState<ScanTimings>(noTimings);
  const [diagnostics, setDiagnostics] =
    useState<ScanDiagnostics>(noDiagnostics);

  const [refineScanText] = useRefineScanTextMutation();

  /*
   * Tutto quello che segue è un ref e non uno stato di proposito: è la memoria
   * di una macchina guidata dai fotogrammi, e cambiarla non deve disegnare
   * niente. Un fotogramma arriva quattro volte al secondo, e un ridisegno per
   * fotogramma sotto una fotocamera viva è l'unico errore di prestazioni che
   * questa schermata non si può permettere.
   */
  /** La fase, leggibile dentro callback che non devono cambiare identità. */
  const phaseRef = useRef<ScanPhase>("idle");
  /**
   * I fotogrammi tenuti: `COLLECT_BUCKETS` classifiche da `KEEP_PER_BUCKET`,
   * ognuna già ordinata per nitidezza. Il bucket è il tempo, non la qualità:
   * è così che la raccolta ricorda *da quale angolo* arriva un fotogramma.
   */
  const kept = useRef<KeptBuckets>(emptyBuckets());
  /**
   * Quando è partito il conto, per assegnare i fotogrammi alla loro fetta di
   * giro. Scritto insieme a `endsAt` dalla fase di avvio, con lo stesso
   * `Date.now()`: due orologi diversi per inizio e fine della stessa finestra
   * è il modo in cui un bucket diventa una bugia.
   */
  const sweepStart = useRef<number>(0);
  /** Quando il conto finisce. */
  const endsAt = useRef<number>(0);
  /** Il codice a barre ha vinto: non si tocca più niente. */
  const stopped = useRef(false);
  /** Abbandona quello che è in volo. */
  const abortion = useRef<AbortController | null>(null);
  /** Falso dopo lo smontaggio, così una risposta tardiva non tocca un hook morto. */
  const mounted = useRef(true);
  /**
   * La preparazione del motore, avviata insieme al conto.
   *
   * I cinque secondi in cui si inquadra sono gli stessi in cui quattro megabyte
   * di motore scendono: aspettare la fine del conto per cominciare a scaricarli
   * sarebbe buttare via l'unico tempo gratis che questa schermata ha.
   */
  const readiness = useRef<Promise<ReaderReadiness> | null>(null);
  /**
   * `enabled`, in un ref, così `onFrame` non cambia mai identità.
   *
   * **Questa è una fotocamera che resta aperta.** `BarcodeScanner` elenca la
   * callback dei fotogrammi fra le dipendenze di un effetto, quindi un'identità
   * nuova la smonta e ne apre un'altra. `enabled` è
   * `capabilities.textRefinement`, che arriva dal server un attimo **dopo** che
   * la schermata è comparsa: su WebKit la `play()` interrotta veniva respinta e
   * la schermata concludeva che la fotocamera non c'era.
   */
  const isEnabled = useRef(enabled);
  /** Idem per la diagnostica, e per la stessa ragione: `onFrame` non cambia. */
  const isDiagnosingRef = useRef(isDiagnosing);
  /** I numeri mentre si riempiono. Un ref: cambiarli non deve disegnare niente. */
  const draft = useRef<DiagnosticsDraft>(newDraft());

  useEffect(() => {
    isEnabled.current = enabled;
  }, [enabled]);

  useEffect(() => {
    isDiagnosingRef.current = isDiagnosing;
    // Aprire il pannello a metà di una scansione non inventa i fotogrammi già
    // passati: si comincia a contare da adesso, e il pannello lo dice da sé
    // mostrando zero.
    if (!isDiagnosing) setDiagnostics(noDiagnostics);
  }, [isDiagnosing]);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
      abortion.current?.abort();
    };
  }, []);

  /** Porta la fase in un posto solo, ref compreso: due verità si slegano. */
  const goTo = useCallback((next: ScanPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  /**
   * Pubblica i numeri raccolti, cioè li fa diventare stato.
   *
   * Chiamata solo dove un ridisegno sta già avvenendo — il battito del conto
   * alla rovescia, la fine di una lettura, la fine della scansione — e mai per
   * fotogramma: questa schermata ha una fotocamera viva sotto.
   */
  const publishDiagnostics = useCallback(() => {
    if (!isDiagnosingRef.current || !mounted.current) return;
    setDiagnostics(snapshotOf(draft.current));
  }, []);

  const finishWith = useCallback(
    (reason: ScanFailure) => {
      setFailure(reason);
      setSecondsLeft(null);
      publishDiagnostics();
      goTo("failed");
    },
    [goTo, publishDiagnostics],
  );

  /** Butta via quello che è in volo e torna alla fotocamera, senza esiti. */
  const stopEverything = useCallback(() => {
    abortion.current?.abort();
    abortion.current = null;
    readiness.current = null;
    kept.current = emptyBuckets();
    // I numeri della diagnostica **non** si azzerano qui: chi rinuncia o chi
    // vede fallire la lettura è esattamente la persona che poi apre il
    // pannello, e azzerarli le lascerebbe davanti a una tabella di zeri. La
    // scansione successiva li rifà da capo al suo primo fotogramma.
    setSecondsLeft(null);
    setCollected(0);
    setReadingsDone(0);
    setReadingsPlanned(0);
    setVerdict(null);
  }, []);

  const abandon = useCallback(() => {
    stopped.current = true;
    stopEverything();
    // Quello che stava arrivando non serve più, e nemmeno quello che è sullo
    // schermo: adesso la risposta è il codice.
    setPreview(null);
    setSuggestion(null);
    setFailure(null);
    goTo("idle");
  }, [goTo, stopEverything]);

  const reset = useCallback(() => {
    stopped.current = false;
    stopEverything();
    setPreview(null);
    setSuggestion(null);
    setFailure(null);
    // Un motore che non era arrivato ha un'altra possibilità alla scansione
    // successiva: il primo tentativo può semplicemente essere caduto su una rete
    // che non c'era.
    setReader("unknown");
    goTo("idle");
  }, [goTo, stopEverything]);

  const giveUp = useCallback(() => {
    stopEverything();
    finishWith("cancelled");
  }, [finishWith, stopEverything]);

  /**
   * Legge i fotogrammi tenuti e, al massimo una volta, paga per metterli in
   * ordine.
   *
   * L'ordine dei passi è l'economia dell'intera funzione: scegli i più nitidi
   * (gratis, aritmetica su quattromila numeri), leggi i primi tre (gratis, sul
   * dispositivo, lento), manda **un** testo unito (non gratis).
   */
  const recognise = useCallback(() => {
    // Lo stesso controller della raccolta: la preparazione del motore è partita
    // sotto di lui, e crearne un secondo qui vorrebbe dire lasciare in volo un
    // download che nessuno può più fermare.
    const controller = abortion.current ?? new AbortController();
    abortion.current = controller;
    // Uno per angolo, poi per nitidezza: la classifica globale era giusta per
    // la scatola ferma — lì ogni fotogramma valeva l'altro — e è sbagliata per
    // il giro, dove sei nitidezze sullo stesso quarto di lattina valgono zero.
    const pictures = readingOrder(kept.current).map((entry) => entry.picture);
    kept.current = emptyBuckets();

    if (pictures.length === 0) {
      // Cinque secondi e nessun fotogramma buono: non c'è niente da leggere, e
      // dirlo subito è meglio che far partire un motore per niente.
      finishWith("unreadable");

      return;
    }

    setReadingsPlanned(pictures.length);
    setReadingsDone(0);
    goTo("recognising");

    void (async () => {
      const askedAt = Date.now();
      const started = readiness.current ?? prepare(controller.signal);
      readiness.current = started;
      const settled = await awaitWithin(started, {
        deadlineMs: PREPARE_DEADLINE_MS,
        signal: controller.signal,
      });
      if (controller.signal.aborted || !mounted.current) return;
      setTimings((before) => withPrepare(before, Date.now() - askedAt));
      // Niente in trenta secondi: da qui in poi è la stessa situazione di un
      // motore che ha rifiutato, e si merita la stessa parola.
      const arrived = settled.done ? settled.value : "unavailable";
      setReader(arrived);
      if (arrived !== "ready") {
        finishWith("reader_unavailable");

        return;
      }

      const readings: Reading[] = [];
      for (const picture of pictures) {
        // In fila e non in parallelo: due riconoscimenti insieme su un telefono
        // si contendono lo stesso core e tornano tutti e due più tardi di
        // quanto farebbe ciascuno da solo.
        const startedAt = Date.now();
        const read = await awaitWithin(
          recognize(picture.imageUri, controller.signal),
          { deadlineMs: READ_DEADLINE_MS, signal: controller.signal },
        );
        if (controller.signal.aborted || !mounted.current) return;
        // Contata prima di decidere qualunque cosa: una lettura che la scadenza
        // ha tagliato è tempo speso lo stesso, ed è l'unico numero che distingue
        // «è lento» da «non finisce mai».
        setTimings((before) =>
          withRead(before, Date.now() - startedAt, !read.done),
        );
        setReadingsDone((done) => done + 1);
        if (read.done && read.value !== null) readings.push(read.value);
        if (isDiagnosingRef.current) {
          const text = read.done && read.value !== null ? read.value.text : "";
          draft.current.readings.push({
            ms: Date.now() - startedAt,
            expired: !read.done,
            characters: text.length,
            text,
          });
          publishDiagnostics();
        }
      }

      const merged = mergeReadings(readings);
      // Il verdetto si calcola comunque, perché è la decisione: il pannello
      // mostra **quello**, non una seconda valutazione fatta per lui.
      const verdict = refineVerdict(merged.text, null);
      draft.current.mergedText = merged.text;
      draft.current.verdict = verdict;
      publishDiagnostics();
      if (!verdict.worth) {
        finishWith("unreadable");

        return;
      }

      const result = await refineScanText({
        refineScanTextRequest: {
          text: merged.text,
          ...(species === undefined ? {} : { species }),
        },
      });
      if (controller.signal.aborted || !mounted.current) return;

      if ("error" in result) {
        // Che cosa sia andato storto non lo sappiamo da qui, e dirlo sarebbe
        // inventare: la frase dice che non è riuscito e offre di riprovare.
        finishWith("service");

        return;
      }

      setPreview(result.data.text);
      setSuggestion(
        result.data.brand === null && result.data.name === null
          ? null
          : { brand: result.data.brand, name: result.data.name },
      );
      setSecondsLeft(null);
      goTo("done");
    })();
  }, [
    finishWith,
    goTo,
    prepare,
    publishDiagnostics,
    recognize,
    refineScanText,
    species,
  ]);

  /**
   * Il conto alla rovescia.
   *
   * Un intervallo e non una catena di `setTimeout`: i secondi vanno **visti**
   * scorrere, e lo stesso battito aggiorna quanti fotogrammi sono stati tenuti.
   * Si ferma da sé, in tutti i modi in cui può finire la raccolta.
   */
  useEffect(() => {
    if (phase !== "collecting") return;

    const tick = setInterval(() => {
      if (!mounted.current) return;
      const left = endsAt.current - Date.now();
      setCollected(keptCount(kept.current));
      setSecondsLeft(Math.max(0, Math.ceil(left / 1_000)));
      publishDiagnostics();
      if (left <= 0) {
        clearInterval(tick);
        setSecondsLeft(0);
        recognise();
      }
    }, COUNTDOWN_TICK_MS);

    return () => {
      clearInterval(tick);
    };
  }, [phase, publishDiagnostics, recognise]);

  /**
   * Il secondo di avvio, e poi il conto.
   *
   * Scritto come una scadenza e non come un passo del `onFrame` perché è
   * esattamente quello: una fase che finisce da sé, dichiarata in
   * `SCAN_PHASE_ESCAPES`. La fotocamera resta aperta e il lettore di codici
   * gira per tutto il tempo — se compare un codice, `abandon()` arriva prima e
   * questo effetto si smonta con la sua fase.
   */
  useEffect(() => {
    if (phase !== "arming") return;

    const armed = setTimeout(() => {
      if (!mounted.current) return;
      const now = Date.now();
      // Inizio e fine della finestra dallo stesso orologio: `bucketOf` misura
      // l'elapsed del fotogramma su `sweepStart`, e un'ora di partenza inventata
      // dopo sposterebbe i bucket di mezzo secondo senza che niente lo noti.
      sweepStart.current = now;
      endsAt.current = now + COLLECT_WINDOW_MS;
      setSecondsLeft(COLLECT_WINDOW_MS / 1_000);
      goTo("collecting");
    }, ARM_WINDOW_MS);

    return () => {
      clearTimeout(armed);
    };
  }, [goTo, phase]);

  const onFrame = useCallback(
    (frame: CapturedFrame) => {
      if (!isEnabled.current || stopped.current) return;

      const verdictNow = frameVerdict(frame.luma);
      setVerdict(verdictNow);

      if (phaseRef.current === "idle") {
        /*
         * Il primo fotogramma è il consenso: la fotocamera consegna, quindi si
         * parte. Non con il conto, però: prima c'è il secondo di avvio, perché
         * i cinque secondi non devono essere spesi mentre la scatola si alza.
         * Il motore comincia a scendere **adesso** — quel secondo è altro tempo
         * gratis — e `endsAt` lo scrive la fase di avvio quando finisce.
         */
        kept.current = emptyBuckets();
        setSecondsLeft(null);
        setCollected(0);
        setReadingsDone(0);
        draft.current = newDraft();
        const controller = new AbortController();
        abortion.current = controller;
        readiness.current = prepare(controller.signal);
        setReader("preparing");
        goTo("arming");
      }

      if (isDiagnosingRef.current) {
        const seen = draft.current;
        seen.framesSeen += 1;
        if (verdictNow !== "clear") seen.rejected[verdictNow] += 1;
        seen.geometry = frame.geometry?.() ?? seen.geometry;
      }

      // I fotogrammi del secondo di avvio non entrano nella raccolta: sono
      // quelli in cui l'inquadratura si sta ancora formando, ed è il motivo
      // per cui quel secondo esiste.
      if (phaseRef.current !== "collecting") return;
      // Il cancello, nel suo mestiere nuovo: dice solo se c'è luce e se c'è
      // stampa. Il mosso non è più un motivo — è il gesto che la raccolta
      // chiede, e chi lo giudica è il bucket, con la nitidezza.
      if (verdictNow !== "clear") return;

      const picture = frame.capture();
      if (picture === null) return;

      const entry: KeptPicture = {
        picture,
        // Misurata una volta e tenuta: chiamare la misura dentro un comparatore
        // la ricalcolerebbe a ogni fotogramma, per niente.
        focus: sharpnessOf(picture.detail),
      };
      const bucket = kept.current[bucketOf(Date.now() - sweepStart.current)];
      if (bucket === undefined) return;

      // Il bucket tiene i `KEEP_PER_BUCKET` più nitidi: chi entra in una fetta
      // piena ne esce peggio, e il perdente è contato — non è un fotogramma
      // scartato dal buio, e il pannello non deve farlo sembrare tale.
      if (bucket.length < KEEP_PER_BUCKET) {
        bucket.push(entry);
        bucket.sort((left, right) => right.focus - left.focus);
        if (isDiagnosingRef.current) draft.current.framesKept += 1;
      } else {
        const worst = bucket.at(-1);
        if (worst !== undefined && entry.focus > worst.focus) {
          bucket.pop();
          bucket.push(entry);
          bucket.sort((left, right) => right.focus - left.focus);
        }
        if (isDiagnosingRef.current) draft.current.outOfBucket += 1;
      }
    },
    [goTo, prepare],
  );

  /**
   * «Ci sto mettendo tanto», detto una volta e solo mentre è ancora vero.
   *
   * Vive qui e non dentro `awaitWithin` perché la preparazione parte insieme al
   * conto e deve poter parlare **durante** la raccolta: cinque secondi dopo
   * l'inizio, se il motore non è ancora arrivato, la riga lo dice.
   */
  useEffect(() => {
    if (phase !== "arming" && phase !== "collecting" && phase !== "recognising")
      return;
    if (reader !== "preparing") return;

    const slow = setTimeout(() => {
      if (!mounted.current) return;
      setReader("preparing_slowly");
    }, PREPARE_SLOW_MS);

    return () => {
      clearTimeout(slow);
    };
  }, [phase, reader]);

  /*
   * Il motore è arrivato mentre si raccoglieva: lo si registra, così il mirino
   * smette di dire che lo sta aspettando.
   */
  useEffect(() => {
    if (phase !== "arming" && phase !== "collecting") return;
    const started = readiness.current;
    if (started === null) return;
    let alive = true;
    void started.then((arrived) => {
      if (!alive || !mounted.current) return;
      setReader(arrived);
    });

    return () => {
      alive = false;
    };
  }, [phase]);

  const searchingStep: SearchingStep =
    reader === "preparing"
      ? "preparing"
      : reader === "preparing_slowly"
        ? "preparing_slowly"
        : "reading";

  const status = viewfinderStatus({
    enabled,
    reader,
    phase,
    frame: verdict,
  });

  return {
    phase,
    failure,
    secondsLeft,
    collected,
    readingsDone,
    readingsPlanned,
    preview,
    suggestion,
    timings,
    status,
    searchingStep,
    isCameraWanted:
      phase === "idle" || phase === "arming" || phase === "collecting",
    onFrame,
    abandon,
    reset,
    giveUp,
    diagnostics,
  };
}
