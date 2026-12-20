/**
 * The barcode scanner, minus the two sentences that are not the same on the two
 * platforms: `description` and `permissionDeniedDescription`. The web offers a
 * photo to upload when the camera will not do, the phone offers the search by
 * name, and `BarcodeScanner` is the one component of the project whose
 * implementation really differs. Each app adds its own two lines.
 */
/**
 * The one reason a scan fails that is worded the same everywhere: nothing was
 * read. The other two depend on what the platform can offer instead, so each app
 * builds its own `Record<ScanErrorReason, string>` around this line.
 */
export const scanUnreadable =
  "La lettura non è riuscita: succede. Inquadra di nuovo il codice, con la confezione ferma e ben illuminata.";

/**
 * La connessione non è sicura, quindi la fotocamera non esiste: non è un guasto, è
 * una regola del browser, e l'unica cosa che l'utente può fare è cambiare indirizzo.
 * La frase sta qui perché è la stessa ovunque la si incontri, e dice che cosa fare
 * invece di limitarsi a dire che è andata male. Il telefono, dentro l'app, non la
 * incontra mai: ci arriva solo chi apre il sito da un indirizzo in `http://`.
 */
export const scanInsecureContext =
  "La fotocamera funziona solo su una connessione sicura. Apri lo stesso indirizzo " +
  "scrivendo «https://» davanti, accetta l'avviso sul certificato e riprova. " +
  "Intanto puoi caricare una foto del codice a barre: funziona comunque.";

/**
 * La fotocamera si accende da sola all'ingresso nella pagina: premere «Scansiona»
 * nella navigazione è già il consenso, e un bottone «accendi la fotocamera» era un
 * passo in più che nessuno capiva. Per questo `start` non esiste più, e per questo
 * `hint` — la riga sotto il mirino — sta qui e non nelle due app: ora il
 * comportamento è lo stesso di qua e di là.
 */
export const scan = {
  title: "Scansiona un codice a barre",
  videoLabel: "Inquadratura della fotocamera",
  hint: "Inquadra il codice a barre sulla confezione",
  preparing: "Accensione della fotocamera…",
  uploadLabel: "Carica una foto del codice a barre",
  reset: "Scansiona un altro prodotto",
  detectedTitle: "Codice rilevato",
  detectedDescription: "Cerchiamo il prodotto, un attimo…",
  detectedSpinnerLabel: "Ricerca del prodotto in corso",
  permissionDeniedTitle: "Fotocamera non autorizzata",
  errorTitle: "Scansione non riuscita",

  /*
   * Le parole della lettura del fronte della confezione.
   *
   * `hint` resta quello di sopra dove il raffinamento non c'è: la riga sotto il
   * mirino non può promettere una lettura che in quella installazione non
   * avviene. È la regola del progetto sulle promesse, applicata alla riga più
   * piccola che ci sia.
   */
  hintWithReading:
    "Inquadra il codice a barre, oppure il fronte della confezione",
  /**
   * Il titolo dell'anteprima.
   *
   * Dice «abbiamo letto», non «abbiamo riconosciuto»: quello che si mostra è il
   * testo ripulito di ciò che la fotocamera ha visto, e nient'altro.
   */
  readingTitle: "Letto sulla confezione",
  /**
   * Il conto alla rovescia, in una riga sotto il numero.
   *
   * Dal 20 dicembre 2026 dice **il gesto**, non lo stato: i cinque secondi
   * servono a ruotare lentamente la confezione (`SCAN-SWEEP.md`), e una riga
   * che descrive la macchina («scansione in corso») mentre l'unica cosa che
   * dipende da chi legge è il polso sarebbe l'ennesima frase che tace sul
   * comando. «Scansione in corso» descriveva un'attesa; qui serve un'istruzione
   * vera per cinque secondi: la lettura VERA la dice il pannello, dopo, con
   * «Ricerca in corso». Niente web, niente AI: in questi cinque secondi non si
   * tocca né l'uno né l'altra (`CLAUDE.md`, le parole descrivono l'esito).
   */
  countdownHint: "Ruota lentamente la confezione nel riquadro",
  /**
   * Il secondo prima del conto, al centro dell'inquadratura.
   *
   * Chiesta dall'utente così: «Mostriamo al centro "L'analisi partirà a
   * breve..." e dopo circa 1 secondo avviamo il timer con "Scansione in
   * corso"». Dice che sta per cominciare e **non** che sta già leggendo,
   * perché in quel secondo non si legge niente: si raccoglie zero, e i
   * fotogrammi di quel secondo si buttano apposta.
   */
  startingSoon: "L’analisi partirà a breve…",
  /** Il titolo del pannello che prende il posto della fotocamera. */
  searchingTitle: "Ricerca in corso",
  searchingSpinnerLabel: "Lettura della confezione in corso",
  /** Chi aspetta deve poter rinunciare: nessuna fase è una trappola. */
  giveUp: "Annulla",
  /** E chi non ha ottenuto niente deve poter riprovare, senza rileggere nulla. */
  tryAgain: "Prova di nuovo",
} as const;

