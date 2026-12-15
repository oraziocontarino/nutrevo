/**
 * Asking for a product that may not be in the catalogue yet.
 *
 * `submit` sends the search; if the answer is `pending` the hook reads the lookup again
 * with a growing wait until it settles, and gives up with `timeout` once the attempts
 * are spent. The whole journey is one discriminated union, so a screen narrows it with
 * a single `switch` and never has to know that a reading happened at all.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useCreateLookupMutation } from "@nutrevo/api-client";
import type { CreateLookupRequest } from "@nutrevo/contracts";
import {
  failedLookupState,
  lookupStateOf,
  type LookupState,
} from "./lookupState.js";
import { useLookupPolling } from "./useLookupPolling.js";

export interface ProductLookup {
  state: LookupState;
  /** Sends a new search. Replaces whatever the previous one had reached. */
  submit: (request: CreateLookupRequest) => void;
  /** Back to `idle`, and the readings stop. */
  reset: () => void;
}

export function useProductLookup(): ProductLookup {
  const [createLookup] = useCreateLookupMutation();
  const [state, setState] = useState<LookupState>({ status: "idle" });

  useLookupPolling(state, setState);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const submit = useCallback(
    (request: CreateLookupRequest) => {
      setState({ status: "submitting" });
      void (async () => {
        // Field by field: `exactOptionalPropertyTypes` keeps a key the caller left
        // unsaid out of the body, instead of sending it as `undefined`.
        const result = await createLookup({
          createLookupRequest: {
            ...(request.query !== undefined && { query: request.query }),
            ...(request.barcode !== undefined && { barcode: request.barcode }),
            ...(request.species !== undefined && { species: request.species }),
          },
        });
        if (!mounted.current) {
          return;
        }
        if ("error" in result) {
          setState(failedLookupState("createLookup", result.error));
          return;
        }
        setState(lookupStateOf(result.data, 0));
      })();
    },
    [createLookup],
  );

  const reset = useCallback(() => {
    setState({ status: "idle" });
  }, []);

  return { state, submit, reset };
}
