/**
 * One ranking, a page at a time. Ordered by the server, which is the only place that
 * knows the whole catalogue.
 *
 * A ranking is the pair (`categoryKey`, `species`), so both are arguments and
 * neither has a fallback: the two are kept as separate parameters rather than
 * folded into `options` because they are the identity of what is read, while
 * `page` and `pageSize` only say how much of it to read. Until both are known the
 * query is skipped — there is no "the dry food ranking" to ask for while the
 * animal is still missing.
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
  species: Species | undefined,
  options: RankingOptions = {},
): RankingView {
  const { page, pageSize } = options;
  const skip = categoryKey === undefined || species === undefined;

  const { data, isLoading, isFetching, error } = useGetRankingQuery(
    {
      // Never sent while `skip` is on; the argument has to be typed all the same.
      categoryKey: categoryKey ?? "dry_complete",
      species: species ?? "dog",
      ...(page !== undefined && { page }),
      ...(pageSize !== undefined && { pageSize }),
    },
    { skip },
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
