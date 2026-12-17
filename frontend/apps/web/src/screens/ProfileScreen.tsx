/**
 * «Profilo» — the account, and everything about the way the app is read.
 *
 * Dietary preferences, the method, the theme and the administration panel used
 * to be three menu entries and a switch at the bottom of the rail. They are not
 * destinations one visits daily: gathered here they free the navigation for the
 * five places that are, and they are where somebody would look for them.
 *
 * Signed out the private entries are simply not drawn — a link that answers
 * «accedi prima» is a trap, not a feature — and there is no invitation to sign
 * in either: the way in is a destination of its own in the navigation now, and
 * repeating it here would be a second door to the same room. What is left is a
 * page in its own right, not a stub: «Metodo di valutazione» and the theme ask
 * for no account at all.
 */
import { Link } from "react-router-dom";
import { Button, Divider, Switch } from "@nutrevo/design-system/web";
import { useLogout, useSession } from "@nutrevo/business-logic";
import { it } from "../i18n/it";
import { paths } from "../app/paths";
import { useAppTheme } from "../app/ThemeProvider";
import { ScreenHeader } from "../components/ProductCard";
import "./screens.css";
import "./ProfileScreen.css";

export function ProfileScreen() {
  const { isAuthenticated, isAdmin, user } = useSession();
  const { logout, isPending } = useLogout();
  const { theme, chooseTheme } = useAppTheme();

  return (
    <>
      <ScreenHeader
        title={it.profile.title}
        description={it.profile.description}
      />

      {isAuthenticated && user !== null ? (
        <p className="nvw-Screen-text">
          {it.profile.signedInAs} <strong>{user.displayName}</strong>
        </p>
      ) : null}

      <ul className="nvw-Profile-list">
        {isAuthenticated ? (
          <li className="nvw-Profile-item">
            <Link className="nvw-Profile-link" to={paths.pets}>
              {it.nav.pets}
            </Link>
          </li>
        ) : null}
        {isAuthenticated ? (
          <li className="nvw-Profile-item">
            <Link className="nvw-Profile-link" to={paths.preferences}>
              {it.nav.preferences}
            </Link>
          </li>
        ) : null}
        {/*
         * The password, right under the preferences, and only when somebody is
         * signed in: the screen behind it changes *their* password. Whoever came
         * in through a provider finds the same entry — there it sets a first one.
         */}
        {isAuthenticated ? (
          <li className="nvw-Profile-item">
            <Link className="nvw-Profile-link" to={paths.changePassword}>
              {it.changePassword.title}
            </Link>
          </li>
        ) : null}
        <li className="nvw-Profile-item">
          <Link className="nvw-Profile-link" to={paths.method}>
            {it.nav.method}
          </Link>
        </li>
        {isAdmin ? (
          <li className="nvw-Profile-item">
            <Link className="nvw-Profile-link" to={paths.admin}>
              {it.nav.admin}
            </Link>
          </li>
        ) : null}
      </ul>

      <Divider />

      <div className="nvw-Profile-settings">
        <Switch
          label={it.app.themeToggle}
          isSelected={theme === "dark"}
          onChange={(isDark) => {
            chooseTheme(isDark ? "dark" : "light");
          }}
        />
        {isAuthenticated ? (
          <Button
            variant="secondary"
            isPending={isPending}
            onPress={() => {
              void logout();
            }}
          >
            {it.nav.logout}
          </Button>
        ) : null}
      </div>
    </>
  );
}
