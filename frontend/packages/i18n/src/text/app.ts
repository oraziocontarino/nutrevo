/**
 * The chrome around every screen, and the names of the destinations.
 *
 * They are not the same number on the two platforms, and the words are shared
 * anyway: the phone has five tabs, «Profilo» among them, while the web has four
 * and reaches the account from the avatar, as a site does. `nav.profile` names
 * the same place in both — a tab there, a menu entry here.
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
   * Amministrazione, su entrambe le superfici: la voce del menù dell'avatar sul
   * web e una voce della schermata Profilo sul telefono (CLAUDE.md, «Le
   * superfici»). Stava fra le righe che solo il web aggiungeva, finché il
   * pannello era solo web.
   */
  admin: "Amministrazione",
  login: "Accedi",
  logout: "Esci",
} as const;
