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
 * `docs/tech/API.md` foresees further entries — `removeFavorite` + `not_found`,
 * `evaluation_not_found`, `lookup_not_found`, `lookup_expired`, `review_edit_not_pending`,
 * `history_entry_not_found`. They are deliberately **not** here yet: the hooks and
 * screens that would handle them do not exist, and an entry without a handler is the
 * silence this file exists to prevent. Each lands with the wave that handles it.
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
    endpoint: "createLookup",
    status: 404,
    code: "product_not_found",
    reason:
      "La schermata di ricerca propone la ricerca AI invece di un avviso: il prodotto non censito è il caso normale, non un guasto",
  },
  {
    endpoint: [
      "login",
      "submitReviewEdit",
      "createLookup",
      "updateDietaryPreferences",
    ],
    status: 422,
    code: "validation_failed",
    reason:
      "Un 422 porta `ValidationProblem.issues` con il `path` puntato di ogni campo: il form li riversa uno per uno con `setError`, sotto il campo che li riguarda",
  },
  {
    endpoint: "addFavorite",
    status: 409,
    code: "favorite_already_exists",
    reason:
      "Il prodotto è già fra i preferiti: è l'esito voluto, non un guasto. L'interruttore mostra già il cuore pieno e non deve dire niente",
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
