/**
 * What belongs to the signed in user: favourites, history, dietary preferences.
 *
 * All three are **server data** and stay in the RTK Query cache; none of them is ever
 * copied into a slice (CLAUDE.md, «Regole che non si discutono»). Adding or removing a
 * favourite makes the list stale, which is why no screen calls `refetch()` by hand.
 */
import { generatedMeApi } from "../generated/me";
import { LIST_ID } from "./tags";

export const meApi = generatedMeApi.enhanceEndpoints({
  endpoints: {
    listFavorites: {
      providesTags: (result) => [
        { type: "Favorite" as const, id: LIST_ID },
        ...(result?.items ?? []).map((favorite) => ({
          type: "Favorite" as const,
          id: favorite.product.id,
        })),
      ],
    },
    addFavorite: {
      invalidatesTags: (_result, _error, arg) => [
        { type: "Favorite" as const, id: LIST_ID },
        { type: "Favorite" as const, id: arg.productId },
      ],
    },
    removeFavorite: {
      invalidatesTags: (_result, _error, arg) => [
        { type: "Favorite" as const, id: LIST_ID },
        { type: "Favorite" as const, id: arg.productId },
      ],
    },
    listHistory: {
      providesTags: (result) => [
        { type: "History" as const, id: LIST_ID },
        ...(result?.items ?? []).map((entry) => ({
          type: "History" as const,
          id: entry.id,
        })),
      ],
    },
    recordHistoryEntry: {
      invalidatesTags: [{ type: "History", id: LIST_ID }],
    },
    deleteHistoryEntry: {
      invalidatesTags: (_result, _error, arg) => [
        { type: "History" as const, id: LIST_ID },
        { type: "History" as const, id: arg.entryId },
      ],
    },
    getDietaryPreferences: { providesTags: ["DietaryPreferences"] },
    updateDietaryPreferences: { invalidatesTags: ["DietaryPreferences"] },
  },
});

export const {
  useListFavoritesQuery,
  useLazyListFavoritesQuery,
  useAddFavoriteMutation,
  useRemoveFavoriteMutation,
  useListHistoryQuery,
  useLazyListHistoryQuery,
  useRecordHistoryEntryMutation,
  useDeleteHistoryEntryMutation,
  useGetDietaryPreferencesQuery,
  useLazyGetDietaryPreferencesQuery,
  useUpdateDietaryPreferencesMutation,
} = meApi;
