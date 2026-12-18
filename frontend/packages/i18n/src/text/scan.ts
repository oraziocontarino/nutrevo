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
  readingSpinnerLabel: "Lettura della confezione in corso",
  /**
   * La via d'uscita da `unavailable`.
   *
   * Riprova **solo il lettore**, non la scansione: il codice a barre sotto sta
   * ancora girando e potrebbe riuscire da un momento all'altro, e buttarlo via
   * per ritentare un download sarebbe togliere a qualcuno la cosa che funziona
   * per riprovare quella che non funzionava.
   */
  retryReading: "Riprova a leggere la confezione",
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
  /** Non c'è niente da dire: nessuna riga si disegna. */
  idle: null,
  preparing: "Sto preparando il lettore…",
  /**
   * La stessa attesa, detta a chi ha cominciato a dubitare che stia succedendo
   * qualcosa.
   *
   * Dopo cinque secondi «sto preparando il lettore…» non è più informazione: è
   * la stessa riga di prima, e una riga che non cambia mentre il tempo passa si
   * legge come una schermata bloccata. Questa dice due cose in più, e tutt'e due
   * vere: che la lentezza è della prima volta soltanto, e che il codice a barre
   * nel frattempo funziona — così chi non vuole aspettare sa che può non farlo.
   */
  preparing_slowly:
    "Sto ancora preparando il lettore: la prima volta può volerci un po'. " +
    "Intanto il codice a barre funziona.",
  /**
   * Il lettore non c'è, e non arriverà in questa scansione.
   *
   * «Non riesce» e non «non parte»: ora ci si arriva in due modi — il motore
   * che non è mai arrivato entro la scadenza, e quello che è arrivato e poi non
   * ha risposto su un fotogramma. Dall'esterno sono la stessa cosa, e la frase
   * dev'essere vera per tutt'e due. Non dice **perché**: potrebbe essere la
   * rete, il browser o noi, e da qui non lo sappiamo — dirlo sarebbe inventare.
   * Accanto, la schermata mette un bottone per riprovare, perché dire a
   * qualcuno che è rotto senza dargli niente da fare è peggio che tacere.
   */
  unavailable:
    "La lettura della confezione non riesce. Il codice a barre funziona lo stesso.",
  too_dark: "Troppo buio",
  move_closer: "Avvicinati alla confezione",
  hold_still: "Tieni fermo",
  /**
   * «Ho guardato e non ci ho capito niente», che non è «tieni fermo».
   *
   * Finché questa riga non c'è stata, chi teneva una scatola perfettamente ferma
   * davanti a un lettore che non ne ricavava nulla si vedeva «sto leggendo…», e
   * poi di nuovo, e poi di nuovo. Due situazioni diverse con la stessa frase: una
   * si risolve stando fermi, l'altra stando fermi non si risolve mai.
   *
   * Dice l'esito e la cosa da fare, e non dice perché: la stampa può essere
   * piccola, lontana, riflettente o storta, e da qui non lo sappiamo. «Avvicinati»
   * è l'unica mossa che le migliora quasi tutte.
   */
  illegible: "Non riesco a leggere l'etichetta: avvicinati",
  reading: "Sto leggendo…",
} as const;
