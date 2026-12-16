/**
 * The two route guards, both reading the one source of truth for the session:
 * `useSession()` of business-logic, which reads the auth slice of api-client.
 *
 * A private screen used to **contain** the invitation to sign in, because the
 * private entries were visible to a guest and pressing one threw them onto a
 * form. They are not drawn at all any more (`AppLayout.tsx`), so the only way to
 * reach a private address while signed out is a bookmark or a typed URL — and
 * there the sign in form *is* the answer to the request. Where the reader was
 * going travels in the router state, so signing in puts them exactly there.
 *
 * `replace`, not a push: a bookmark must not stay in the history, or the back
 * button bounces the reader between the address and the form for ever.
 *
 * While the stored session is being read back, the status is neither signed in
 * nor signed out: redirecting then would throw out somebody who is in, so the
 * guard waits.
 */
import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { EmptyState, Spinner } from "@nutrevo/design-system/web";
import { useSession } from "@nutrevo/business-logic";
import { it } from "../i18n/it";
import { paths } from "./paths";

type GuardProps = {
  readonly children: ReactNode;
};

export function RequireAuth({ children }: GuardProps) {
  const location = useLocation();
  const { isAuthenticated, isLoading } = useSession();

  if (isLoading) {
    return <Spinner label={it.app.loading} />;
  }
  if (!isAuthenticated) {
    return (
      <Navigate to={paths.login} replace state={{ from: location.pathname }} />
    );
  }
  return <>{children}</>;
}

export function RequireAdmin({ children }: GuardProps) {
  const location = useLocation();
  const { isAuthenticated, isAdmin, isLoading } = useSession();

  if (isLoading) {
    return <Spinner label={it.app.loading} />;
  }
  if (!isAuthenticated) {
    return (
      <Navigate to={paths.login} replace state={{ from: location.pathname }} />
    );
  }
  if (!isAdmin) {
    // Signed in and still not allowed in: nothing to offer, only the reason.
    // Not an invitation to sign in — a closed door with its reason written on
    // it — so it stays where the reader is instead of sending them anywhere.
    return (
      <EmptyState
        title={it.admin.forbiddenTitle}
        description={it.admin.forbiddenDescription}
      />
    );
  }
  return <>{children}</>;
}
