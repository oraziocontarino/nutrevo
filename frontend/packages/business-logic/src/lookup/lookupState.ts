/**
 * Where a product search is, as the interface sees it.
 *
 * The outcomes are the ones of the domain, not invented here: they come from the
 * `status` of the `LookupResult` of the contracts, `failed` included. What this module
 * adds is only what the contract cannot know — that the client is still sending the
 * request (`submitting`), how many readings it has already made (`pending.attempt`),
 * and that the client itself gave up (`failed` with `timeout` or `api`).
 *
 * Pure: no React, no network. The hook that paces the readings is `useProductLookup`.
 */
import { normalizeApiError, type AppApiError } from "@nutrevo/api-client";
import type {
  LookupFailureReason as ServerLookupFailureReason,
  LookupNotFoundReason,
  LookupResult,
  ProductCandidate,
} from "@nutrevo/contracts";

/**
 * How long to wait before each reading: 1s, 2s, 4s, then 8s until the attempts run
 * out. The last value is reused for every further attempt.
 */
export const LOOKUP_POLL_DELAYS_MS: readonly number[] = [
  1_000, 2_000, 4_000, 8_000,
];

/** How many readings a `pending` search gets before it is called a timeout. */
export const MAX_LOOKUP_POLL_ATTEMPTS = 7;

/** The wait before the reading numbered `attempt`, counting from zero. */
export function lookupPollDelayMs(attempt: number): number {
  const index = Math.min(
    Math.max(attempt, 0),
    LOOKUP_POLL_DELAYS_MS.length - 1,
  );
  return LOOKUP_POLL_DELAYS_MS[index] ?? 8_000;
}

/**
 * Why a search ended without an answer: the readings ran out, the request itself was
 * rejected, or the server said the search broke (`failed`, with its own reason).
 */
export type LookupFailureReason = "timeout" | "api" | "server";

/** Where a search came from: the same empty result is told differently to who typed a description and who framed a box. */
export type LookupOrigin = "query" | "scan";

export type LookupState =
  /** Nothing asked yet, or `reset()` was called. */
  | { status: "idle" }
  /** The request is on its way and has not answered yet. */
  | { status: "submitting" }
  /** The AI is still searching: `attempt` readings have already been made. */
  | { status: "pending"; lookupId: string; attempt: number }
  | { status: "resolved"; lookupId: string; productId: string }
  | { status: "candidates"; lookupId: string; candidates: ProductCandidate[] }
  /**
   * Niente da mostrare. Il motivo arriva dal contratto e non si perde per strada:
   * «non l'abbiamo trovato» e «non ci sembra un alimento per cani o gatti» sono
   * due frasi diverse, e l'hook non è il posto dove si scelgono le frasi.
   */
  | { status: "notFound"; lookupId: string; reason: LookupNotFoundReason }
  | {
      status: "failed";
      lookupId?: string;
      reason: LookupFailureReason;
      /** Set when `reason` is `server`: the stable key of the contract, to translate. */
      serverReason?: ServerLookupFailureReason;
      error?: AppApiError;
    };

/**
 * The state a `LookupResult` becomes. `attempt` is how many readings have been made by
 * the time this answer arrived, and only matters while the answer is `pending`.
 */
export function lookupStateOf(
  result: LookupResult,
  attempt: number,
): LookupState {
  switch (result.status) {
    case "pending":
      return { status: "pending", lookupId: result.lookupId, attempt };
    case "resolved":
      return {
        status: "resolved",
        lookupId: result.lookupId,
        productId: result.product.id,
      };
    case "candidates":
      return {
        status: "candidates",
        lookupId: result.lookupId,
        candidates: result.candidates,
      };
    case "not_found":
      return {
        status: "notFound",
        lookupId: result.lookupId,
        reason: result.reason,
      };
    // The server says the search broke. It is not «this product does not exist»:
    // the reason travels so the screen can say what happened and offer a retry.
    case "failed":
      return {
        status: "failed",
        lookupId: result.lookupId,
        reason: "server",
        serverReason: result.failureReason,
      };
  }
}

/**
 * The state a rejected request becomes.
 *
 * The error is normalized with the very same function the middleware uses, so that the
 * `code` a screen branches on is the one the whitelist matched on.
 */
export function failedLookupState(
  endpoint: string,
  error: unknown,
  lookupId?: string,
): LookupState {
  return {
    status: "failed",
    reason: "api",
    error: normalizeApiError(endpoint, error),
    ...(lookupId !== undefined && { lookupId }),
  };
}

/** The state of a search that was read to the last attempt and never settled. */
export function timedOutLookupState(lookupId: string): LookupState {
  return { status: "failed", reason: "timeout", lookupId };
}
