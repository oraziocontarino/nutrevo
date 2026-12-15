/**
 * Opening a product sheet writes a line of history — **once** per product looked at.
 *
 * The naive version is a `useEffect` with `record` in the dependencies, and it writes a
 * duplicate on every render that hands back a new `record`, and another one every time
 * the screen is mounted again. Mounting again is not rare: a theme switch, a route that
 * remounts its element, a layout that moves the sheet into another slot. The history
 * then fills with the same product three times in a row and stops being a history.
 *
 * So the guard is **outside the component tree**: a module-level slot holding the last
 * product that was written. A remount finds the slot still full and keeps quiet; a
 * genuine move to another product writes, and moving back later writes again, because
 * by then the slot holds the other product. One slot, not a set: the user who comes
 * back to a product after a detour did look at it again, and the history should say so.
 *
 * The call is fire-and-forget: a refused write is the middleware's business, and a
 * history line nobody can write is not something to stop a screen for.
 */
import { useEffect, useRef } from "react";
import { useRecordHistoryEntryMutation } from "@nutrevo/api-client";
import type { HistorySource } from "@nutrevo/contracts";

/** The last product written, shared by every mount of every screen. */
let lastRecordedProductId: string | undefined;

/**
 * Empties the slot. For tests only: without it one test leaks its product into the
 * next, which would then record nothing and fail for the wrong reason.
 */
export function resetRecordedProductViews(): void {
  lastRecordedProductId = undefined;
}

export function useRecordProductView(
  productId: string | undefined,
  source: HistorySource = "search",
): void {
  const [recordEntry] = useRecordHistoryEntryMutation();

  // `source` says how the user got here; it is not what decides whether this is a new
  // visit. Keeping it in a ref keeps a screen that recomputes it from re-triggering
  // the effect.
  const sourceRef = useRef(source);
  sourceRef.current = source;

  useEffect(() => {
    if (productId === undefined || productId === "") {
      return;
    }
    if (lastRecordedProductId === productId) {
      return;
    }
    lastRecordedProductId = productId;
    void recordEntry({
      recordHistoryEntryRequest: { productId, source: sourceRef.current },
    });
  }, [productId, recordEntry]);
}
