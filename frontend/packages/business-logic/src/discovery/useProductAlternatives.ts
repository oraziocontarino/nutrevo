/**
 * What else there is, instead of this product.
 *
 * The list arrives already ordered by the server, with a `reasonKey` on each line: no
 * reordering happens here, or the list the user sees and the one the server built
 * would be two different lists.
 */
import { useListProductAlternativesQuery } from "@nutrevo/api-client";
import type { Alternative, PaginationMeta } from "@nutrevo/contracts";
import type { QueryError } from "../queryError.js";

export interface ProductAlternativesOptions {
  page?: number;
  pageSize?: number;
}

export interface ProductAlternatives {
  alternatives: Alternative[];
  meta: PaginationMeta | undefined;
  isLoading: boolean;
  isFetching: boolean;
  error: QueryError | undefined;
}

export function useProductAlternatives(
  productId: string | undefined,
  options: ProductAlternativesOptions = {},
): ProductAlternatives {
  const { page, pageSize } = options;

  const { data, isLoading, isFetching, error } =
    useListProductAlternativesQuery(
      {
        productId: productId ?? "",
        ...(page !== undefined && { page }),
        ...(pageSize !== undefined && { pageSize }),
      },
      { skip: productId === undefined || productId === "" },
    );

  return {
    alternatives: data?.items ?? [],
    meta: data?.meta,
    isLoading,
    isFetching,
    error,
  };
}
