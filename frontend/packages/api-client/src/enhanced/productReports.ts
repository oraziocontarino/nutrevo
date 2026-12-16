/**
 * «Questo prodotto è sbagliato», as the reader of a sheet sends it.
 *
 * One operation, and the thing OpenAPI cannot say about it: a report **changes
 * nothing about the product**. The sheet, the catalogue, the rankings and the
 * alternatives answer exactly what they answered before, so none of their tags is
 * touched here. What does go stale is the administrator's queue, which is the only
 * place a report is ever read — including `openReportCount`, the number that exists
 * nowhere else.
 */
import { generatedProductReportsApi } from "../generated/productReports";
import { LIST_ID, reportsOfProduct } from "./tags";

export const productReportsApi = generatedProductReportsApi.enhanceEndpoints({
  endpoints: {
    reportProduct: {
      invalidatesTags: (_result, _error, arg) => [
        { type: "ProductReport" as const, id: LIST_ID },
        {
          type: "ProductReport" as const,
          id: reportsOfProduct(arg.productId),
        },
      ],
    },
  },
});

export const { useReportProductMutation } = productReportsApi;
