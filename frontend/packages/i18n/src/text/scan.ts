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
} as const;
