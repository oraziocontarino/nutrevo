/**
 * The two route guards, both reading the one source of truth for the session:
 * `useSession()` of business-logic, which reads the auth slice of api-client.
 *
 * While the stored session is being read back, the status is neither signed in nor
 * signed out: showing the sign-in page then would throw out a reader who is in fact
 * signed in, so the guard waits.
 */
import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { EmptyState, Spinner } from "@nutrevo/design-system/web";
import { useSession } from "@nutrevo/business-logic";
import { it } from "../i18n/it";
import { paths } from "./paths";

type GuardProps = { readonly children: ReactNode };

export function RequireAuth({ children }: GuardProps) {
  const { isAuthenticated, isLoading } = useSession();
  const location = useLocation();

  if (isLoading) {
    return <Spinner label={it.app.loading} />;
  }
  if (!isAuthenticated) {
    return (
      <Navigate to={paths.login} state={{ from: location.pathname }} replace />
    );
  }
  return <>{children}</>;
}

export function RequireAdmin({ children }: GuardProps) {
  const { isAuthenticated, isAdmin, isLoading } = useSession();
  const location = useLocation();

  if (isLoading) {
    return <Spinner label={it.app.loading} />;
  }
  if (!isAuthenticated) {
    return (
      <Navigate to={paths.login} state={{ from: location.pathname }} replace />
    );
  }
  if (!isAdmin) {
    return (
      <EmptyState
        title={it.admin.forbiddenTitle}
        description={it.admin.forbiddenDescription}
      />
    );
  }
  return <>{children}</>;
}
