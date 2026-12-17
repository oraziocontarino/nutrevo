/**
 * The only way to take an error away from the middleware.
 *
 * An entry in here says «this one I handle myself», and `reason` says who does. Whoever
 * adds an entry **must** handle that error where it lands: a whitelisted error that
 * nobody shows is an error that disappears in silence (CLAUDE.md, «Regole che non si
 * discutono»). Every entry carries its own test in `whitelist.test.ts`, so that an entry
 * that stops matching is noticed by the suite and not by a user.
 *
 * The whitelist is for cases that are expected and narrow. An entry with `status: 500`,
 * or one without `endpoint`, is the moment to stop and ask instead.
 *
 * `docs/tech/API.md` foresees further entries. The ones whose handler now exists are
 * below, each naming the hook of `@nutrevo/business-logic` that deals with it.
 * `evaluation_not_found` is still **not** here: no screen decides anything about it
 * yet, and an entry without a handler is the silence this file exists to prevent. It
 * lands with the wave that handles it.
 */
import type { ProblemCode } from "@nutrevo/contracts";
import type { AppApiError } from "./types.js";

/**
 * One entry of the whitelist.
 *
 * An entry matches when **every** field it declares matches; the fields it leaves out do
 * not constrain anything. Each field takes one value or a list of them.
 *
 * `reason` is not optional: the type makes an entry without one impossible to write.
 */
export interface ApiErrorWhitelistEntry {
  /** `operationId` of the contract, which is the name of the RTK Query endpoint. */
  endpoint?: string | string[];
  status?: number | number[];
  /** The `code` of the `problem+json` body. */
  code?: ProblemCode | ProblemCode[];
  /** Who shows this error instead of the middleware. Required. */
  reason: string;
}