/**
 * Il bottone che cerca il prodotto letto sul fronte.
 *
 * Mostra le parole proposte, perché chi preme deve poter vedere **prima** che
 * cosa sta per cercare: se la lettura ha sbagliato, il posto in cui accorgersene
 * è il bottone e non la pagina dei risultati.
 */
export function scanSearchForReading(
  brand: string | null,
  name: string | null,
): string {
  const words = [brand, name].filter((word) => word !== null).join(" ");

  return `Cerca \u00ab${words}\u00bb`;
}

/**
 * Le righe nel mirino: che cosa sta succedendo, una frase per volta.
 *
 * Sono nate da un guasto preciso. Qualcuno ha inquadrato il fronte di una lattina
 * e **non è successo niente**: nessuna lettura, nessuna frase, niente che
 * distinguesse «sto lavorando» da «sono rotto». Le soglie rifiutavano ogni
 * fotogramma per un motivo che il programma conosceva benissimo e non diceva a
 * nessuno.
 *
 * E il 20 dicembre 2026 sono state riscritte per il gemello di quel guasto: le
 * due righe che chiedevano la fermata (`hold_still`, `holding`) dicevano il
 * gesto sbagliato su un cilindro, e lo dicevano proprio a chi stava facendo
 * quello giusto. Restano le due righe di qualità — buio, vuoto — che col
 * movimento non c'entrano niente; il gesto lo dicono `rotate` (base del conto)
 * e `turning` (fotogramma buono raccolto). Regola: **una chiave, uno stato**.
 *
 * Le regole a cui obbediscono queste parole:
 *
 *  - **brevissime**, perché si leggono sopra un'immagine in movimento, con una
 *    mano occupata a tenere una scatola;
 *  - **dicono cosa fare**, non cosa abbiamo misurato: «avvicinati», non «contrasto
 *    insufficiente»;
 *  - **nessun codice d'errore**, mai, nemmeno nel caso brutto;
 *  - **non promettono niente che non stia succedendo**: `unavailable` dice che
 *    oggi la lettura del fronte non parte, e non inventa una causa — chi legge
 *    non può sapere se è la rete, il browser o noi, e nemmeno noi lo sappiamo da
 *    qui. Il codice a barre continua a funzionare, e la frase lo dice, perché è
 *    l'unica cosa utile che resta da dire.
 *
 * Le chiavi sono quelle di `ViewfinderStatus` in `@nutrevo/business-logic`: è la
 * app a cucire le due cose, perché `i18n` è una foglia e non conosce gli hook.
 * Una chiave che manca qui ferma il typecheck della app, che è esattamente il
 * posto in cui ci si accorge.
 */
export const scanViewfinder = {
  /**
   * Non c'è niente da dire: nessuna riga si disegna.
   *
   * Ci cade anche tutto quello che succede **fuori** dalla raccolta, e non è un
   * buco: a fotocamera chiusa non c'è un mirino su cui scrivere, e a dire a che
   * punto siamo è il pannello della ricerca.
   */
  idle: null,
  /**
   * Il lettore non c'è, e non arriverà in questa scansione.
   *
   * «Non riesce» e non «non parte»: ci si arriva in due modi — il motore che non
   * è mai arrivato entro la scadenza, e quello che è arrivato e poi non ha
   * risposto. Dall'esterno sono la stessa cosa, e la frase dev'essere vera per
   * tutt'e due. Non dice **perché**: potrebbe essere la rete, il browser o noi,
   * e da qui non lo sappiamo — dirlo sarebbe inventare.
   */
  unavailable:
    "La lettura della confezione non riesce. Il codice a barre funziona lo stesso.",
  too_dark: "Troppo buio",
  move_closer: "Avvicinati alla confezione",
  /**
   * L'invito base dei cinque secondi: il gesto che la raccolta aspetta.
   *
   * Sostituisce «Tieni fermo», che dal 20 dicembre 2026 non esiste più: su un
   * cilindro tenere fermo è il gesto inutile — la ricetta sta dietro, e non
   * entrerà mai in un fotogramma immobile — mentre la rotazione lenta è proprio
   * il movimento che i bucket raccolgono. «lentamente» è la parola tecnica, non
   * un vezzo: è la fretta a sfocare le lettere, non il polso.
   */
  rotate: "Ruota lentamente la confezione",
  /**
   * Il fotogramma buono è entrato nella raccolta: «così».
   *
   * È l'unica riga positiva del mirino, e conferma un fatto avvenuto — la
   * selezione ha preso questo fotogramma — non una speranza. Sostituisce «Va
   * bene così, resta fermo»: quel «così» premiato era l'immobilità, e
   * l'immobilità su una lattina non raccoglie niente. La storia di questa riga
   * resta: al primo «holding» corrispondeva «Sto leggendo…», una frase che
   * copriva due stati e che è costata due diagnosi sbagliate. Una frase che
   * copre due stati è un bug che si presenta come un'etichetta; una frase che
   * premia il gesto sbagliato è peggio, perché si fa ripetere.
   */
  turning: "Così, ruota lentamente",
} as const;

