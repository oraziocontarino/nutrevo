/**
 * The chrome around every screen, and the names of the five destinations.
 *
 * What is missing here is missing on purpose: the web adds its skip link and its
 * landmarks, the phone adds «Indietro» and «Altro». The shell of a platform is
 * the one thing the two applications really do not share.
 */
export const app = {
  name: "Nutrevo",
  loading: "Caricamento in corso",
  retry: "Riprova",
  close: "Chiudi",
  cancel: "Annulla",
  dismissAlert: "Chiudi l'avviso",
  themeToggle: "Tema scuro",
  genericErrorTitle: "Errore",
} as const;

export const nav = {
  history: "Cronologia",
  alternatives: "Alternative",
  scan: "Scansiona",
  rankings: "Classifiche",
  search: "Cerca",
  /** The container that holds history and favourites, on both platforms. */
  mine: "I miei prodotti",
  /** Account, dietary preferences, method, theme, administration. */
  profile: "Profilo",
  register: "Registrati",
  favorites: "Preferiti",
  preferences: "Preferenze alimentari",
  method: "Metodo di valutazione",
  login: "Accedi",
  logout: "Esci",
} as const;