export const API_ERROR_WHITELIST: readonly ApiErrorWhitelistEntry[] = [
  {
    endpoint: "login",
    status: 401,
    code: "invalid_credentials",
    reason:
      "Il form di accesso mostra l'errore sotto il campo password, dove l'utente sta guardando: un avviso di sistema direbbe la stessa cosa più lontano",
  },
  {
    endpoint: "refineScanText",
    status: 429,
    code: "rate_limited",
    reason:
      "`useOcrScan` smette di leggere il testo e lascia lavorare il solo codice a barre, in silenzio: il raffinamento gira in sottofondo mentre l'utente inquadra, non l'ha chiesto nessuno, e un avviso di sistema sopra la fotocamera annuncerebbe un guasto dove guasto non c'è — qui in più il limite è per persona ed è previsto: chi ha inquadrato trenta volte in dieci minuti ha finito la sua quota, non ha rotto niente",
  },
  {
    endpoint: "createLookup",
    status: 404,
    code: "product_not_found",
    reason:
      "La schermata di ricerca propone la ricerca AI invece di un avviso: il prodotto non censito è il caso normale, non un guasto",
  },
  {
    endpoint: [
      "login",
      "register",
      "requestPasswordReset",
      "resetPassword",
      "submitReviewEdit",
      "createLookup",
      "updateDietaryPreferences",
      "reportProduct",
      "setProductReportStatus",
      "rejectReviewEdit",
      "retireProduct",
      "updateProduct",
      "createProduct",
      "extractProduct",
      "createPet",
      "updatePet",
    ],
    status: 422,
    code: "validation_failed",
    reason:
      "Un 422 porta `ValidationProblem.issues` con il `path` puntato di ogni campo: il form li riversa uno per uno con `setError`, sotto il campo che li riguarda",
  },
  {
    endpoint: "createProduct",
    status: 409,
    code: "duplicate_product",
    reason:
      "`useProductCreateForm` (`duplicate`) mostra quale prodotto c'è già e offre di aprirlo: chi censisce a mano incontra di continuo prodotti già a catalogo, e un avviso di sistema gli farebbe perdere ciò che ha appena digitato",
  },
  {
    endpoint: "register",
    status: 409,
    code: "email_taken",
    reason:
      "`useRegisterForm` mette l'errore sotto il campo email della schermata di registrazione, dove si rimedia cambiando indirizzo o andando all'accesso: un avviso di sistema lascerebbe il campo pulito",
  },
  {
    endpoint: "changePassword",
    status: 422,
    code: "wrong_password",
    reason:
      "`useChangePasswordForm` mette l'errore sotto il campo della password in corso, nella schermata di cambio password: è l'unico campo che l'utente può correggere",
  },
  {
    endpoint: "resetPassword",
    status: 400,
    code: "reset_token_invalid",
    reason:
      "La pagina di reimpostazione (`useResetPasswordForm`, `failure`) dice che il collegamento non è valido e offre di richiederne un altro: non è un guasto di rete ed è il campo nessuno a sbagliare",
  },
  {
    endpoint: "resetPassword",
    status: 410,
    code: "reset_token_expired",
    reason:
      "Il collegamento dell'email è scaduto: la pagina di reimpostazione (`useResetPasswordForm`, `failure`) lo dice e rimanda alla richiesta di un nuovo collegamento",
  },
  {
    endpoint: "completeOAuth",
    status: 400,
    code: "oauth_state_invalid",
    reason:
      "La pagina di ritorno dal fornitore (`useOAuthSignIn`, `complete`) dice che l'accesso non si è concluso e offre di ricominciare: lo `state` non combacia, e riprovare è l'unica cosa da fare",
  },
  {
    endpoint: "completeOAuth",
    status: 409,
    code: "email_taken",
    reason:
      "Il fornitore non ha dichiarato verificata quell'email, quindi non la colleghiamo a un account che esiste già: la pagina di ritorno (`OAuthCallbackScreen`) spiega di entrare con la password e collegare il fornitore dal profilo, che non è un guasto ma l'unica strada",
  },
  {
    endpoint: "addFavorite",
    status: 409,
    code: "favorite_already_exists",
    reason:
      "Il prodotto è già fra i preferiti: è l'esito voluto, non un guasto. L'interruttore mostra già il cuore pieno e non deve dire niente",
  },
  {
    endpoint: ["getLookup", "selectLookupCandidate"],
    status: 404,
    code: "lookup_not_found",
    reason:
      "`useProductLookup` e `useLookupCandidateSelection` portano lo stato a `failed` e la schermata ripropone la ricerca: la ricerca non c'è più, e ricominciare è l'unica cosa da fare",
  },
  {
    endpoint: ["getLookup", "selectLookupCandidate"],
    status: 410,
    code: "lookup_expired",
    reason:
      "La ricerca è scaduta mentre il client la rileggeva: `useProductLookup` smette di rileggere, porta lo stato a `failed` e la schermata ripropone la ricerca",
  },
  {
    endpoint: "removeFavorite",
    status: 404,
    code: "not_found",
    reason:
      "Togliere un preferito che non c'è più è già l'esito voluto: `useFavorites` toglie il segno di attesa e l'elenco si ricarica da solo",
  },
  {
    endpoint: "deleteHistoryEntry",
    status: 404,
    code: "history_entry_not_found",
    reason:
      "La riga di cronologia era già sparita, che è ciò che l'utente ha chiesto: `useHistory` toglie il segno di attesa e la lista si ricarica",
  },
  {
    endpoint: "deletePet",
    status: 404,
    code: "pet_not_found",
    reason:
      "L'animale era già sparito, che è ciò che l'utente ha chiesto: `usePets` toglie il segno di attesa e l'elenco si ricarica da solo",
  },
  {
    endpoint: ["approveReviewEdit", "rejectReviewEdit"],
    status: 409,
    code: "review_edit_not_pending",
    reason:
      "Un altro amministratore ha già deciso quella proposta: `useAdminReviewEditQueue` lascia che la coda si ricarichi e la riga sparisce, che è l'informazione utile",
  },
  {
    endpoint: "setProductReportStatus",
    status: 409,
    code: "product_report_not_open",
    reason:
      "Un altro amministratore ha già chiuso quella segnalazione: `useAdminProductReportQueue` lascia che la coda si ricarichi e la riga passa fra le chiuse, che è l'informazione utile — esattamente come per le proposte di modifica",
  },
  {
    endpoint: "reportProduct",
    status: 409,
    code: "product_report_limit_reached",
    reason:
      "Chi segnala ha già una segnalazione aperta su questo prodotto: `useProductReportForm` porta l'esito a `alreadyReported` e il riquadro dice che è già stata ricevuta. Non è un guasto, ed è l'unica cosa che si può dire senza promettere un intervento",
  },
];

/** True when `value` is the declared one, or is among the declared ones. */
function matches<T>(declared: T | T[] | undefined, value: T | null): boolean {
  if (declared === undefined) {
    return true;
  }
  if (value === null) {
    return false;
  }
  return Array.isArray(declared)
    ? declared.includes(value)
    : declared === value;
}

/** The entry that covers this error, or `undefined` when the middleware has to decide. */
export function findWhitelistEntry(
  error: AppApiError,
  whitelist: readonly ApiErrorWhitelistEntry[] = API_ERROR_WHITELIST,
): ApiErrorWhitelistEntry | undefined {
  return whitelist.find(
    (entry) =>
      matches(entry.endpoint, error.endpoint) &&
      matches(entry.status, error.status) &&
      matches(entry.code, error.code),
  );
}

/** Whether the middleware has to keep quiet about this error. */
export function isWhitelisted(
  error: AppApiError,
  whitelist: readonly ApiErrorWhitelistEntry[] = API_ERROR_WHITELIST,
): boolean {
  return findWhitelistEntry(error, whitelist) !== undefined;
}
