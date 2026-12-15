/**
 * «The search landed on a product» — announced once, to whoever is listening.
 *
 * What is shared is the *when* and the *once*, not the jump: the jump is platform
 * (the router on web, Expo's navigation on mobile) and stays in the app. Mount this
 * with a callback and it fires on the edge into `resolved`, not on every render that
 * happens to find the state still `resolved`.
 *
 * The guard is the `lookupId` already announced: a new search gets a new identifier,
 * so it rearms by itself, and a state that leaves `resolved` empties the slot — the
 * same search, searched again, is a visit of its own.
 *
 * The callback lives in a ref so that an inline arrow function — which every screen
 * writes — does not count as a new reason to announce.
 */
import { useEffect, useRef } from "react";
import type { LookupState } from "./lookupState.js";

/** What a screen does with a resolved search. */
export type OnLookupResolved = (productId: string, lookupId: string) => void;

export function useOnLookupResolved(
  state: LookupState,
  onResolved: OnLookupResolved,
): void {
  const handlerRef = useRef(onResolved);
  handlerRef.current = onResolved;

  const announcedRef = useRef<string | undefined>(undefined);

  const status = state.status;
  const lookupId = state.status === "resolved" ? state.lookupId : undefined;
  const productId = state.status === "resolved" ? state.productId : undefined;

  useEffect(() => {
    if (status !== "resolved" || lookupId === undefined) {
      announcedRef.current = undefined;
      return;
    }
    if (announcedRef.current === lookupId) {
      return;
    }
    announcedRef.current = lookupId;
    if (productId !== undefined) {
      handlerRef.current(productId, lookupId);
    }
  }, [status, lookupId, productId]);
}
