/**
 * One product, by its identifier.
 *
 * It is a thin wrapper and that is the point: without it every screen reaches for
 * `useGetProductQuery` of `api-client` on its own, and the mobile twin writes the same
 * three lines again — the skip on an empty identifier included, until the day one of
 * the two forgets it and asks the server for `/api/products/`.
 *
 * The answer stays in the RTK Query cache; nothing is copied here.
 */
import { useGetProductQuery } from "@nutrevo/api-client";
import type { Product } from "@nutrevo/contracts";
import type { QueryError } from "../queryError.js";

export interface ProductView {
  data: Product | undefined;
  isLoading: boolean;
  isFetching: boolean;
  error: QueryError | undefined;
}

export function useProduct(productId: string | undefined): ProductView {
  const { data, isLoading, isFetching, error } = useGetProductQuery(
    { productId: productId ?? "" },
    { skip: productId === undefined || productId === "" },
  );

  return { data, isLoading, isFetching, error };
}
