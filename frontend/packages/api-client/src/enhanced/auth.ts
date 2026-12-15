/**
 * Signing in, signing up, and who is signed in.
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

/**
 * What goes stale when a session opens.
 *
 * Four operations answer a `LoginResponse` and therefore open one: `login`,
 * `register`, `resetPassword` and `completeOAuth`. They all invalidate the same
 * things, and they say so by sharing this list rather than by repeating it — a list
 * that drifts between two of them is a cache that is right on one path and wrong on
 * the other.
 *
 * Writing the tokens into the `auth` slice is **not** done here: a session is opened in
 * one place, `useSessionOpener` of `@nutrevo/business-logic`, which every one of those
 * four goes through.
 */
const SESSION_OPENED = [
  "Session",
  "Lookup",
  { type: "Favorite" as const, id: LIST_ID },
  { type: "History" as const, id: LIST_ID },
  "DietaryPreferences",
] as const;

export const authApi = generatedAuthApi.enhanceEndpoints({
  endpoints: {
    getCurrentUser: { providesTags: ["Session"] },
    login: { invalidatesTags: [...SESSION_OPENED] },
    register: { invalidatesTags: [...SESSION_OPENED] },
    resetPassword: { invalidatesTags: [...SESSION_OPENED] },
    completeOAuth: { invalidatesTags: [...SESSION_OPENED] },

    /**
     * Asking for a reset email invalidates nothing: the answer is always the same 202
     * and no state of ours changed.
     */
    requestPasswordReset: {},

    /**
     * The server revokes the **other** sessions of the account, not this one: the
     * access token in hand keeps working. So nothing is invalidated here — least of
     * all `Session`, which would make the app refetch `getCurrentUser` and look as if
     * something about the signed in user had changed. Nothing did, except a secret
     * that never travels to the client.
     */
    changePassword: {},

    /**
     * Which providers this deployment has keys for. It is configuration, not user
     * data: it does not change while the app is open, and it survives a sign out. It
     * carries no tag on purpose — tagging it `Session` would make every sign in
     * refetch a list that signing in cannot change.
     */
    getAuthProviders: { keepUnusedDataFor: 3600 },

    /**
     * Every start must hand back a **fresh** `state`, and a cached answer would hand
     * back the previous one: the callback would then be tied to an authorization that
     * is no longer the one in flight. Nothing is kept once the screen lets go.
     */
    startOAuth: { keepUnusedDataFor: 0 },
  },
});

export const {
  useLoginMutation,
  useGetCurrentUserQuery,
  useLazyGetCurrentUserQuery,
  useRegisterMutation,
  useRequestPasswordResetMutation,
  useResetPasswordMutation,
  useChangePasswordMutation,
  useGetAuthProvidersQuery,
  useLazyGetAuthProvidersQuery,
  useStartOAuthQuery,
  useLazyStartOAuthQuery,
  useCompleteOAuthMutation,
} = authApi;
