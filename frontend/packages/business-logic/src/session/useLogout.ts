/**
 * Signing out.
 *
 * There is no endpoint for it — the contract has 26 operations and none of them is a
 * sign out — so this is two dispatches: the session is dropped (the store's listener
 * clears the token storage) and the whole RTK Query cache is emptied. That second one
 * is not housekeeping: favourites, history and preferences of the person who just
 * left would otherwise still be sitting in the cache for the next person.
 */
import { useCallback, useState } from "react";
import { baseApi, sessionEnded, useAppDispatch } from "@nutrevo/api-client";

export interface Logout {
  logout: () => Promise<void>;
  /**
   * True while the two dispatches run. Short, but the caller gets the same shape as
   * `useLogin` and can disable the button without a flag of its own.
   */
  isPending: boolean;
}

export function useLogout(): Logout {
  const dispatch = useAppDispatch();
  const [isPending, setIsPending] = useState(false);

  const logout = useCallback(async (): Promise<void> => {
    setIsPending(true);
    try {
      dispatch(sessionEnded());
      dispatch(baseApi.util.resetApiState());
      // Lets the storage listener run before the caller navigates away.
      await Promise.resolve();
    } finally {
      setIsPending(false);
    }
  }, [dispatch]);

  return { logout, isPending };
}
