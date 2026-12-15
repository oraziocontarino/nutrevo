/**
 * One ranking, a page at a time. Ordered by the server, which is the only place that
 * knows the whole catalogue.
 */
import { useGetRankingQuery } from "@nutrevo/api-client";
import type {
  PaginationMeta,
  ProductCategory,
  RankingCategory,
  RankingEntry,
  Species,
} from "@nutrevo/contracts";
import type { QueryError } from "../queryError.js";

export interface RankingOptions {
  page?: number;
  pageSize?: number;
  species?: Species;
}

export interface RankingView {
  entries: RankingEntry[];
  category: RankingCategory | undefined;
  meta: PaginationMeta | undefined;
  isLoading: boolean;
  isFetching: boolean;
  error: QueryError | undefined;
}

export function useRanking(
  categoryKey: ProductCategory | undefined,
  options: RankingOptions = {},
): RankingView {
  const { page, pageSize, species } = options;

  const { data, isLoading, isFetching, error } = useGetRankingQuery(
    {
      // Never sent while `skip` is on; the argument has to be typed all the same.
      categoryKey: categoryKey ?? "dry_complete",
      ...(page !== undefined && { page }),
      ...(pageSize !== undefined && { pageSize }),
      ...(species !== undefined && { species }),
    },
    { skip: categoryKey === undefined },
  );

  return {
    entries: data?.items ?? [],
    category: data?.category,
    meta: data?.meta,
    isLoading,
    isFetching,
    error,
  };
}
