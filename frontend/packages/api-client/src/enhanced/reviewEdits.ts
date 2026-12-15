/**
 * The proposals to change an evaluation, as the reader of a product sees them.
 *
 * `listEvaluationReviewEdits` serves only the decided ones — a `pending` proposal
 * belongs to whoever wrote it until an admin decides, and the schema says so. A new
 * proposal therefore changes nothing here, but it does land in the admin queue.
 */
import { generatedReviewEditsApi } from "../generated/reviewEdits";
import { LIST_ID, reviewEditsOfEvaluation } from "./tags";

export const reviewEditsApi = generatedReviewEditsApi.enhanceEndpoints({
  endpoints: {
    listEvaluationReviewEdits: {
      providesTags: (_result, _error, arg) => [
        {
          type: "ReviewEdit" as const,
          id: reviewEditsOfEvaluation(arg.evaluationId),
        },
      ],
    },
    submitReviewEdit: {
      invalidatesTags: (_result, _error, arg) => [
        {
          type: "ReviewEdit" as const,
          id: reviewEditsOfEvaluation(arg.evaluationId),
        },
        { type: "ReviewEdit" as const, id: LIST_ID },
      ],
    },
  },
});

export const {
  useListEvaluationReviewEditsQuery,
  useLazyListEvaluationReviewEditsQuery,
  useSubmitReviewEditMutation,
} = reviewEditsApi;
