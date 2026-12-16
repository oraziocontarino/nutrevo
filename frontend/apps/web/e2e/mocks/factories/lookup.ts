/**
 * The answer of a search for a product that is not in the catalogue yet.
 *
 * `LookupResult` is a union discriminated on `status`, and this factory respects it:
 * one function per variant, so a body that mixes two of them cannot be written. At
 * most three candidates, which is what the contract allows.
 *
 * «Non è tra questi» is **not** a fourth candidate: it is a variant of the body of
 * `POST /api/lookups/{lookupId}/select`, so it is a mock on that route, never an
 * entry of this list.
 */
import {
  MAX_LOOKUP_CANDIDATES,
  type Evaluation,
  type LookupFailureReason,
  type LookupNotFoundReason,
  type LookupResult,
  type Product,
  type ProductCandidate,
} from "@nutrevo/contracts";
import { anEvaluation } from "./evaluation";
import { aProduct, threeProductCandidates } from "./product";

/** The lookup every test starts from, by identifier. */
export const A_LOOKUP_ID = "lkp-1";

export function aPendingLookup(lookupId = A_LOOKUP_ID): LookupResult {
  return { status: "pending", lookupId };
}

export function aResolvedLookup(
  options: {
    lookupId?: string;
    product?: Product;
    evaluation?: Evaluation;
  } = {},
): LookupResult {
  const product = options.product ?? aProduct();
  return {
    status: "resolved",
    lookupId: options.lookupId ?? A_LOOKUP_ID,
    product,
    evaluation: options.evaluation ?? anEvaluation({ productId: product.id }),
  };
}

export function aCandidatesLookup(
  candidates: readonly ProductCandidate[] = threeProductCandidates(),
  lookupId = A_LOOKUP_ID,
): LookupResult {
  if (candidates.length === 0 || candidates.length > MAX_LOOKUP_CANDIDATES) {
    throw new Error(
      `A lookup proposes between 1 and ${String(MAX_LOOKUP_CANDIDATES)} candidates, not ${String(candidates.length)}.`,
    );
  }
  return { status: "candidates", lookupId, candidates: [...candidates] };
}

/**
 * Niente da mostrare, e il perché. Il motivo è obbligatorio nel contratto perché le
 * due frasi che l'interfaccia dice sono diverse: «non l'abbiamo trovato» e «non ci
 * sembra un alimento per cani o gatti» non sono la stessa cosa per chi legge.
 */
export function aNotFoundLookup(
  reason: LookupNotFoundReason = "no_match",
  lookupId = A_LOOKUP_ID,
): LookupResult {
  return { status: "not_found", lookupId, reason };
}

/**
 * The search broke. Not «this product does not exist»: the interface has to say
 * something else, and that difference is what the test of `lookupFailed` proves.
 */
export function aFailedLookup(
  failureReason: LookupFailureReason = "ai_unavailable",
  lookupId = A_LOOKUP_ID,
): LookupResult {
  return { status: "failed", lookupId, failureReason };
}

/** Whatever variant a test asks for, by its `status`. */
export function aLookupResult(
  status: LookupResult["status"] = "pending",
): LookupResult {
  switch (status) {
    case "pending":
      return aPendingLookup();
    case "resolved":
      return aResolvedLookup();
    case "candidates":
      return aCandidatesLookup();
    case "not_found":
      return aNotFoundLookup();
    case "failed":
      return aFailedLookup();
  }
}
