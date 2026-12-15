/**
 * The one place that decides what a failed request means.
 *
 * `createNutrevoStore` mounts it **after** `baseApi.middleware`, so it sees every
 * rejection RTK Query produces. In a component there is never a `try/catch` around
 * `unwrap()` and never an `if (error.status === 500)`: that decision lives here, once,
 * for everybody (CLAUDE.md, «Regole che non si discutono»).
 *
 * The order is fixed:
 *   1. intercept what was rejected with a value;
 *   2. normalise it to one `AppApiError`, network and unreadable bodies included;
 *   3. ask the whitelist whether to keep quiet;
 *   4. otherwise decide: 401 ends the session, 5xx and no network are generic, a 4xx
 *      speaks through its `code`;
 *   5. write it down **once**.
 *
 * Nothing here touches a screen. It emits an `ApiErrorEvent` on the bus and the app
 * shows it: this file runs on React Native too, where `document` does not exist.
 */
import { isRejectedWithValue, type Middleware } from "@reduxjs/toolkit";
import { sessionEnded } from "../../slices/authSlice.js";
import {
  emitApiError,
  type ApiErrorEvent,
  type ApiErrorMessageKey,
  type ApiErrorOutcome,
} from "./bus.js";
import { normalizeApiError } from "./normalize.js";
import type { AppApiError } from "./types.js";
import { findWhitelistEntry } from "./whitelist.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * The `operationId` the request was made with. RTK Query puts it in `meta.arg`; a
 * rejection that carries no name is still handled, just without one.
 */
function endpointNameOf(action: unknown): string {
  if (
    isRecord(action) &&
    isRecord(action["meta"]) &&
    isRecord(action["meta"]["arg"])
  ) {
    const endpointName = action["meta"]["arg"]["endpointName"];
    if (typeof endpointName === "string") {
      return endpointName;
    }
  }
  return "unknown";
}

/** True when nothing useful came back, or what came back is the service's own fault. */
function isServiceFailure(error: AppApiError): boolean {
  return (
    error.kind === "offline" ||
    error.kind === "parsing" ||
    error.kind === "unknown" ||
    error.status === null ||
    error.status >= 500
  );
}

/**
 * What the app is told. A 5xx, an unreadable answer and a missing network all say the
 * same generic thing: there is nothing the user can do about any of them, and the detail
 * belongs in the log, not on the screen. A 4xx speaks through its `code`.
 */
function decide(error: AppApiError): {
  outcome: ApiErrorOutcome;
  messageKey: ApiErrorMessageKey;
} {
  if (error.status === 401) {
    return { outcome: "session-ended", messageKey: "apiError.sessionEnded" };
  }
  if (error.kind === "offline") {
    return { outcome: "service-failure", messageKey: "apiError.offline" };
  }
  if (isServiceFailure(error)) {
    return { outcome: "service-failure", messageKey: "apiError.generic" };
  }
  return {
    outcome: "request-failure",
    messageKey:
      error.code !== null ? `apiError.code.${error.code}` : "apiError.generic",
  };
}

/** The error, written down once, with the `traceId` that finds it in the logs. */
function logApiError(event: ApiErrorEvent): void {
  const { error } = event;
  console.error("[api]", {
    endpoint: error.endpoint,
    kind: error.kind,
    status: error.status,
    code: error.code,
    outcome: event.outcome,
    detail: error.detail,
    traceId: error.traceId,
  });
}

export const apiErrorMiddleware: Middleware = (api) => (next) => (action) => {
  if (!isRejectedWithValue(action)) {
    return next(action);
  }

  const error = normalizeApiError(endpointNameOf(action), action.payload);

  // The whitelist is asked before anything is logged or emitted: a whitelisted error is
  // somebody else's job, and this middleware was never here.
  if (findWhitelistEntry(error) !== undefined) {
    return next(action);
  }

  const { outcome, messageKey } = decide(error);

  // The rejection finishes its journey first: what follows reacts to a settled state and
  // never races the cache entry the api reducer is still writing.
  const result = next(action);

  if (outcome === "session-ended") {
    api.dispatch(sessionEnded());
  }

  const event: ApiErrorEvent = { error, outcome, messageKey };
  logApiError(event);
  emitApiError(event);

  return result;
};