/**
 * Il pannello che prende il posto della fotocamera: a che punto è la ricerca.
 *
 * Non una percentuale finta, che sarebbe un'altra cosa che non è successa, ma
 * **che cosa si sta facendo**. Le chiavi sono quelle di `SearchingStep` in
 * `@nutrevo/business-logic`.
 */
export const scanSearching = {
  preparing: "Sto preparando il lettore…",
  /**
   * La stessa attesa, detta a chi ha cominciato a dubitare.
   *
   * Dopo cinque secondi «sto preparando il lettore…» non è più informazione: è
   * la stessa riga di prima, e una riga che non cambia mentre il tempo passa si
   * legge come una schermata bloccata. Questa dice due cose in più, e tutt'e due
   * vere: che la lentezza è della prima volta soltanto, e che si può annullare.
   */
  preparing_slowly:
    "Sto ancora preparando il lettore: la prima volta può volerci un po'.",
  reading: "Sto leggendo l'etichetta…",
} as const;

/**
 * «Lettura 2 di 3»: l'avanzamento, detto con i numeri veri.
 *
 * È l'unica cosa onesta da mostrare mentre si legge: non una barra che avanza
 * da sola, non una percentuale inventata, ma quante letture sono finite di
 * quante ne erano previste.
 */
export function scanSearchingProgress(done: number, planned: number): string {
  return `Lettura ${String(Math.min(done + 1, planned))} di ${String(planned)}`;
}

/**
 * Perché non è venuto fuori niente, con la cosa da fare accanto.
 *
 * Le chiavi sono quelle di `ScanFailure`. **Il fallimento è un esito, non un
 * guasto**: nessun codice d'errore, nessuna colpa, e mai una causa inventata —
 * se non sappiamo perché il motore non è arrivato, non lo diciamo.
 */
export const scanReadingFailed = {
  unreadable: {
    title: "Non siamo riusciti a leggere l'etichetta",
    /*
     * Il gesto, non la fermata: con lo sweep (SCAN-SWEEP.md) la confezione si
     * ruota lentamente, e riscrivere «con la confezione ferma» qui avrebbe
     * reincendiato il difetto a lettura finita — è l'unica frase che chi ha
     * fallito rilegge prima di riprovare.
     */
    description:
      "Avvicinati un po' e riprova, ruotando lentamente la confezione ben " +
      "illuminata dentro il riquadro. Oppure scrivi marca e nome: funziona sempre.",
  },
  reader_unavailable: {
    title: "Non siamo riusciti a leggere l'etichetta",
    /*
     * Non dice **perché**: potrebbe essere la rete, il browser o noi, e da qui
     * non lo sappiamo. Dice quello che è vero — oggi, qui, non riesce — e le
     * due cose che restano da fare.
     */
    description:
      "Oggi la lettura della confezione non riesce su questo dispositivo. " +
      "Il codice a barre funziona lo stesso, e puoi scrivere marca e nome.",
  },
  service: {
    title: "Non siamo riusciti a completare la ricerca",
    // L'etichetta **è** stata letta: dire «non siamo riusciti a leggere»
    // sarebbe raccontare una cosa che non è successa.
    description:
      "Abbiamo letto l'etichetta ma non siamo riusciti a completare la " +
      "ricerca. Riprova fra poco, oppure scrivi marca e nome.",
  },
  cancelled: {
    title: "Lettura annullata",
    description: "Puoi riprovare quando vuoi, oppure scrivere marca e nome.",
  },
} as const;
