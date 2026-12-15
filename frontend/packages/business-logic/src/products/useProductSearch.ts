/**
 * Searching the catalogue while the user is still typing.
 *
 * Two things keep this from being one request per keystroke: a typing delay, and the
 * rule that a query shorter than the minimum is not a query at all. Below it the hook
 * does not call — it does not call and discard.
 */
import { useEffect, useState } from "react";
import { useListProductsQuery } from "@nutrevo/api-client";
import { MIN_LOOKUP_QUERY_LENGTH } from "@nutrevo/contracts";
import type { PaginationMeta, Product, Species } from "@nutrevo/contracts";
import type { QueryError } from "../queryError.js";
import {
  productFiltersToQuery,
  type ProductFilters,
} from "./productFilters.js";

/** How long the typing has to stop before the catalogue is asked. */
export const DEFAULT_SEARCH_DEBOUNCE_MS = 300;

export interface ProductSearchOptions {
  debounceMs?: number;
  /** Shorter than this and no request is made. Defaults to the contract's minimum. */
  minLength?: number;
  /**
   * The animal alone, for a screen that filters on nothing else. When `filters` names
   * a species too, that one wins: there is one selection, not two.
   */
  species?: Species;
  /** What the filter sheet holds, from `useProductFilters`. */
  filters?: ProductFilters;
  page?: number;
  pageSize?: number;
}

export interface ProductSearch {
  results: Product[];
  meta: PaginationMeta | undefined;
  isLoading: boolean;
  isFetching: boolean;
  /** The search ran and the catalogue holds nothing for it. */
  isEmpty: boolean;
  error: QueryError | undefined;
}

export function useProductSearch(
  query: string,
  options: ProductSearchOptions = {},
): ProductSearch {
  const {
    debounceMs = DEFAULT_SEARCH_DEBOUNCE_MS,
    minLength = MIN_LOOKUP_QUERY_LENGTH,
    species,
    filters,
    page,
    pageSize,
  } = options;

  // The filters are written in the terms of `listProducts`, `targets` already joined:
  // the CSV is spelled in one place, `productFilters.ts`, and never here.
  const filterQuery =
    filters === undefined ? undefined : productFiltersToQuery(filters);

  const trimmed = query.trim();
  // Empty to begin with, even when the screen mounts with a query already in hand:
  // the first request waits the same pause as every other one, so a query that is
  // still being assembled does not fire one request on mount and one more after it.
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(trimmed);
    }, debounceMs);
    return () => {
      clearTimeout(timer);
    };
  }, [trimmed, debounceMs]);

  const skip = debounced.length < minLength;

  const { data, isLoading, isFetching, error } = useListProductsQuery(
    {
      search: debounced,
      ...(species !== undefined && { species }),
      ...filterQuery,
      ...(page !== undefined && { page }),
      ...(pageSize !== undefined && { pageSize }),
    },
    { skip },
  );

  const results = data?.items ?? [];

  return {
    results,
    meta: data?.meta,
    isLoading,
    isFetching,
    isEmpty: !skip && !isFetching && data !== undefined && results.length === 0,
    error,
  };
}
