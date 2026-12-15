/**
 * The catalogue: what OpenAPI cannot say about which answers feed the cache.
 *
 * The endpoints themselves are never written here — they come from `../generated/` and
 * are only enriched (CLAUDE.md, «Regole che non si discutono»).
 */
import { generatedProductsApi } from "../generated/products";
import { alternativesOfProduct, evaluationOfProduct, LIST_ID } from "./tags";

export const productsApi = generatedProductsApi.enhanceEndpoints({
  endpoints: {
    listProducts: {
      providesTags: (result) => [
        { type: "Product" as const, id: LIST_ID },
        ...(result?.items ?? []).map((product) => ({
          type: "Product" as const,
          id: product.id,
        })),
      ],
    },
    getProduct: {
      providesTags: (_result, _error, arg) => [
        { type: "Product" as const, id: arg.productId },
      ],
    },
    getProductEvaluation: {
      providesTags: (_result, _error, arg) => [
        { type: "Evaluation" as const, id: evaluationOfProduct(arg.productId) },
      ],
    },
    listProductAlternatives: {
      providesTags: (_result, _error, arg) => [
        {
          type: "Product" as const,
          id: alternativesOfProduct(arg.productId),
        },
      ],
    },
  },
});

export const {
  useListProductsQuery,
  useLazyListProductsQuery,
  useGetProductQuery,
  useLazyGetProductQuery,
  useGetProductEvaluationQuery,
  useLazyGetProductEvaluationQuery,
  useListProductAlternativesQuery,
  useLazyListProductAlternativesQuery,
} = productsApi;
