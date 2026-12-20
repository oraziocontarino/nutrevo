/**
 * Le fasi della lettura del fronte, e — accanto, nello stesso file — come si
 * esce da ognuna.
 *
 * ## Perché la seconda metà sta qui
 *
 * Perché il difetto che è costato due diagnosi sbagliate e tre giorni era uno
 * stato appeso: dopo una raffica il cancello di immobilità si **disarmava**, e
 * chi teneva ferma una lattina non ne otteneva mai una seconda. Niente era in
 * volo, niente sarebbe mai successo, e la schermata diceva «Sto leggendo…».
 * Nessuno dei due pezzi di quel guasto era scritto da nessuna parte: andava
 * dedotto leggendo tre file.
 *
 * Quindi la regola sta dove si dichiarano le fasi, e un test la impone
 * (`scanPhase.test.ts`): **ogni fase ha una scadenza o un bottone.** Una fase
 * in cui qualcosa è in volo deve finire da sola; una in cui non è in volo
 * niente deve offrire qualcosa da premere. Nessuna fase può avere né l'una né
 * l'altro — quella è esattamente la schermata della segnalazione.
 *
 * ## Il giro
 *
 * ```
 * idle ──primo fotogramma──► arming ──un secondo──► collecting ──a zero──►
 *   ▲                                                   │
 *   │                                            recognising ──┬──► done
 *   │                                                          └──► failed
 *   └───────── reset ──────────────── il codice a barre vince ─────────┘
 * ```
 */

/** Dove si trova la lettura del fronte. */
export type ScanPhase =
  /**
   * Fotocamera aperta, conto non ancora partito: o non c'è niente da leggere
   * (installazione senza raffinamento, lettore assente) o il primo fotogramma
   * deve ancora arrivare. Il codice a barre intanto gira, come sempre.
   */
  | "idle"
  /**
   * Il secondo di grazia prima che il conto parta.
   *
   * Al centro dell'inquadratura si legge che l'analisi sta per cominciare, e
   * nient'altro succede: i fotogrammi di questo secondo **non** entrano nella
   * raccolta. Esiste perché il conto dei cinque secondi partiva nell'istante in
   * cui la fotocamera consegnava il primo fotogramma — cioè prima che chi tiene
   * la scatola avesse finito di alzarla — e quei secondi li pagava
   * l'inquadratura.
   *
   * La fotocamera è già aperta e il lettore di codici gira: se compare un
   * codice vince lui, qui come dappertutto.
   */
  | "arming"
  /** I cinque secondi dichiarati: si raccolgono i fotogrammi buoni. */
  | "collecting"
  /** Fotocamera chiusa, riconoscimento e raffinamento in corso. */
  | "recognising"
  /** C'è una proposta da mostrare. */
  | "done"
  /** Non è venuto fuori niente di spendibile, e lo si dice. */
  | "failed";

/** Tutte, per il test che le conta. L'ordine è quello del giro. */
export const SCAN_PHASES: readonly ScanPhase[] = [
  "idle",
  "arming",
  "collecting",
  "recognising",
  "done",
  "failed",
];

/** Come finisce una fase: da sola, o perché qualcuno preme qualcosa. */
export interface PhaseEscape {
  /**
   * Entro quanto la fase finisce **da sé**, nel caso peggiore, o `null` se non
   * finisce da sé. Non è un timer: è il conto, scritto, di ciò che la limita.
   */
  readonly deadlineMs: number | null;
  /**
   * Che cosa può premere chi aspetta, o `null` se non c'è niente da premere
   * perché la fase finisce da sé comunque. Il nome è quello del metodo che
   * `useOcrScan` espone, così il confronto con il codice è meccanico.
   */
  readonly userExit: string | null;
}

/** Quanto durano i cinque secondi dichiarati. Numero scelto dall'utente. */
export const COLLECT_WINDOW_MS = 5_000;

/**
 * Il secondo prima del conto. «Circa un secondo», chiesto dall'utente.
 *
 * Scritto come costante e non come numero sparso perché è una scadenza, e in
 * questo file una scadenza è ciò che impedisce a una fase di restare appesa:
 * `SCAN_PHASE_ESCAPES` la legge, e il test la pretende.
 */
export const ARM_WINDOW_MS = 1_000;

/**
 * Il tetto del riconoscimento, scritto per intero.
 *
 * Preparazione del motore (`PREPARE_DEADLINE_MS`, 30 s) più sei letture da
 * `READ_DEADLINE_MS` (10 s) l'una: 90 s nel caso in cui tutto va al limite,
 * che le misure dicono irraggiungibile — una lettura vera costa 0,03–0,74 s su
 * un Mac e meno di un secondo e mezzo anche su un telefono lento
 * (`tools/ocrbench/run.mts`). Il numero sta qui perché un tetto che nessuno sa
 * dire non è un tetto; e `scanPhase.test.ts` lo pretende esattamente uguale a
 * `PREPARE_DEADLINE_MS + READINGS_PER_SCAN × READ_DEADLINE_MS`, così chi alza
 * le letture senza alzare il tetto rompe lì, non su uno schermo.
 */
export const RECOGNISE_CEILING_MS = 90_000;

/**
 * La tabella che il test legge.
 *
 * `collecting` e `recognising` finiscono da sole **e** hanno un bottone, che è
 * più di quanto la regola chieda: chi aspetta non deve essere costretto ad
 * aspettare solo perché il programma ha una scadenza.
 */
export const SCAN_PHASE_ESCAPES: Readonly<Record<ScanPhase, PhaseEscape>> = {
  // Niente in volo: la fotocamera è aperta e il codice a barre gira. Si esce da
  // qui inquadrando (parte il conto) o lasciando la schermata.
  idle: { deadlineMs: null, userExit: "abandon" },
  // Finisce da sé dopo il suo secondo, e intanto si può sempre lasciare la
  // schermata: la fotocamera è aperta e il codice a barre gira.
  arming: { deadlineMs: ARM_WINDOW_MS, userExit: "abandon" },
  collecting: { deadlineMs: COLLECT_WINDOW_MS, userExit: "giveUp" },
  recognising: { deadlineMs: RECOGNISE_CEILING_MS, userExit: "giveUp" },
  done: { deadlineMs: null, userExit: "reset" },
  failed: { deadlineMs: null, userExit: "reset" },
};

/** Perché la lettura non ha prodotto niente. Mai un codice, mai una scusa. */
export type ScanFailure =
  /** Si è letto, e non ne è uscito abbastanza per cercare un prodotto. */
  | "unreadable"
  /** Il motore non è arrivato o non ha risposto: oggi, qui, non si legge. */
  | "reader_unavailable"
  /** Si è letto, e il passo che mette in ordine le parole non è riuscito. */
  | "service"
  /** Chi aspettava ha rinunciato, ed è un esito come gli altri. */
  | "cancelled";
