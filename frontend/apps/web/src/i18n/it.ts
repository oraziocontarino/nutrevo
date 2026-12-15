/**
 * The Italian of the web application: `@nutrevo/i18n`, plus the handful of lines
 * that only a browser has.
 *
 * Nothing is reworded here, and nothing is repeated: every sentence the two
 * applications share lives in the package, once, so a correction made for the web
 * is a correction made for the phone too. What is left below is what a phone has
 * no use for — the skip link and the landmarks of a page, the administration
 * panel, and the two sentences about the camera that only make sense where a photo
 * can be uploaded instead. `auth`, `mine` and `profile` used to be here, word for
 * word the same as on the phone: they live in the package now.
 */
import type { ScanErrorReason } from "@nutrevo/business-logic";
import {
  scanInsecureContext,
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
  productCount,
  productTitle,
  rankPosition,
  scaleAccessibleLabel,
  scoreAccessibleLabel,
} from "@nutrevo/i18n";

/**
 * Perché una scansione non ha prodotto un codice. Le frasi sono quelle del
 * browser: qui c'è il ripiego sul caricamento di una foto, `unsupported` vuol dire
 * che questo browser non sa leggere codici a barre dal vivo, e `insecure_context`
 * che la pagina è arrivata in `http://`, dove la fotocamera non esiste affatto.
 */
const scanErrors: Readonly<Record<ScanErrorReason, string>> = {
  unreadable: scanUnreadable,
  insecure_context: scanInsecureContext,
  camera_failed:
    "La fotocamera non è disponibile: puoi caricare una foto del codice.",
  unsupported:
    "Questo browser non sa leggere i codici a barre dal vivo: carica una foto del codice.",
};

export const it = {
  ...shared,
  app: {
    ...shared.app,
    skipToContent: "Vai al contenuto",
    mainLandmark: "Contenuto principale",
    navigation: "Navigazione principale",
    moreNavigation: "Altre sezioni",
    openMenu: "Apri il menù",
    closeMenu: "Chiudi il menù",
    menuTitle: "Menù",
    accountMenu: "Account",
    buildLabel: (builtAt: string): string => `Build del ${builtAt}`,
  },
  nav: {
    ...shared.nav,
    admin: "Amministrazione",
  },
  scan: {
    ...shared.scan,
    description:
      "Inquadra il codice a barre sulla confezione. Se la fotocamera non è disponibile, puoi caricarne una foto.",
    permissionDeniedDescription:
      "Hai negato l'accesso alla fotocamera. Autorizzala nelle impostazioni del browser, oppure carica una foto del codice a barre.",
  },
} as const;

export const translate = {
  ...sharedTranslate,
  scanError: (value: ScanErrorReason): string => scanErrors[value],
};
