/**
 * The rankings by category. They order by `overallScore` and recompute nothing: a
 * reading, cached by the category it is a reading of.
 */
import { generatedRankingsApi } from "../generated/rankings";
import { LIST_ID } from "./tags";

export const rankingsApi = generatedRankingsApi.enhanceEndpoints({
  endpoints: {
    listRankingCategories: {
      providesTags: [{ type: "Ranking", id: LIST_ID }],
    },
    getRanking: {
      providesTags: (_result, _error, arg) => [
        { type: "Ranking" as const, id: arg.categoryKey },
      ],
    },
  },
});

export const {
  useListRankingCategoriesQuery,
  useLazyListRankingCategoriesQuery,
  useGetRankingQuery,
  useLazyGetRankingQuery,
} = rankingsApi;
