/**
 * The frame of the web application: the side navigation, the main landmark and
 * the error bridge.
 *
 * The five destinations are the ones of the architecture — Cronologia, Alternative,
 * Scansiona, Classifiche, Cerca — shown as a side rail here and as a bottom bar on
 * mobile. The three extra entries (preferiti, preferenze, amministrazione) hang
 * below them, and the administration one only exists on the web.
 */
import { useCallback, useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { Button, Switch } from "@nutrevo/design-system/web";
import { useLogout, useSession } from "@nutrevo/business-logic";
import { it } from "../i18n/it";
import {
  applyTheme,
  rememberTheme,
  storedTheme,
  systemTheme,
  watchSystemTheme,
  type Theme,
} from "../platform/theme";
import { ApiErrorBridge } from "./ApiErrorBridge";
import { paths } from "./paths";
import "./AppLayout.css";

const MAIN_ID = "nvw-main";

type Destination = { readonly to: string; readonly label: string };

const destinations: readonly Destination[] = [
  { to: paths.history, label: it.nav.history },
  { to: paths.alternatives, label: it.nav.alternatives },
  { to: paths.scan, label: it.nav.scan },
  { to: paths.rankings, label: it.nav.rankings },
  { to: paths.search, label: it.nav.search },
];

/** The chosen theme, or the system one for as long as nothing has been chosen. */
function useTheme(): readonly [Theme, (next: Theme) => void] {
  const [chosen, setChosen] = useState<Theme | null>(() => storedTheme());
  const [system, setSystem] = useState<Theme>(() => systemTheme());

  useEffect(() => watchSystemTheme(setSystem), []);

  const theme = chosen ?? system;
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const choose = useCallback((next: Theme) => {
    setChosen(next);
    rememberTheme(next);
  }, []);

  return [theme, choose];
}

export function AppLayout() {
  const { isAuthenticated, isAdmin, user } = useSession();
  const { logout, isPending } = useLogout();
  const [theme, chooseTheme] = useTheme();

  return (
    <div className="nvw-AppLayout">
      <a className="nvw-AppLayout-skip" href={`#${MAIN_ID}`}>
        {it.app.skipToContent}
      </a>

      <header className="nvw-AppLayout-header">
        <span className="nvw-AppLayout-brand">{it.app.name}</span>
      </header>

      <nav className="nvw-AppLayout-nav" aria-label={it.app.navigation}>
        <ul className="nvw-AppLayout-list">
          {destinations.map((destination) => (
            <li key={destination.to}>
              <NavLink className="nvw-AppLayout-link" to={destination.to}>
                {destination.label}
              </NavLink>
            </li>
          ))}
        </ul>

        <ul className="nvw-AppLayout-list nvw-AppLayout-list--secondary">
          <li>
            <NavLink className="nvw-AppLayout-link" to={paths.method}>
              {it.nav.method}
            </NavLink>
          </li>
          {isAuthenticated ? (
            <>
              <li>
                <NavLink className="nvw-AppLayout-link" to={paths.favorites}>
                  {it.nav.favorites}
                </NavLink>
              </li>
              <li>
                <NavLink className="nvw-AppLayout-link" to={paths.preferences}>
                  {it.nav.preferences}
                </NavLink>
              </li>
            </>
          ) : null}
          {isAdmin ? (
            <li>
              <NavLink className="nvw-AppLayout-link" to={paths.admin}>
                {it.nav.admin}
              </NavLink>
            </li>
          ) : null}
        </ul>

        <div className="nvw-AppLayout-foot">
          <Switch
            label={it.app.themeToggle}
            isSelected={theme === "dark"}
            onChange={(isDark) => {
              chooseTheme(isDark ? "dark" : "light");
            }}
          />
          {isAuthenticated ? (
            <>
              {user === null ? null : (
                <span className="nvw-AppLayout-user">{user.displayName}</span>
              )}
              <Button
                variant="secondary"
                size="sm"
                isPending={isPending}
                onPress={() => {
                  void logout();
                }}
              >
                {it.nav.logout}
              </Button>
            </>
          ) : (
            <NavLink className="nvw-AppLayout-link" to={paths.login}>
              {it.nav.login}
            </NavLink>
          )}
        </div>
      </nav>

      <main
        className="nvw-AppLayout-main"
        id={MAIN_ID}
        aria-label={it.app.mainLandmark}
      >
        <Outlet />
      </main>

      <ApiErrorBridge />
    </div>
  );
}
