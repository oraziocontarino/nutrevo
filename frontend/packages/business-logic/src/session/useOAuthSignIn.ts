/**
 * Signing in through Google or Apple, both halves of it.
 *
 * `start` asks the server where to send the user and gets back an `authorizationUrl`
 * and a `state`; `complete` trades the `code` the provider handed back, together with
 * that same `state`, for a session.
 *
 * **This hook does not navigate.** It cannot: `window.location` does not exist on a
 * phone and `Linking.openURL` does not exist in a browser, and the moment one of them
 * is named here the package stops compiling for one of the two apps. So `start` hands
 * back the address and the app takes the user there — one line on each side, and the
 * whole of the exchange written once.
 *
 * The `state` must be kept by the app between the two halves (the callback page reads
 * it back and passes it to `complete`), because the screen that comes back from the
 * provider is a fresh one and may well be a fresh process.
 */
import { useCallback } from "react";
import {
  normalizeApiError,
  useCompleteOAuthMutation,
  useLazyStartOAuthQuery,
} from "@nutrevo/api-client";
import type {
  LoginResponse,
  OAuthProvider,
  OAuthStart,
  ProblemCode,
} from "@nutrevo/contracts";
import type { QueryError } from "../queryError.js";
import { useSessionOpener } from "./useSessionOpener.js";

export type OAuthStartOutcome =
  | { ok: true; start: OAuthStart }
  /** `error` is absent only in the one case nothing came back at all. */
  | { ok: false; error: QueryError | undefined; code: ProblemCode | null };

export type OAuthCompleteOutcome =
  | { ok: true; session: LoginResponse }
  | { ok: false; error: QueryError; code: ProblemCode | null };

/** What the callback page has in hand when the provider sends the user back. */
export interface OAuthCallback {
  code: string;
  /** The `state` of `start`, unchanged. */
  state: string;
  /** The very redirect the authorization was started with. */
  redirectUri: string;
}

export interface OAuthSignIn {
  /** Asks where to send the user. The app is what takes them there. */
  start: (
    provider: OAuthProvider,
    redirectUri: string,
  ) => Promise<OAuthStartOutcome>;
  /** Trades the code for a session, and opens it. */
  complete: (
    provider: OAuthProvider,
    callback: OAuthCallback,
  ) => Promise<OAuthCompleteOutcome>;
  isStarting: boolean;
  isCompleting: boolean;
}

export function useOAuthSignIn(): OAuthSignIn {
  const openSession = useSessionOpener();
  const [startQuery, { isFetching: isStarting }] = useLazyStartOAuthQuery();
  const [completeMutation, { isLoading: isCompleting }] =
    useCompleteOAuthMutation();

  const start = useCallback(
    async (
      provider: OAuthProvider,
      redirectUri: string,
    ): Promise<OAuthStartOutcome> => {
      // `preferCacheValue` is deliberately left off: every start has to bring back a
      // fresh `state`, and a cached one would tie the callback to an older exchange.
      const result = await startQuery({ provider, redirectUri });
      if (result.error !== undefined) {
        return {
          ok: false,
          error: result.error,
          code: normalizeApiError("startOAuth", result.error).code,
        };
      }
      if (result.data === undefined) {
        // A fulfilled query without data is not a shape the contract allows; treating
        // it as a refusal keeps the caller from navigating to `undefined`.
        return { ok: false, error: undefined, code: null };
      }
      return { ok: true, start: result.data };
    },
    [startQuery],
  );

  const complete = useCallback(
    async (
      provider: OAuthProvider,
      callback: OAuthCallback,
    ): Promise<OAuthCompleteOutcome> => {
      const result = await completeMutation({
        provider,
        oAuthCallbackRequest: callback,
      });
      if ("error" in result) {
        return {
          ok: false,
          error: result.error,
          code: normalizeApiError("completeOAuth", result.error).code,
        };
      }
      openSession(result.data);
      return { ok: true, session: result.data };
    },
    [completeMutation, openSession],
  );

  return { start, complete, isStarting, isCompleting };
}
