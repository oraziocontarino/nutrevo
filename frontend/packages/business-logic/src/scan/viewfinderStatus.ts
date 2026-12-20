/**
 * L'unica riga che il mirino mostra, come chiave.
 *
 * ## Perché esiste, e perché è stata riscritta due volte
 *
 * Esiste perché non c'era, e la sua assenza è costata una segnalazione che
 * nessuno riusciva a spiegare: qualcuno teneva una lattina davanti alla
 * fotocamera e **non succedeva niente**, senza una frase che distinguesse «sto
 * lavorando» da «sono rotto».
 *
 * La prima riscrittura ha tolto il peccato originale: «Sto leggendo…» copriva
 * **due stati** — una lettura davvero in volo e un fotogramma fermo con nessuno
 * che faceva niente — e la seconda diagnosi sbagliata è costata quanto la prima.
 * Una frase che copre due stati è un bug che si presenta come un'etichetta.
 * Da qui la regola: **una chiave, uno stato.**
 *
 * La seconda riscrittura, il 20 dicembre 2026, ha tolto il gesto sbagliato.
 * `hold_still` e `holding` insegnavano a fermarsi, e su un cilindro fermarsi è
 * la cosa inutile: la ricetta sta dietro, e chi sta fermo non la vedrà mai
 * mentre chi gira — il protocollo nuovo, `SCAN-SWEEP.md` — veniva corretto a
 * ogni fotogramma. Le due chiavi sono fuori; restano le due righe di qualità
 * (buio, vuoto) che con il movimento non c'entrano niente, e al posto loro
 * stanno `rotate`, l'invito base del conto, e `turning`, la conferma che il
 * fotogramma che sta entrando nella raccolta è buono.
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
 *  - **Niente promesse che il fotogramma non ha mantenuto.** `turning` — «così»
 *    — si dice solo quando il fotogramma buono è davvero nella raccolta: in
 *    avvio no, che quelli si buttano apposta.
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
  /** L'invito base del conto: il gesto che la raccolta chiede. */
  | "rotate"
  /**
   * Il fotogramma buono è entrato nella raccolta, adesso: «così».
   *
   * È la conferma, non l'invito — e la distinzione è la regola del progetto
   * sulle parole che descrivono l'esito: dire «così» quando il fotogramma è
   * buono è vero, dirlo sempre sarebbe una riga che copre due stati.
   */
  | "turning";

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
 * arrivando **e** la mano sta girando — e quella che si mostra è quella che
 * spiega a chi legge che fare **adesso**.
 */
export function viewfinderStatus(input: ViewfinderInput): ViewfinderStatus {
  // Qui non si legge niente, quindi non si dice niente. Vedi `ReaderPhase`.
  if (!input.enabled || input.reader === "absent") return "idle";

  // Fuori dalla fotocamera aperta non c'è un mirino: o non è ancora partita,
  // o si è chiusa e la schermata ha preso la parola.
  //
  // L'avvio parla come la raccolta, di proposito: durante il suo secondo i
  // fotogrammi arrivano già, e dire «troppo buio» mentre si può ancora
  // rimediare è l'unico momento in cui quella frase serve davvero. Quello che
  // succede **dopo** lo dice il centro dell'inquadratura, non questa riga.
  if (input.phase !== "collecting" && input.phase !== "arming") return "idle";

  // Prima dell'esito di un fotogramma: un lettore che non arriverà rende bugia
  // ogni altra riga, compreso un allegro «ruota lentamente».
  if (input.reader === "unavailable") return "unavailable";

  /*
   * Del motore che sta arrivando il mirino **non parla**, né quando è svelto né
   * quando è lento: il conto alla rovescia sta già mostrando che qualcosa
   * succede, e cinque secondi finiscono prima che un'attesa diventi lunga. Chi
   * ne parla è il pannello della ricerca, dopo, dove c'è posto per dire a che
   * punto siamo (`SearchingStep`).
   */

  if (input.frame === null) {
    // Nessun fotogramma giudicato: in raccolta vale la base del protocollo, in
    // avvio tace — il centro dell'inquadratura sta già dicendo che l'analisi
    // deve ancora partire, e una seconda riga sarebbe una di troppo.
    return input.phase === "collecting" ? "rotate" : "idle";
  }

  switch (input.frame) {
    case "too_dark":
      return "too_dark";
    // Niente è sopravvissuto alla riduzione a una miniatura 8×8, che su una
    // confezione vuol dire che la confezione ci sta dentro troppo piccola.
    case "no_contrast":
      return "move_closer";
    case "clear":
      // Il fotogramma è buono. In raccolta è anche tenuto: «così» è la
      // conferma di un gesto che sta producendo. In avvio è solo buono — non
      // viene raccolto — e la riga onesta resta l'invito, non la conferma.
      return input.phase === "collecting" ? "turning" : "rotate";
  }
}
