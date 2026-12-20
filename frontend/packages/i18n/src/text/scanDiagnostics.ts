/**
 * Le parole del pannello di diagnostica della scansione.
 *
 * ## Perché un pannello ha delle parole sue
 *
 * Perché non è un pannello da sviluppatori. Lo apre la persona che ha la
 * scatola in mano, sul suo telefono, e manda uno screenshot: è l'unico modo
 * che abbiamo di sapere che cosa legge un dispositivo che non è qui. Quindi le
 * etichette sono in italiano e dicono **che cosa è stato misurato**, non come
 * si chiama la variabile che lo contiene.
 *
 * Restano tecniche dove la cosa misurata è tecnica — «ritaglio», «flusso
 * video» — perché addolcirle le renderebbe ambigue, e un numero ambiguo in uno
 * screenshot non vale niente.
 *
 * Le chiavi sono quelle di `ScanDiagnosticKey` e `ScanDiagnosticWord` in
 * `@nutrevo/business-logic`: `i18n` è una foglia e non le importa, è la app a
 * cucire le due cose, e una chiave che manca ferma il typecheck della app.
 */

/** L'etichetta di ogni riga. Una per `ScanDiagnosticKey`. */
export const scanDiagnosticLabels = {
  phase: "Fase",
  failure: "Esito",
  /*
   * I tre ingressi della geometria, e sono il motivo per cui questo pannello
   * esiste: l'aritmetica del ritaglio è provata, gli ingressi su un iPhone in
   * verticale no.
   */
  video: "Flusso video (px)",
  element: "Riquadro a schermo (px CSS)",
  remPx: "Un rem (px)",
  crop: "Ritaglio (px del flusso)",
  canvas: "Immagine letta (px)",
  framesSeen: "Fotogrammi visti",
  framesKept: "Fotogrammi tenuti",
  tooDark: "Scartati: troppo bui",
  noContrast: "Scartati: senza stampa",
  /**
   * Non è un giudizio del cancello: il fotogramma aveva luce e stampa, e ha
   * perso la classifica del suo bucket temporale. Con lo sweep (i fotogrammi si
   * raccolgono girando) è lo scarto più frequente, e senza una riga propria
   * `framesSeen` smetterebbe di quadrare — che è il modo in cui ricomincia la
   * quarta diagnosi inventata.
   */
  outOfBucket: "Scartati: fuori bucket",
  readings: "Letture (durata · caratteri)",
  mergedChars: "Caratteri dopo l'unione",
  verdict: "Giudizio sul testo",
} as const;

/**
 * Le parole che un valore può essere. Una per `ScanDiagnosticWord`.
 *
 * I tre giudizi del cancello del testo dicono **quale regola** ha bocciato, ed
 * è la cosa che da fuori non si vedeva: «non siamo riusciti a leggere» copriva
 * tre situazioni diverse, e tre situazioni diverse si correggono in tre modi
 * diversi.
 */
export const scanDiagnosticWords = {
  idle: "Fotocamera aperta, in attesa",
  arming: "Avvio",
  collecting: "Raccolta (i cinque secondi)",
  recognising: "Lettura e ricerca",
  done: "Conclusa",
  failed: "Non riuscita",
  unreadable: "Niente di leggibile",
  reader_unavailable: "Lettore non arrivato",
  service: "Ricerca non completata",
  cancelled: "Annullata",
  too_few_words: "Meno di due parole",
  too_light: "Troppe poche lettere",
  nothing_new: "Niente di nuovo",
  none: "—",
  unknown: "Non misurata",
  worth: "Sufficiente, inviato",
} as const;

/** I titoli e i due bottoni del pannello. */
export const scanDiagnostics = {
  /**
   * La voce che lo apre, in fondo alla schermata.
   *
   * Non un gesto segreto: un gesto che nessuno sa rifare non serve a chi deve
   * mandare lo screenshot, e un pannello che si apre per sbaglio sopra la
   * fotocamera disturberebbe la scansione. Una voce in fondo, dopo tutto il
   * resto, non fa né l'una né l'altra cosa.
   */
  open: "Dettagli tecnici dell'ultima lettura",
  close: "Chiudi i dettagli",
  title: "Dettagli tecnici dell'ultima lettura",
  textsTitle: "Testo letto, come è uscito",
  /** Nessuna lettura: è l'esito più interessante che questo pannello possa dare. */
  noTexts: "Nessuna lettura: non è stato letto niente.",
  /**
   * La promessa, scritta dove si legge.
   *
   * Questi numeri non vanno da nessuna parte: non c'è telemetria, non c'è una
   * chiamata, non finiscono in un log. Chi li vuole far vedere fotografa lo
   * schermo, e decide lui.
   */
  privacy: "Questi dati non escono dal dispositivo: nessuno li riceve.",
} as const;
