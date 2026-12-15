/**
 * The one place a session is opened.
 *
 * Four operations of the contract answer a `LoginResponse`, and therefore hand back a
 * whole session: `login`, `register`, `resetPassword` and `completeOAuth`. Signing in,
 * signing up, picking a new password after a forgotten one, coming back from Google or
 * Apple — four doors, one room.
 *
 * They all go through here. Repeating `dispatch(sessionStarted(...))` in each of them
 * would be three more chances to forget it, and forgetting it is invisible until a
 * user registers and the app still thinks nobody is signed in. Writing the tokens into
 * the device's storage is not done here either: a listener of `createNutrevoStore`
 * does it, once, for whatever dispatched this.
 */
import { useCallback } from "react";
import { sessionStarted, useAppDispatch } from "@nutrevo/api-client";
import type { LoginResponse } from "@nutrevo/contracts";

/** Takes a whole session and makes it the current one. */
export type OpenSession = (session: LoginResponse) => void;

export function useSessionOpener(): OpenSession {
  const dispatch = useAppDispatch();

  return useCallback(
    (session: LoginResponse) => {
      dispatch(sessionStarted(session));
    },
    [dispatch],
  );
}
