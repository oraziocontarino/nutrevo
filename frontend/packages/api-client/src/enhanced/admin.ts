/**
 * The admin queue: the proposals waiting for a decision, and the decision itself.
 *
 * Deciding touches two things at once, which is the part OpenAPI cannot say: the queue
 * loses a line, and the evaluation the proposal was about changes — an approval creates
 * a **new version** of it, so the product page and its list of decided proposals are
 * both stale.
 */
import { generatedAdminApi } from "../generated/admin";
import {
  evaluationOfProduct,
  LIST_ID,
  reportsOfProduct,
  reviewEditsOfEvaluation,
  tagsAfterProductChanged,
} from "./tags";
import type { ProductReport, ReviewEdit } from "../generated/admin";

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

/**
 * What moving a report makes stale.
 *
 * Only the queue: a report is not a fact about the product, and nothing public
 * reads one. The product's own entry goes in all the same, because the queue is
 * read by product too and `openReportCount` drops when one of them closes.
 */
function tagsAfterReportMoved(
  result: ProductReport | undefined,
  reportId: string,
) {
  const tags = [
    { type: "ProductReport" as const, id: LIST_ID },
    { type: "ProductReport" as const, id: reportId },
  ];
  if (result === undefined) {
    return tags;
  }
  return [
    ...tags,
    {
      type: "ProductReport" as const,
      id: reportsOfProduct(result.productId),
    },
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

    listProductReports: {
      providesTags: (result) => [
        { type: "ProductReport" as const, id: LIST_ID },
        ...(result?.items ?? []).flatMap((line) => [
          { type: "ProductReport" as const, id: line.report.id },
          {
            type: "ProductReport" as const,
            id: reportsOfProduct(line.report.productId),
          },
        ]),
      ],
    },

    setProductReportStatus: {
      invalidatesTags: (result, _error, arg) =>
        tagsAfterReportMoved(result, arg.reportId),
    },

    /*
     * The two writes with the widest reach in the application.
     *
     * A withdrawal takes the product out of the catalogue, the search, the
     * rankings and the alternatives; an edit produces a **new version of the
     * evaluation**, so the sheet is wrong too. Invalidating only the panel's own
     * queue is the classic defect here: the administrator sees the queue move and
     * the sheet in the next tab keeps yesterday's grade. `tagsAfterProductChanged`
     * is the whole list, written once for both.
     *
     * The reports of that product go with them: a product that has just been
     * corrected or taken down is the answer to the reports about it, and the queue
     * has to be read again whatever the administrator does with them next.
     */
    // A new product changes every list it may now be part of — the catalogue, the
    // rankings, the alternatives of everything in its category — and any lookup that
    // was answering «not found» for its barcode. Read off the answer, because the id
    // does not exist until the server gives it.
    createProduct: {
      invalidatesTags: (result) =>
        // A refused creation changed nothing: there is nothing to read again.
        result === undefined ? [] : tagsAfterProductChanged(result.product.id),
    },

    retireProduct: {
      invalidatesTags: (_result, _error, arg) => [
        ...tagsAfterProductChanged(arg.productId),
        { type: "ProductReport" as const, id: LIST_ID },
        {
          type: "ProductReport" as const,
          id: reportsOfProduct(arg.productId),
        },
      ],
    },

    updateProduct: {
      invalidatesTags: (_result, _error, arg) => [
        ...tagsAfterProductChanged(arg.productId),
        { type: "ProductReport" as const, id: LIST_ID },
        {
          type: "ProductReport" as const,
          id: reportsOfProduct(arg.productId),
        },
      ],
    },
  },
});

export const {
  useListReviewEditsQuery,
  useLazyListReviewEditsQuery,
  useApproveReviewEditMutation,
  useRejectReviewEditMutation,
  useListProductReportsQuery,
  useLazyListProductReportsQuery,
  useSetProductReportStatusMutation,
  useCreateProductMutation,
  useExtractProductMutation,
  useRetireProductMutation,
  useUpdateProductMutation,
  useGetProviderUsageQuery,
} = adminApi;
