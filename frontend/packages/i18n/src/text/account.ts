/**
 * Le schermate di accesso e «I miei prodotti», il contenitore del profilo.
 *
 * Frasi che web e telefono mostrano **con le stesse parole**: stanno qui e non in
 * `apps/*` perché nominano un fatto del prodotto Nutrevo — il nome del
 * contenitore di cronologia e preferiti, che la password si cambia dal sito — e
 * una correzione va fatta una volta sola. Resta locale solo ciò che esiste su una
 * piattaforma sola.
 */

/** La sola frase di accesso rimasta qui: quella delle schermate di accesso, web e mobile. */
export const auth = {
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
