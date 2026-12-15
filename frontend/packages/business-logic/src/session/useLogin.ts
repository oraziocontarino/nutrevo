/**
 * Signing in: the call, and the session it opens.
 *
 * The answer is a whole session, so the slice is told about it here, in one place,
 * instead of in each app. `login` hands the outcome back because the caller has to
 * decide what happens next — navigate, or put the refusal under a field. It never
 * shows anything itself: `invalid_credentials` is whitelisted and belongs to the sign
 * in form, everything else the middleware has already dealt with.
 */
import { useCallback } from "react";
import { useLoginMutation } from "@nutrevo/api-client";
import type { LoginRequest, LoginResponse } from "@nutrevo/contracts";
import type { QueryError } from "../queryError.js";
import { useSessionOpener } from "./useSessionOpener.js";

export type LoginOutcome =
  { ok: true; session: LoginResponse } | { ok: false; error: QueryError };

export interface Login {
  login: (credentials: LoginRequest) => Promise<LoginOutcome>;
  isPending: boolean;
  error: QueryError | undefined;
}

export function useLogin(): Login {
  const openSession = useSessionOpener();
  const [loginMutation, { isLoading, error }] = useLoginMutation();

  const login = useCallback(
    async (credentials: LoginRequest): Promise<LoginOutcome> => {
      const result = await loginMutation({ loginRequest: credentials });
      if ("error" in result) {
        return { ok: false, error: result.error };
      }
      openSession(result.data);
      return { ok: true, session: result.data };
    },
    [openSession, loginMutation],
  );

  return { login, isPending: isLoading, error };
}
