/**
 * What a private screen shows instead of throwing the reader somewhere else.
 *
 * Bouncing to `/accesso` makes a reader lose their place and tells them nothing:
 * they asked for their history and got a form. So the screen stays where it is
 * and says what is behind the door — the title is different for every screen,
 * which is why it is a prop and not a sentence written here — with the way in
 * next to it. Where they were going travels in the router state, so signing in
 * brings them back instead of dropping them on the search page.
 */
import { useLocation, useNavigate, Link as RouterLink } from "react-router-dom";
import { Button, EmptyState } from "@nutrevo/design-system/web";
import { it } from "../i18n/it";
import { paths } from "./paths";
import "./SignInInvitation.css";

export type SignInInvitationProps = {
  /** What the reader is missing, in their own words: «Accedi per vedere…». */
  readonly title: string;
};

export function SignInInvitation({ title }: SignInInvitationProps) {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <EmptyState
      title={title}
      description={it.auth.description}
      action={
        <div className="nvw-SignInInvitation-actions">
          <Button
            onPress={() => {
              void navigate(paths.login, {
                state: { from: location.pathname },
              });
            }}
          >
            {it.nav.login}
          </Button>
          <span className="nvw-SignInInvitation-register">
            {it.auth.noAccount}{" "}
            <RouterLink to={paths.register}>{it.nav.register}</RouterLink>
          </span>
        </div>
      }
    />
  );
}
