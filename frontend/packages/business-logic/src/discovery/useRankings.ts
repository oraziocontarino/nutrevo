/**
 * The rankings there are to read. A plain reading: no unlocking, no invitations, no
 * mechanics of any kind on top of it.
 */
import { useListRankingCategoriesQuery } from "@nutrevo/api-client";
import type { RankingCategory } from "@nutrevo/contracts";
import type { QueryError } from "../queryError.js";

export interface Rankings {
  categories: RankingCategory[];
  isLoading: boolean;
  isFetching: boolean;
  error: QueryError | undefined;
}

export function useRankings(): Rankings {
  const { data, isLoading, isFetching, error } =
    useListRankingCategoriesQuery();

  return {
    categories: data?.categories ?? [],
    isLoading,
    isFetching,
    error,
  };
}
