/**
 * Signing in, and who is signed in.
 *
 * The answer of `getCurrentUser` stays in the cache and is read with
 * `useGetCurrentUserQuery`: it is server data. The `auth` slice keeps only the tokens
 * and the identity they were issued for.
 *
 * A new sign in is a new person: everything personal that the previous one had read —
 * favourites, history, preferences, searches — is stale on the spot.
 */
import { generatedAuthApi } from "../generated/auth";
import { LIST_ID } from "./tags";

export const authApi = generatedAuthApi.enhanceEndpoints({
  endpoints: {
    getCurrentUser: { providesTags: ["Session"] },
    login: {
      invalidatesTags: [
        "Session",
        "Lookup",
        { type: "Favorite", id: LIST_ID },
        { type: "History", id: LIST_ID },
        "DietaryPreferences",
      ],
    },
  },
});

export const {
  useLoginMutation,
  useGetCurrentUserQuery,
  useLazyGetCurrentUserQuery,
} = authApi;
