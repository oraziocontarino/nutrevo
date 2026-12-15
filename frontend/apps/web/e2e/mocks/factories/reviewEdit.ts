/**
 * A proposal to change an evaluation, as the admin queue reads it.
 *
 * Born `pending`; an approval carries the evaluation it created, a rejection the
 * reason shown to whoever proposed it. Both reasons are at least
 * `MIN_REVIEW_EDIT_REASON_LENGTH` characters, which is the contract's rule and the
 * one the rejection form enforces.
 */
import {
  MIN_REVIEW_EDIT_REASON_LENGTH,
  type ReviewEdit,
} from "@nutrevo/contracts";
import { A_PRODUCT_ID } from "./product";

export const A_REVIEW_EDIT_ID = "rve-1";
export const AN_EVALUATION_ID = "evl-buona-crocchetta-1";

/** A rejection reason that passes the contract's floor, for a test to type. */
export const A_REJECTION_REASON =
  "L'etichetta del formato da 12 kg dice un'altra cosa";

/** A proposal rationale that passes the same floor. */
export const A_REVIEW_EDIT_RATIONALE =
  "L'etichetta dichiara farina di pollo, non pollo fresco";

function assertLongEnough(label: string, value: string): void {
  if (value.length < MIN_REVIEW_EDIT_REASON_LENGTH) {
    throw new Error(
      `${label} is ${String(value.length)} characters: the contract asks for at least ${String(MIN_REVIEW_EDIT_REASON_LENGTH)}.`,
    );
  }
}

export function aReviewEdit(overrides: Partial<ReviewEdit> = {}): ReviewEdit {
  const rationale = overrides.rationale ?? A_REVIEW_EDIT_RATIONALE;
  assertLongEnough("The rationale of a review edit", rationale);
  if (overrides.rejectionReason !== undefined) {
    assertLongEnough("The rejection reason", overrides.rejectionReason);
  }

  return {
    id: A_REVIEW_EDIT_ID,
    evaluationId: AN_EVALUATION_ID,
    productId: A_PRODUCT_ID,
    status: "pending",
    proposedBy: "usr-sara",
    rationale,
    changes: [
      {
        field: "criterionScore",
        criterion: "ingredientQuality",
        score: 64,
      },
    ],
    createdAt: "2026-03-15T09:00:00.000Z",
    ...overrides,
  };
}

/** The proposal as it comes back from an approval: decided, with its new version. */
export function anApprovedReviewEdit(
  overrides: Partial<ReviewEdit> = {},
): ReviewEdit {
  return aReviewEdit({
    status: "approved",
    decidedAt: "2026-03-15T10:00:00.000Z",
    decidedBy: "usr-admin",
    resultingEvaluationId: "evl-buona-crocchetta-2",
    ...overrides,
  });
}

/** The proposal as it comes back from a rejection: decided, with the reason. */
export function aRejectedReviewEdit(
  overrides: Partial<ReviewEdit> = {},
): ReviewEdit {
  return aReviewEdit({
    status: "rejected",
    decidedAt: "2026-03-15T10:00:00.000Z",
    decidedBy: "usr-admin",
    rejectionReason: A_REJECTION_REASON,
    ...overrides,
  });
}
