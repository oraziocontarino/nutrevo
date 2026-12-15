/**
 * The admin queue: the proposals waiting for a decision, and the decision itself.
 *
 * Deciding touches two things at once, which is the part OpenAPI cannot say: the queue
 * loses a line, and the evaluation the proposal was about changes — an approval creates
 * a **new version** of it, so the product page and its list of decided proposals are
 * both stale.
 */
import { generatedAdminApi } from "../generated/admin";
import { evaluationOfProduct, LIST_ID, reviewEditsOfEvaluation } from "./tags";
import type { ReviewEdit } from "../generated/admin";

/** What a decision makes stale, read off the proposal the server gave back. */
function tagsAfterDecision(
  result: ReviewEdit | undefined,
  reviewEditId: string,
) {
  const tags = [
    { type: "ReviewEdit" as const, id: LIST_ID },
    { type: "ReviewEdit" as const, id: reviewEditId },
  ];
  if (result === undefined) {
    return tags;
  }
  return [
    ...tags,
    {
      type: "ReviewEdit" as const,
      id: reviewEditsOfEvaluation(result.evaluationId),
    },
    {
      type: "Evaluation" as const,
      id: evaluationOfProduct(result.productId),
    },
    { type: "Product" as const, id: result.productId },
  ];
}

export const adminApi = generatedAdminApi.enhanceEndpoints({
  endpoints: {
    listReviewEdits: {
      providesTags: (result) => [
        { type: "ReviewEdit" as const, id: LIST_ID },
        ...(result?.items ?? []).map((reviewEdit) => ({
          type: "ReviewEdit" as const,
          id: reviewEdit.id,
        })),
      ],
    },
    approveReviewEdit: {
      invalidatesTags: (result, _error, arg) =>
        tagsAfterDecision(result, arg.reviewEditId),
    },
    rejectReviewEdit: {
      invalidatesTags: (result, _error, arg) =>
        tagsAfterDecision(result, arg.reviewEditId),
    },
  },
});

export const {
  useListReviewEditsQuery,
  useLazyListReviewEditsQuery,
  useApproveReviewEditMutation,
  useRejectReviewEditMutation,
} = adminApi;
