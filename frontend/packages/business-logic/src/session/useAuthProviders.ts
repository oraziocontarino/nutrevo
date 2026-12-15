/**
 * Which identity providers this deployment really has the keys for.
 *
 * A «Sign in with Google» button that answers nothing is worse than no button at all,
 * so the sign in screen asks before it draws: an empty list is a normal answer and
 * means «email and password, and nothing else». The list is configuration of the
 * server, not of the user, and while it is being read nothing is shown — a button that
 * appears a second late is better than one that disappears a second late.
 */
import { useCallback } from "react";
import { useGetAuthProvidersQuery } from "@nutrevo/api-client";
import type { OAuthProvider } from "@nutrevo/contracts";
import type { QueryError } from "../queryError.js";

export interface AuthProvidersView {
  /** Empty until the answer arrives, and empty is also a complete answer. */
  providers: readonly OAuthProvider[];
  has: (provider: OAuthProvider) => boolean;
  /** True while nothing is known yet: show no provider button during it. */
  isLoading: boolean;
  error: QueryError | undefined;
}

const NONE: readonly OAuthProvider[] = [];

export function useAuthProviders(): AuthProvidersView {
  const { data, isLoading, error } = useGetAuthProvidersQuery();
  const providers = data?.providers ?? NONE;

  const has = useCallback(
    (provider: OAuthProvider) => providers.includes(provider),
    [providers],
  );

  return { providers, has, isLoading, error };
}
