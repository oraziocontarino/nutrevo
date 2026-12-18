/**
 * L'unica riga che il mirino mostra, come chiave.
 *
 * ## Perché esiste, e perché è stata riscritta
 *
 * Esiste perché non c'era, e la sua assenza è costata una segnalazione che
 * nessuno riusciva a spiegare: qualcuno teneva una lattina davanti alla
 * fotocamera e **non succedeva niente**, senza una frase che distinguesse «sto
 * lavorando» da «sono rotto».
 *
 * È stata riscritta perché la prima versione ha rifatto lo stesso errore in
 * piccolo: **«Sto leggendo…» copriva due stati** — una lettura davvero in volo
 * e un fotogramma fermo con nessuno che faceva niente — e la seconda diagnosi
 * sbagliata è costata quanto la prima. Una frase che copre due stati è un bug
 * che si presenta come un'etichetta.
 *
 * Adesso il mirino parla **solo mentre la fotocamera è aperta e il conto
 * scorre**, e dice una cosa sola: com'è il fotogramma che sta arrivando. Che
 * cosa succede dopo lo dice la schermata, dove c'è posto per dirlo bene: a
 * fotocamera chiusa non c'è un mirino su cui scrivere, e «ricerca in corso» con
 * il suo avanzamento è un pannello, non una riga sopra un'immagine che non c'è
 * più.
 *
 * ## Le regole a cui obbediscono le parole
 *
 *  - **Chiavi, mai frasi.** `business-logic` non sa l'italiano; la app taglia la
 *    chiave contro `@nutrevo/i18n`. Lo impone il lint, e la direzione delle
 *    frecce in `CLAUDE.md`.
 *  - **L'esito, mai il meccanismo.** `move_closer` è una cosa che chi legge può
 *    fare; `no_contrast` è una cosa che abbiamo misurato, cioè un codice
 *    d'errore con più sillabe.
 *  - **Una chiave, uno stato.** Se due situazioni meritano la stessa frase, o
 *    sono la stessa situazione o la frase è sbagliata.
 *  - **Silenzio dove non c'è niente da dire.** Un'installazione senza lettore
 *    non è un guasto da annunciare, e `idle` è la risposta onesta.
 */
import type { FrameVerdict } from "./frameGate.js";
import type { ScanPhase } from "./scanPhase.js";

/**
 * Dov'è il lettore ottico del dispositivo.
 *
 * `absent` e `unavailable` non sono la stessa cosa, e tenerli distinti è il
 * motivo per cui questo non è un booleano. `absent` è una piattaforma che non ha
 * niente da caricare: non è fallito niente, e parlarne sarebbe descrivere una
 * macchina che chi legge non sta usando. `unavailable` è un lettore che esiste,
 * è stato chiesto e non è arrivato.
 */
export type ReaderPhase =
  | "unknown"
  | "preparing"
  /**
   * Ancora in arrivo, e da abbastanza tempo che tacere sarebbe una bugia per
   * omissione. Separato da `preparing` perché i due meritano frasi diverse: la
   * prima è un'attesa che nessuno nota, la seconda un'attesa che qualcuno sta
   * per abbandonare.
   */
  | "preparing_slowly"
  | "ready"
  | "absent"
  | "unavailable";

/** Che cosa dice il mirino. Una chiave, tradotta dalla app. */
export type ViewfinderStatus =
  /** Niente: o non si legge su questa installazione, o la fotocamera è chiusa. */
  | "idle"
  /** Il motore non arriverà: lo diciamo mentre si raccoglie ancora. */
  | "unavailable"
  | "too_dark"
  | "move_closer"
  | "hold_still"
  /** Il fotogramma è buono ed è stato tenuto: «così va bene, resta fermo». */
  | "holding";

export interface ViewfinderInput {
  /** Se questa installazione legge il fronte di una confezione. */
  readonly enabled: boolean;
  readonly reader: ReaderPhase;
  /** Dove siamo nel giro. Solo con la fotocamera aperta c'è un mirino. */
  readonly phase: ScanPhase;
  /** Com'era l'ultimo fotogramma, o `null` prima che ne arrivi uno. */
  readonly frame: FrameVerdict | null;
}

/**
 * L'ordine conta ed è l'argomento di questo file.
 *
 * Più d'una di queste è vera insieme mentre il conto scorre — il motore sta
 * arrivando **e** la mano trema — e quella che si mostra è quella che spiega
 * l'attesa in cui chi legge si trova davvero.
 */
export function viewfinderStatus(input: ViewfinderInput): ViewfinderStatus {
  // Qui non si legge niente, quindi non si dice niente. Vedi `ReaderPhase`.
  if (!input.enabled || input.reader === "absent") return "idle";

  // Fuori dalla fotocamera aperta non c'è un mirino: o non è ancora partita,
  // o si è chiusa e la schermata ha preso la parola. **Questa riga è la
  // correzione del difetto**: prima, fuori dal lavoro vero, il mirino
  // continuava a dire «sto leggendo».
  //
  // L'avvio parla come la raccolta, di proposito: durante il suo secondo i
  // fotogrammi arrivano già, e dire «troppo buio» mentre si può ancora
  // rimediare è l'unico momento in cui quella frase serve davvero. Quello che
  // succede **dopo** lo dice il centro dell'inquadratura, non questa riga.
  if (input.phase !== "collecting" && input.phase !== "arming") return "idle";

  // Prima dell'esito di un fotogramma: un lettore che non arriverà rende bugia
  // ogni altra riga, compreso un allegro «tieni fermo».
  if (input.reader === "unavailable") return "unavailable";

  /*
   * Del motore che sta arrivando il mirino **non parla**, né quando è svelto né
   * quando è lento: il conto alla rovescia sta già mostrando che qualcosa
   * succede, e cinque secondi finiscono prima che un'attesa diventi lunga. Chi
   * ne parla è il pannello della ricerca, dopo, dove c'è posto per dire a che
   * punto siamo (`SearchingStep`).
   */

  if (input.frame === null) return "idle";

  switch (input.frame) {
    case "too_dark":
      return "too_dark";
    // Niente è sopravvissuto alla riduzione a una miniatura 8×8, che su una
    // confezione vuol dire che la confezione ci sta dentro troppo piccola.
    case "no_contrast":
      return "move_closer";
    case "moving":
      return "hold_still";
    case "still":
      // Il fotogramma è buono ed è finito nella raccolta. È l'unica riga
      // positiva del mirino, e dice una cosa sola e vera.
      return "holding";
  }
}
