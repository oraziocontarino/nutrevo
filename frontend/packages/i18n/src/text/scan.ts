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
  "Non si legge nessun codice: riprova inquadrando meglio.";

export const scan = {
  title: "Scansiona un codice a barre",
  start: "Accendi la fotocamera",
  videoLabel: "Inquadratura della fotocamera",
  uploadLabel: "Carica una foto del codice a barre",
  reset: "Scansiona un altro prodotto",
  detectedTitle: "Codice letto",
  detectedDescription: "Stiamo cercando il prodotto che porta questo codice.",
  permissionDeniedTitle: "Fotocamera non autorizzata",
  errorTitle: "Scansione non riuscita",
} as const;
