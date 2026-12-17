/**
 * The Italian of the mobile application: `@nutrevo/i18n`, plus the handful of
 * lines that only a phone has.
 *
 * Nothing is reworded here, and nothing is repeated: every sentence the two
 * applications share lives in the package, once, so a correction made for the
 * phone is a correction made for the web too. What is left below is what a
 * browser has no use for — «Indietro», the names a stack navigator puts in its
 * header, the tab bar, and the two sentences about the camera where there is no
 * photo to upload.
 *
 * `auth`, `mine` and `profile` used to be written out here as well, word for word
 * the same as on the web — including the «Dal sito» lines, which name where a
 * feature of Nutrevo lives and not something about a phone. They are in
 * `@nutrevo/i18n` now: the keys read the same, the sentences exist once.
 */
import type { ScanErrorReason } from "@nutrevo/business-logic";
import {
  scanUnreadable,
  it as shared,
  translate as sharedTranslate,
} from "@nutrevo/i18n";

export {
  formatDateTime,
  formatInteger,
  formatMeasurement,
  formatNumber,
  formatWeight,
  petAgeLabel,
  petBirthLabel,
  productCount,
  productTitle,
  rankPosition,
  scaleAccessibleLabel,
  scoreAccessibleLabel,
} from "@nutrevo/i18n";

/**
 * Perché una scansione non ha prodotto un codice. Le frasi sono quelle del
 * telefono, non quelle del browser: qui non c'è un ripiego sul caricamento di una
 * foto, e `unsupported` vuol dire che la fotocamera di questo apparecchio non sa
 * leggere codici a barre.
 */
const scanErrors: Readonly<Record<ScanErrorReason, string>> = {
  unreadable: scanUnreadable,
  camera_failed:
    "La fotocamera non è disponibile in questo momento: riprova fra poco.",
  unsupported:
    "Questo apparecchio non sa leggere i codici a barre: cerca il prodotto per nome.",
  insecure_context:
    "La fotocamera funziona solo su una connessione sicura. Apri l'indirizzo in https, oppure carica una foto del codice.",
};

export const it = {
  ...shared,
  app: {
    ...shared.app,
    back: "Indietro",
  },
  nav: {
    ...shared.nav,
    lookup: "Ricerca assistita",
    product: "Scheda prodotto",
    ranking: "Classifica",
    tabBar: "Destinazioni",
  },
  scan: {
    ...shared.scan,
    description: "Inquadra il codice a barre sulla confezione.",
    /** Accettata per parità con il gemello web; qui non c'è caricamento di foto. */
    permissionDeniedDescription:
      "Hai negato l'accesso alla fotocamera. Autorizzala nelle impostazioni del telefono, oppure cerca il prodotto per nome.",
  },
} as const;

export const translate = {
  ...sharedTranslate,
  scanError: (value: ScanErrorReason): string => scanErrors[value],
};
