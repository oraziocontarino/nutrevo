/**
 * Who is signed in, read from the `auth` slice of `@nutrevo/api-client`.
 *
 * `isLoading` is the one state that is easy to forget: until the token storage has
 * been read the app knows neither that somebody is signed in nor that nobody is, and
 * a guard that treats that moment as «signed out» throws the user back to the sign in
 * page at every cold start.
 */
import {
  selectAuthStatus,
  selectCurrentUser,
  selectIsAdmin,
  selectIsAuthenticated,
  useAppSelector,
} from "@nutrevo/api-client";
import type { SessionUser } from "@nutrevo/contracts";

export interface Session {
  user: SessionUser | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  /** The storage has not answered yet: neither signed in nor signed out. */
  isLoading: boolean;
}

export function useSession(): Session {
  const status = useAppSelector(selectAuthStatus);
  const user = useAppSelector(selectCurrentUser);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const isAdmin = useAppSelector(selectIsAdmin);

  return { user, isAuthenticated, isAdmin, isLoading: status === "unknown" };
}
