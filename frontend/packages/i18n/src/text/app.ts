/**
 * The chrome around every screen, and the names of the destinations.
 *
 * They are the same five on the two platforms — Cerca, Classifiche, Scansiona, then
 * «I miei prodotti» or «Accedi», then «Profilo» — and the words are shared. `nav.profile`
 * names the destination on both.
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
  /** The animals of the family: reached from the account, never drawn for a guest. */
  pets: "I miei animali",
  register: "Registrati",
  favorites: "Preferiti",
  preferences: "Preferenze alimentari",
  method: "Metodo di valutazione",
  /*
   * Amministrazione, su entrambe le superfici: una voce della schermata Profilo e del
   * Drawer, sul web come sul telefono (CLAUDE.md, «Le
   * superfici»). Stava fra le righe che solo il web aggiungeva, finché il
   * pannello era solo web.
   */
  admin: "Amministrazione",
  login: "Accedi",
  logout: "Esci",
} as const;
