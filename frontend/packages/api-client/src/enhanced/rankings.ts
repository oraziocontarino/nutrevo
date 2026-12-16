/**
 * The rankings by category. They order by `overallScore` and recompute nothing: a
 * reading, cached by the category it is a reading of.
 */
import { generatedRankingsApi } from "../generated/rankings";
import { ALL_RANKINGS_ID, LIST_ID } from "./tags";

export const rankingsApi = generatedRankingsApi.enhanceEndpoints({
  endpoints: {
    listRankingCategories: {
      providesTags: [{ type: "Ranking", id: LIST_ID }],
    },
    getRanking: {
      // The blanket id as well: a product withdrawn or corrected moves a ranking
      // whose category nobody holding this answer can name.
      providesTags: (_result, _error, arg) => [
        { type: "Ranking" as const, id: arg.categoryKey },
        { type: "Ranking" as const, id: ALL_RANKINGS_ID },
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
