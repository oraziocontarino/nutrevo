/**
 * The sentence of every error the middleware decided to show.
 *
 * `ApiErrorMessageKey` is declared here instead of being imported from
 * `@nutrevo/api-client`, because this package is a leaf: it knows the contracts
 * and nothing else. The two declarations cannot drift in silence — the apps pass
 * the middleware's own key straight into `translate.apiError`, so a key that
 * exists on one side and not on the other fails `typecheck` at the call site.
 */
import type { ProblemCode } from "@nutrevo/contracts";

/** The key of the sentence to show. A **key**, never translated text. */
export type ApiErrorMessageKey =
  | "apiError.offline"
  | "apiError.generic"
  | "apiError.sessionEnded"
  | `apiError.code.${ProblemCode}`;

export const apiErrors: Readonly<Record<ApiErrorMessageKey, string>> = {
  "apiError.offline": "Sei senza rete: riprova quando torna il collegamento.",
  "apiError.generic": "Qualcosa è andato storto. Riprova fra poco.",
  "apiError.sessionEnded": "La sessione è scaduta: accedi di nuovo.",
  "apiError.code.validation_failed": "Alcuni dati inviati non vanno bene.",
  "apiError.code.unauthorized": "Serve l'accesso per questa operazione.",
  "apiError.code.forbidden": "Non hai i permessi per questa operazione.",
  "apiError.code.invalid_credentials": "Email o password non corrispondono.",
  "apiError.code.session_expired": "La sessione è scaduta: accedi di nuovo.",
  "apiError.code.not_found": "Non abbiamo trovato quello che cercavi.",
  "apiError.code.product_not_found": "Questo prodotto non è a catalogo.",
  "apiError.code.evaluation_not_found":
    "Questo prodotto non ha ancora una valutazione.",
  "apiError.code.lookup_not_found": "Questa ricerca non esiste più.",
  "apiError.code.lookup_expired": "La ricerca è scaduta: rilanciala.",
  "apiError.code.review_edit_not_found": "Questa proposta non esiste più.",
  "apiError.code.review_edit_not_pending":
    "Questa proposta è già stata decisa.",
  "apiError.code.product_report_not_found": "Questa segnalazione non esiste.",
  "apiError.code.product_report_not_open":
    "Questa segnalazione è già stata chiusa.",
  "apiError.code.product_report_limit_reached":
    "Hai già una segnalazione aperta su questo prodotto.",
  "apiError.code.ranking_not_found": "Questa classifica non esiste.",
  "apiError.code.favorite_already_exists": "È già fra i preferiti.",
  "apiError.code.history_entry_not_found":
    "Questa voce di cronologia non esiste più.",
  "apiError.code.pet_not_found": "Questo animale non c'è più.",
  "apiError.code.conflict": "Qualcun altro ha cambiato questi dati nel mentre.",
  "apiError.code.duplicate_product": "Questo prodotto è già a catalogo.",
  "apiError.code.email_taken":
    "Questo indirizzo è già registrato. Prova ad accedere, oppure recupera la password.",
  "apiError.code.reset_token_invalid":
    "Questo collegamento per reimpostare la password non è valido. Chiedine uno nuovo.",
  "apiError.code.reset_token_expired":
    "Questo collegamento è scaduto. Chiedine uno nuovo.",
  "apiError.code.wrong_password": "La password attuale non è corretta.",
  "apiError.code.oauth_state_invalid":
    "L'accesso non è andato a buon fine. Riprova dall'inizio.",
  "apiError.code.oauth_provider_unavailable":
    "Il servizio di accesso non risponde. Riprova fra poco.",
  "apiError.code.oauth_provider_not_enabled":
    "Questo modo di accedere non è attivo.",
  "apiError.code.rate_limited": "Troppe richieste: aspetta qualche istante.",
  "apiError.code.payload_too_large": "I dati inviati sono troppo grandi.",
  "apiError.code.ai_unavailable":
    "La ricerca assistita non è disponibile in questo momento.",
  "apiError.code.ai_invalid_response":
    "La ricerca assistita ha risposto in modo inatteso: riprova.",
  "apiError.code.backend_unavailable":
    "Il servizio non risponde: riprova fra poco.",
  "apiError.code.internal_error": "Errore del servizio. Riprova fra poco.",
};
