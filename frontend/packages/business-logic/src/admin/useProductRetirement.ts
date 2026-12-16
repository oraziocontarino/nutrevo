/**
 * Withdrawing a product: the gate before it, and the outcome after.
 *
 * **The confirmation is a decision, so it is here and not in a screen.** It is the
 * one irreversible gesture of the panel — the product leaves the catalogue, the
 * search, the rankings and the alternatives for everybody, and nothing in the
 * contract puts it back — and «when do we ask, and what counts as asking» is
 * exactly the sort of rule that drifts apart when two surfaces each keep their own
 * `useState`. Here the two mount the same gate.
 *
 * What this hook does **not** hold is the sentence shown in the confirmation: that
 * is text, and text lives in `@nutrevo/i18n`. What it holds is that there *is* a
 * gate, that a reason is required to pass it, and that the gate closes by itself
 * once the withdrawal came back.
 *
 * The reason itself is a field, so it belongs to the form next door —
 * `useProductRetireForm`, which calls this hook. Same pair as
 * `useProductLookup` / `useProductLookupForm`.
 */
import { useCallback, useState } from "react";
import { useRetireProductMutation } from "@nutrevo/api-client";
import type { ProductChange } from "@nutrevo/contracts";

export interface ProductRetirementOptions {
  onRetired?: (change: ProductChange) => void;
}

export interface ProductRetirement {
  /** Whether the gate is open: the screen draws the confirmation while it is. */
  isConfirming: boolean;
  /** Opens the gate. It does **not** withdraw anything. */
  ask: () => void;
  /** Closes it, changing nothing. */
  cancel: () => void;
  /** Withdraws, with the reason the form collected. */
  retire: (reason: string) => void;
  isRetiring: boolean;
  /** The trace the server wrote, once it came back. */
  change: ProductChange | undefined;
  isRetired: boolean;
}

export function useProductRetirement(
  productId: string,
  options: ProductRetirementOptions = {},
): ProductRetirement {
  const [retireProduct, { isLoading }] = useRetireProductMutation();
  const [isConfirming, setIsConfirming] = useState(false);
  const [change, setChange] = useState<ProductChange | undefined>(undefined);

  const ask = useCallback(() => {
    setIsConfirming(true);
  }, []);

  const cancel = useCallback(() => {
    setIsConfirming(false);
  }, []);

  const { onRetired } = options;

  const retire = useCallback(
    (reason: string) => {
      void (async () => {
        const result = await retireProduct({
          productId,
          retireProductRequest: { reason },
        });

        // A failure is the middleware's — the gate stays open so the
        // administrator can read what happened and try again, which is the
        // whole reason it is not closed optimistically.
        if ("error" in result) {
          return;
        }

        setChange(result.data);
        setIsConfirming(false);
        onRetired?.(result.data);
      })();
    },
    [productId, retireProduct, onRetired],
  );

  return {
    isConfirming,
    ask,
    cancel,
    retire,
    isRetiring: isLoading,
    change,
    isRetired: change !== undefined,
  };
}
