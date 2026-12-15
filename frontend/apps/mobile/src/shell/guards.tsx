/**
 * The one guard the mobile app needs, reading the one source of truth for the
 * session: `useSession()` of business-logic, which reads the auth slice of
 * api-client. There is no administration panel here to guard — it is web-only.
 *
 * **The guard is the mounting.** The hooks of `/api/me/*` query as soon as they
 * are mounted, so an anonymous reader must never reach a render that mounts one:
 * `children` is a function, not an element, and it is not called until the
 * session says yes. Passing an already-built element would mount the hook to
 * decide whether to show it, which is the wave-5 bug of the web, in reverse.
 *
 * While the stored session is being read back out of the secure store, the status
 * is neither signed in nor signed out: showing the sign-in page then would throw
 * out a reader who is in fact signed in, so the guard waits.
 */
import type { ReactElement } from "react";
import { Button, EmptyState, Spinner } from "@nutrevo/design-system/mobile";
import { useSession } from "@nutrevo/business-logic";
import { it } from "../i18n/it";
import { useAppNavigation } from "./routes";
import { Screen } from "../components/Screen";

export type RequireAuthProps = {
  /** Called only once there is a session: nothing below it mounts before then. */
  readonly children: () => ReactElement;
};

export function RequireAuth({ children }: RequireAuthProps) {
  const { isAuthenticated, isLoading } = useSession();
  const navigation = useAppNavigation();

  if (isLoading) {
    return (
      <Screen>
        <Spinner label={it.app.loading} />
      </Screen>
    );
  }

  if (!isAuthenticated) {
    return (
      <Screen>
        <EmptyState
          title={it.login.requiredTitle}
          description={it.login.requiredDescription}
          action={
            <Button
              variant="primary"
              onPress={() => {
                navigation.navigate("Login");
              }}
            >
              {it.login.goToLogin}
            </Button>
          }
        />
      </Screen>
    );
  }

  return children();
}
