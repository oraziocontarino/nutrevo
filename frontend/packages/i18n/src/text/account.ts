/**
 * L'accesso visto dalle schermate private, «I miei prodotti» e il profilo.
 *
 * Tre famiglie che web e telefono mostrano **con le stesse parole**, e che infatti
 * erano finite scritte due volte, una per applicazione. Il criterio per cui stanno
 * qui e non in `apps/*`: una frase resta locale solo se nomina qualcosa che esiste
 * su una piattaforma sola — il caricamento di una foto, le impostazioni del
 * telefono. Tutto ciò che nomina un fatto del prodotto Nutrevo — cosa c'è dietro
 * l'accesso, come si chiama il contenitore di cronologia e preferiti, che la
 * password si cambia dal sito — è dello stesso prodotto su entrambe, e una
 * correzione va fatta una volta sola.
 */

/**
 * L'invito che una schermata privata mostra **al posto** di rimbalzare chi legge
 * sull'accesso. Il titolo dice cosa c'è dietro la porta, schermata per schermata:
 * un «Serve l'accesso» buono per tutte non dice niente a chi è fermo davanti alla
 * propria cronologia.
 */
export const auth = {
  historyTitle: "Accedi per vedere la tua cronologia",
  favoritesTitle: "Accedi per vedere i tuoi preferiti",
  preferencesTitle: "Accedi per impostare le tue preferenze alimentari",
  profileTitle: "Accedi per gestire il tuo profilo",
  /** Il pannello è solo web; la frase è del prodotto, e una sola copia basta. */
  adminTitle: "Accedi per entrare nel pannello di amministrazione",
  description:
    "Con un account ritrovi la cronologia, i preferiti e le preferenze su ogni dispositivo.",
  noAccount: "Non hai un account?",
} as const;

/** «I miei prodotti»: il contenitore di cronologia e preferiti. */
export const mine = {
  title: "I miei prodotti",
  description: "Quello che hai guardato e quello che hai messo da parte.",
  tabsLabel: "I miei prodotti",
} as const;

export const profile = {
  title: "Profilo",
  description: "Il tuo account e il modo in cui leggi Nutrevo.",
  sectionAccount: "Account",
  sectionApp: "Applicazione",
  signedInAs: "Hai effettuato l'accesso come",
  /**
   * Le due cose che sul telefono non si fanno: reimpostare la password e entrare
   * con Google o Apple. Servono collegamenti profondi e un browser dentro l'app —
   * vedi il commento in `ProfileScreen.tsx`. La voce resta scritta, perché chi la
   * cerca deve sapere **dove** si fa, non trovare il nulla. Non è una frase della
   * piattaforma: dice dove vive una funzione di Nutrevo, e lo dice uguale ovunque.
   */
  onWebsite: "Dal sito",
  passwordOnWebsite: "Cambia o reimposta la password",
  providersOnWebsite: "Accedi con Google o Apple",
  onWebsiteDescription:
    "Per ora si fa dal sito di Nutrevo, con lo stesso account.",
} as const;
