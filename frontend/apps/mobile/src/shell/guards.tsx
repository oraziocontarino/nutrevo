/**
 * The one guard the mobile app needs, reading the one source of truth for the
 * session: `useSession()` of business-logic, which reads the auth slice of
 * api-client. `RequireAdmin` below is the same guard with the role added, for
 * the administration panel.
 *
 * **It sends an anonymous reader to the sign-in screen.** It used to draw the
 * invitation in place instead, and that was right while the private
 * destinations were still *visible* to a guest: pressing one and being thrown
 * at a form made the reader lose their place. They are not visible any more —
 * «I miei prodotti» is simply not in the bar without a session
 * (`Navigation.tsx`) — so the only way to arrive here signed out is a deep link
 * or a link followed on purpose, and landing on the door one has just knocked
 * at is the right answer, not an ambush.
 *
 * **The navigation happens in an effect, never during the render.** Calling
 * `navigate` while React is rendering changes another component's state in the
 * middle of a render pass; react-navigation warns about it and the result is
 * undefined. So the render returns `null` and the effect does the moving.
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
 * is neither signed in nor signed out: sending somebody away then would throw out
 * a reader who is in fact signed in, so the guard waits.
 */
import { useEffect, type ReactElement } from "react";
import { EmptyState, Spinner } from "@nutrevo/design-system/mobile";
import { useSession } from "@nutrevo/business-logic";
import { it } from "../i18n/it";
import { useAppNavigation } from "./routes";

export type RequireAuthProps = {
  /** Called only once there is a session: nothing below it mounts before then. */
  readonly children: () => ReactElement;
};

export function RequireAuth({ children }: RequireAuthProps) {
  const navigation = useAppNavigation();
  const { isAuthenticated, isLoading } = useSession();
  const isBarred = !isLoading && !isAuthenticated;

  useEffect(() => {
    if (isBarred) {
      navigation.navigate("Login");
    }
  }, [isBarred, navigation]);

  if (isLoading) {
    return <Spinner label={it.app.loading} />;
  }
  if (!isAuthenticated) {
    return null;
  }
  return children();
}

/**
 * `RequireAuth` plus the role. A signed-in reader who is not an administrator
 * gets the closed door with its reason written on it, not an invitation to sign
 * in; `children` is a function for the same reason as above — nothing of the
 * panel mounts before the role says yes.
 */
export function RequireAdmin({ children }: RequireAuthProps) {
  const { isAdmin } = useSession();
  return (
    <RequireAuth>
      {() =>
        isAdmin ? (
          children()
        ) : (
          <EmptyState
            title={it.admin.forbiddenTitle}
            description={it.admin.forbiddenDescription}
          />
        )
      }
    </RequireAuth>
  );
}
