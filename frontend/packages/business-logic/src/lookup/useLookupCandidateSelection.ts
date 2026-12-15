/**
 * Answering the three candidates a search proposed.
 *
 * «It is none of these» is **not** a fourth candidate: it is the `kind: "none"` variant
 * of the choice, which is why `chooseNone()` takes no identifier and none has to be
 * invented for it.
 *
 * Both answers come back as the very same `LookupState` the search already speaks, and
 * a choice that lands on `pending` keeps being read: picking a candidate can reopen the
 * search, and the interface needs no second vocabulary for that.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useSelectLookupCandidateMutation } from "@nutrevo/api-client";
import type { CandidateChoice } from "@nutrevo/contracts";
import {
  failedLookupState,
  lookupStateOf,
  type LookupState,
} from "./lookupState.js";
import { useLookupPolling } from "./useLookupPolling.js";

export interface LookupCandidateSelection {
  state: LookupState;
  chooseCandidate: (candidateId: string) => void;
  /** «It is none of these». */
  chooseNone: () => void;
  isChoosing: boolean;
}

export function useLookupCandidateSelection(
  lookupId: string,
): LookupCandidateSelection {
  const [selectCandidate, { isLoading }] = useSelectLookupCandidateMutation();
  const [state, setState] = useState<LookupState>({ status: "idle" });

  useLookupPolling(state, setState);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const choose = useCallback(
    (choice: CandidateChoice) => {
      setState({ status: "submitting" });
      void (async () => {
        const result = await selectCandidate({
          lookupId,
          selectCandidateRequest: { choice },
        });
        if (!mounted.current) {
          return;
        }
        if ("error" in result) {
          setState(
            failedLookupState("selectLookupCandidate", result.error, lookupId),
          );
          return;
        }
        setState(lookupStateOf(result.data, 0));
      })();
    },
    [lookupId, selectCandidate],
  );

  const chooseCandidate = useCallback(
    (candidateId: string) => {
      choose({ kind: "candidate", candidateId });
    },
    [choose],
  );

  const chooseNone = useCallback(() => {
    choose({ kind: "none" });
  }, [choose]);

  return { state, chooseCandidate, chooseNone, isChoosing: isLoading };
}
