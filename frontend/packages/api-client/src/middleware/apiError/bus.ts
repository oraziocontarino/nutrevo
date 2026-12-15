/**
 * How a failed request leaves this package.
 *
 * The middleware runs on React Native as well as in a browser: it has no DOM, no
 * `window`, no toast library and no `Alert`. It says **what happened**, once, and each
 * app decides how to show it — the web registers a toast of `design-system/web`, mobile
 * an `Alert`. The registration lives in the app, never here.
 *
 * The bus is deliberately tiny: subscribe, unsubscribe, emit. No state, no replay — a
 * listener registered after the fact has missed the event, which is what you want for
 * something that is shown and then gone.
 */
import type { ProblemCode } from "@nutrevo/contracts";
import type { AppApiError } from "./types.js";

/** What the app has to do about the error, decided once by the middleware. */
export type ApiErrorOutcome =
  /** The session is over: the tokens are already dropped, the app sends the user back to sign in. */
  | "session-ended"
  /** Nothing the user can do: a 5xx, no network, an answer that could not be read. */
  | "service-failure"
  /** The request was refused for a reason the user can act on: a 4xx with its `code`. */
  | "request-failure";

/**
 * The key of the sentence to show. A **key**, never translated text: the phrase belongs
 * to the app, exactly as `labelKey` belongs to the interface and not to the contract.
 */
export type ApiErrorMessageKey =
  | "apiError.offline"
  | "apiError.generic"
  | "apiError.sessionEnded"
  | `apiError.code.${ProblemCode}`;

export interface ApiErrorEvent {
  readonly error: AppApiError;
  readonly outcome: ApiErrorOutcome;
  readonly messageKey: ApiErrorMessageKey;
}

export type ApiErrorListener = (event: ApiErrorEvent) => void;

/** Unregisters a listener. Calling it twice is harmless. */
export type Unsubscribe = () => void;

const listeners = new Set<ApiErrorListener>();

/** Registers a listener and gives back the way to take it off again. */
export function onApiError(listener: ApiErrorListener): Unsubscribe {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Hands the event to every listener. One listener that throws does not stop the others
 * and does not break the dispatch the middleware is in the middle of.
 */
export function emitApiError(event: ApiErrorEvent): void {
  for (const listener of [...listeners]) {
    try {
      listener(event);
    } catch {
      // A listener is the app's business. Its failure is not the store's.
    }
  }
}

/** Forgets every listener. For tests, so one does not leak into the next. */
export function clearApiErrorListeners(): void {
  listeners.clear();
}
