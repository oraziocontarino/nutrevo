/**
 * The one guard the mobile app needs, reading the one source of truth for the
 * session: `useSession()` of business-logic, which reads the auth slice of
 * api-client. There is no administration panel here to guard — it is web-only.
 *
 * **It does not navigate.** A private screen *contains* the invitation to sign
 * in: pushing the sign-in card over the top would make the reader lose their
 * place, which is what made «la cronologia dice che non sono loggato» feel like
 * a bug rather than a door. `signInTitle` says what this particular screen is
 * holding, so the invitation is never the same empty sentence twice.
 *
 * **The guard is the mounting.** The hooks of `/api/me/*` query as soon as they
 * are mounted, so an anonymous reader must never reach a render that mounts one:
 * `children` is a function, not an element, and it is not called until the
 * session says yes. Passing an already-built element would mount the hook to
 * decide whether to show it, which is the wave-5 bug of the web, in reverse.
 * It is the one place this guard is stricter than its web twin, and it is why
 * the prop keeps that shape.
 *
 * While the stored session is being read back out of the secure store, the status
 * is neither signed in nor signed out: showing the invitation then would throw
 * out a reader who is in fact signed in, so the guard waits.
 */
import type { ReactElement } from "react";
import { Spinner } from "@nutrevo/design-system/mobile";
import { useSession } from "@nutrevo/business-logic";
import { it } from "../i18n/it";
import { SignInInvitation } from "./SignInInvitation";

export type RequireAuthProps = {
  /** What is behind the door, for whoever is not signed in. */
  readonly signInTitle: string;
  /** Called only once there is a session: nothing below it mounts before then. */
  readonly children: () => ReactElement;
};

export function RequireAuth({ signInTitle, children }: RequireAuthProps) {
  const { isAuthenticated, isLoading } = useSession();

  if (isLoading) {
    return <Spinner label={it.app.loading} />;
  }
  if (!isAuthenticated) {
    return <SignInInvitation title={signInTitle} />;
  }
  return children();
}
