/**
 * The one place in Nutrevo where the server is asked the same question again.
 *
 * While the state is `pending` it reads the lookup once more after a growing wait, and
 * **stops by itself**: on a settled answer, on the last attempt, and on unmount. It
 * never starts again on its own — only `submit()` or an action of the caller puts a
 * `pending` state back, and the effect follows the state rather than owning a loop.
 *
 * Internal to `lookup/`: it is exported to `useProductLookup` and
 * `useLookupCandidateSelection`, never from `src/index.ts`.
 */
import { useEffect, type Dispatch, type SetStateAction } from "react";
import { useLazyGetLookupQuery } from "@nutrevo/api-client";
import {
  failedLookupState,
  lookupPollDelayMs,
  lookupStateOf,
  MAX_LOOKUP_POLL_ATTEMPTS,
  timedOutLookupState,
  type LookupState,
} from "./lookupState.js";

export function useLookupPolling(
  state: LookupState,
  setState: Dispatch<SetStateAction<LookupState>>,
): void {
  const [getLookup] = useLazyGetLookupQuery();

  useEffect(() => {
    if (state.status !== "pending") {
      return;
    }

    const { lookupId, attempt } = state;

    if (attempt >= MAX_LOOKUP_POLL_ATTEMPTS) {
      setState(timedOutLookupState(lookupId));
      return;
    }

    let cancelled = false;

    const timer = setTimeout(() => {
      void (async () => {
        // The result object is read instead of `unwrap()`: there is nothing to throw
        // for, and the middleware has already decided what the user is told.
        const result = await getLookup({ lookupId });
        if (cancelled) {
          return;
        }
        if (result.error !== undefined) {
          setState(failedLookupState("getLookup", result.error, lookupId));
          return;
        }
        if (result.data === undefined) {
          setState(timedOutLookupState(lookupId));
          return;
        }
        setState(lookupStateOf(result.data, attempt + 1));
      })();
    }, lookupPollDelayMs(attempt));

    // Unmounting stops the readings, and nothing restarts them.
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [state, setState, getLookup]);
}
