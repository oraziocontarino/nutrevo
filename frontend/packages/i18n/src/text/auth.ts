/**
 * Registrazione, password dimenticata, reimpostazione, cambio password e i fornitori.
 *
 * L'accesso vero e proprio sta in `text/login.ts`: qui c'è tutto quello che gli sta
 * intorno. Ogni messaggio d'errore dice **cosa fare**, non soltanto cosa è andato
 * storto: «il collegamento è scaduto» da solo lascia l'utente fermo, «chiedine un
 * altro» lo rimette in cammino.
 */
import type { OAuthProvider } from "@nutrevo/contracts";

export const register = {
  title: "Crea un account",
  description:
    "Con un account tieni i preferiti, la cronologia e le preferenze su tutti i tuoi dispositivi.",
  emailLabel: "Email",
  displayNameLabel: "Come ti chiamiamo",
  passwordLabel: "Scegli una password",
  submit: "Crea l'account",
  submitting: "Creazione in corso",
  emailTaken:
    "Questo indirizzo ha già un account. Accedi, oppure usa un altro indirizzo.",
  haveAccount: "Hai già un account?",
  goToLogin: "Accedi",
  /**
   * È l'errore che si fa più spesso, e da solo lascia fermi: accanto al campo
   * compaiono le due uscite vere, entrare e recuperare la password.
   */
  emailTakenHelp: "Vai all'accesso, oppure:",
} as const;

export const forgotPassword = {
  title: "Password dimenticata",
  description:
    "Scrivi l'indirizzo dell'account: ti mandiamo un collegamento per sceglierne una nuova.",
  emailLabel: "Email",
  submit: "Mandami il collegamento",
  submitting: "Invio in corso",
  // La stessa frase per un indirizzo noto e per uno sconosciuto: il server non dice
  // chi è registrato, e nemmeno questa schermata.
  sentTitle: "Controlla la posta",
  sentDescription:
    "Se quell'indirizzo ha un account, il collegamento è in arrivo. Vale per un'ora sola.",
  backToLogin: "Torna all'accesso",
  /** Il collegamento che sta in fondo all'accesso e accanto a un errore. */
  link: "Password dimenticata?",
} as const;

export const resetPassword = {
  title: "Scegli una nuova password",
  description: "Da adesso entrerai con questa.",
  passwordLabel: "Nuova password",
  submit: "Salva la password",
  submitting: "Salvataggio in corso",
  tokenInvalidTitle: "Collegamento non valido",
  tokenInvalidDescription:
    "Questo collegamento non funziona, o è già stato usato. Chiedine un altro e riprova.",
  tokenExpiredTitle: "Collegamento scaduto",
  tokenExpiredDescription:
    "Il collegamento vale per un'ora. Chiedine un altro e riprova.",
  requestAnother: "Chiedi un nuovo collegamento",
  /** Qualcuno è arrivato qui senza il token: la pagina non mostra il form. */
  missingTokenTitle: "Manca il collegamento",
  missingTokenDescription:
    "Questa pagina si apre dal collegamento che arriva per email. Chiedine uno e riprova da lì.",
} as const;

export const changePassword = {
  title: "Cambia la password",
  description: "Gli altri dispositivi dovranno accedere di nuovo.",
  /** Chi è entrato solo con un fornitore non ha una password da dimostrare. */
  setTitle: "Imposta una password",
  setDescription:
    "Finora entri con Google o con Apple. Con una password potrai entrare anche senza.",
  currentPasswordLabel: "Password attuale",
  newPasswordLabel: "Nuova password",
  submit: "Cambia la password",
  submitting: "Salvataggio in corso",
  wrongPassword: "La password attuale non è questa. Riprova.",
  doneTitle: "Password cambiata",
  // Le altre sessioni il server le chiude apposta: chi non lo sa si spaventa quando
  // il tablet gli chiede di rientrare, e si convince di essere stato derubato.
  doneDescription:
    "Da adesso entra con quella nuova. Su questo dispositivo resti dentro; gli altri dovranno accedere di nuovo.",
  forgotCurrent: "Non ricordi quella attuale?",
} as const;

/**
 * I nomi dei fornitori. Sono marchi, quindi non si traducono — ma stanno qui, in un
 * `Record` sull'enum del contratto, perché un fornitore aggiunto domani non compili
 * finché qualcuno non gli ha dato un nome.
 */
const oauthProviders: Readonly<Record<OAuthProvider, string>> = {
  google: "Google",
  apple: "Apple",
};

export const oauth = {
  /** Sopra i bottoni dei fornitori, sotto il form di accesso. */
  separator: "oppure accedi con",
  signInWith: "Accedi con",
  providers: oauthProviders,
  connecting: "Ti stiamo portando dal fornitore",
  completing: "Un momento, stiamo completando l'accesso",
  stateInvalidTitle: "Accesso non concluso",
  stateInvalidDescription:
    "La risposta non corrisponde alla richiesta. Ricomincia l'accesso da questa pagina.",
  retry: "Ricomincia",
  /**
   * Il fornitore non ha dichiarato **verificata** quell'email, e un indirizzo non
   * verificato non collega a un account che esiste già: sarebbe il modo più semplice
   * di prendersi l'account di qualcun altro. Non è un guasto, quindi non si dice
   * «errore»: si dice come si entra davvero.
   */
  emailTakenTitle: "Questo indirizzo ha già un account",
  emailTakenDescription:
    "Entra con la password e collega il fornitore dal tuo profilo: così sappiamo che l'indirizzo è davvero tuo.",
} as const;
