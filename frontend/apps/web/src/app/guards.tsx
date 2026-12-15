/**
 * The two route guards, both reading the one source of truth for the session:
 * `useSession()` of business-logic, which reads the auth slice of api-client.
 *
 * Neither of them navigates any more. A private screen **contains** the
 * invitation to sign in: it does not bounce the reader to `/accesso` and make
 * them lose their place — that is hostile, and it is what made «la cronologia
 * dice che non sono loggato» feel like a bug rather than a door. `signInTitle`
 * says what this particular screen is holding, so the invitation is never the
 * same empty sentence twice.
 *
 * While the stored session is being read back, the status is neither signed in
 * nor signed out: showing either thing then would be a lie, so the guard waits.
 */
import type { ReactNode } from "react";
import { EmptyState, Spinner } from "@nutrevo/design-system/web";
import { useSession } from "@nutrevo/business-logic";
import { it } from "../i18n/it";
import { SignInInvitation } from "./SignInInvitation";

type GuardProps = {
  readonly children: ReactNode;
  /** What is behind the door, for whoever is not signed in. */
  readonly signInTitle: string;
};

export function RequireAuth({ children, signInTitle }: GuardProps) {
  const { isAuthenticated, isLoading } = useSession();

  if (isLoading) {
    return <Spinner label={it.app.loading} />;
  }
  if (!isAuthenticated) {
    return <SignInInvitation title={signInTitle} />;
  }
  return <>{children}</>;
}

export function RequireAdmin({ children, signInTitle }: GuardProps) {
  const { isAuthenticated, isAdmin, isLoading } = useSession();

  if (isLoading) {
    return <Spinner label={it.app.loading} />;
  }
  if (!isAuthenticated) {
    return <SignInInvitation title={signInTitle} />;
  }
  if (!isAdmin) {
    // Signed in and still not allowed in: nothing to offer, only the reason.
    return (
      <EmptyState
        title={it.admin.forbiddenTitle}
        description={it.admin.forbiddenDescription}
      />
    );
  }
  return <>{children}</>;
}
