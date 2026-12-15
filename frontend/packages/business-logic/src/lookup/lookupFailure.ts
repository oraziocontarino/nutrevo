/**
 * Which broken searches invite a retry — a decision of the domain, not of wording.
 *
 * A search can break in four ways, and they are not one way: the provider could not
 * be reached or the whole thing ran out of time, and asking again can perfectly well
 * change the answer; the provider answered something the schema refuses, or the
 * extraction produced no recipe, and asking again would get the same nothing. That
 * difference is the same on web and on mobile, so it lives here, once.
 *
 * Keys and a boolean only. `key` is what the app looks up in its own dictionary —
 * no sentence ever leaves this module.
 */
import type { LookupFailureReason as ServerLookupFailureReason } from "@nutrevo/contracts";
import type { LookupState } from "./lookupState.js";

/**
 * The key of what to say about a broken search: one of the contract's reasons, or the
 * fallback for when the client gave up on its own and the server never said why.
 */
export type LookupFailureKey = ServerLookupFailureReason | "unknown";

/**
 * The two reasons where trying again can change the answer.
 *
 * The other two cannot: `ai_invalid_response` and `extraction_failed` would break the
 * same way on the next attempt, and offering a retry would only waste the reader's
 * time. The test of this module enumerates the contract's own enum, so a fifth reason
 * cannot slip in and quietly land in the fallback.
 */
export const RETRYABLE_LOOKUP_FAILURE_REASONS: readonly ServerLookupFailureReason[] =
  ["timeout", "ai_unavailable"];

/** Whether the server's reason is one worth asking again about. */
export function isRetryableLookupFailureReason(
  reason: ServerLookupFailureReason | undefined,
): boolean {
  return (
    reason !== undefined && RETRYABLE_LOOKUP_FAILURE_REASONS.includes(reason)
  );
}

/** What a screen needs to draw a broken search: a key to translate, and a way out. */
export interface LookupFailureView {
  readonly key: LookupFailureKey;
  readonly canRetry: boolean;
}

/**
 * The failed state as a key and a boolean.
 *
 * `reason` says **who** gave up (the client after its readings, the refused request,
 * the server), `serverReason` **why**: it is the contract's own key, and it is the one
 * the reader has to be told about. Keeping them apart is why the `failed` variant
 * carries both.
 */
export function lookupFailureView(
  state: Extract<LookupState, { status: "failed" }>,
): LookupFailureView {
  if (state.reason === "server") {
    return {
      key: state.serverReason ?? "unknown",
      canRetry: isRetryableLookupFailureReason(state.serverReason),
    };
  }
  // The client gave up on its own, or the request was refused: in both cases
  // asking again is the sensible way out.
  return {
    key: state.reason === "timeout" ? "timeout" : "unknown",
    canRetry: true,
  };
}
