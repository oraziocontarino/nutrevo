/**
 * The frame of the web application, in three shapes.
 *
 * The old frame had one: a sidebar that, under 52rem, turned into a row of
 * wrapped links — eight of them, all the same weight. That is the defect this
 * file fixes, and it was structural, not cosmetic.
 *
 *   < 48rem (phone)   `AppBar` at the top with the drawer button, `TabBar` at
 *                     the bottom with the five destinations, the rest in the
 *                     `Drawer`.
 *   48–64rem (tablet) a narrow rail: icon over label, the secondary entries
 *                     under a divider.
 *   ≥ 64rem (desktop) the same rail, full width, labels beside the icons.
 *
 * The numbers are `breakpoints.md` (768px = 48rem) and `breakpoints.lg`
 * (1024px = 64rem). They are written out in the media queries of `AppLayout.css`
 * because a `@media` cannot read a custom property — it drops the whole block
 * without a word.
 *
 * Only one `<nav>` is in the accessibility tree at a time: the rail and the tab
 * bar are `display: none` to each other, and the drawer's own navigation only
 * exists while the drawer is open. `aria-current="page"` comes from `NavLink`.
 *
 * **The account is a destination again** — the fifth, «Profilo», at the right end of the
 * bar and the foot of the list in the rail — and the avatar in the corner is gone. This
 * is the third turn of that rule and it is deliberate; `CLAUDE.md` («Le superfici») says
 * why. In short: the avatar sat at the top right, where a thumb on a small phone does
 * not reach, and the web and the phone application had been kept apart on this one
 * point for no reason a person using both could feel.
 *
 * What the avatar's menu held has not been lost: «Profilo» is the destination, and the
 * rest — «I miei animali», «Amministrazione», «Esci» — is on the profile screen and in
 * the `Drawer`, which carries the whole list; a guest has «Accedi» as the fourth
 * destination and «Registrati» in the `Drawer` and on the sign in form.
 *
 * Five is odd, so Scansiona — drawn larger and raised, because the barcode is a first
 * class way in — is the centre of the bar by itself. The filler slot the `TabBar` used
 * to add at four is not removed here: the rule that creates it (`slotsFor`, in the
 * design system) simply has nothing to do at an odd count. The row has the same length
 * in both states of the session — «I miei prodotti» becomes «Accedi» — so Scansiona
 * never moves under a different thumb between one page and the next.
 */
import { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  AppBar,
  Button,
  Divider,
  Drawer,
  Icon,
  IconButton,
  TabBar,
  type IconName,
} from "@nutrevo/design-system/web";
import { useLogout, useSession } from "@nutrevo/business-logic";
import { it } from "../i18n/it";
import { ApiErrorBridge } from "./ApiErrorBridge";
import { buildInfo, buildLine } from "./buildInfo";
import { paths } from "./paths";
import { ThemeProvider } from "./ThemeProvider";
import "./AppLayout.css";

const MAIN_ID = "nvw-main";

type Destination = {
  readonly key: string;
  readonly to: string;
  readonly label: string;
  readonly icon: IconName;
};

/**
 * The five primary destinations, in the order they are read.
 *
 * Only the fourth slot depends on the session: «I miei prodotti» for whoever is
 * signed in, «Accedi» for whoever is not. A guest is never shown a destination
 * that would answer «accedi prima» — the entry is not drawn at all, and the way
 * in stands in its place. The other four, «Scansiona» third above all, never
 * move.
 *
 * «Accedi» is drawn with `login` and not with `user`: «Profilo» is the fifth slot,
 * right beside it, and two neighbouring tabs drawn the same read as one tab.
 */
const destinationsFor = (isAuthenticated: boolean): readonly Destination[] => [
  { key: "search", to: paths.search, label: it.nav.search, icon: "search" },
  {
    key: "rankings",
    to: paths.rankings,
    label: it.nav.rankings,
    icon: "ranking",
  },
  { key: "scan", to: paths.scan, label: it.nav.scan, icon: "scan" },
  isAuthenticated
    ? { key: "mine", to: paths.mine, label: it.nav.mine, icon: "history" }
    : { key: "login", to: paths.login, label: it.nav.login, icon: "login" },
  { key: "profile", to: paths.profile, label: it.nav.profile, icon: "user" },
];

/** One entry of the account list in the `Drawer`. */
type AccountEntry = {
  readonly key: string;
  readonly to: string;
  readonly label: string;
};

/** The destination a path belongs to, or `undefined` on a page that is nobody's. */
const destinationOf = (
  pathname: string,
  destinations: readonly Destination[],
): string | undefined =>
  destinations.find(
    (destination) =>
      pathname === destination.to || pathname.startsWith(`${destination.to}/`),
  )?.key;

function BuildStamp() {
  return (
    <p
      className="nvw-AppLayout-build"
      title={it.app.buildLabel(buildInfo.builtAt)}
    >
      {buildLine}
    </p>
  );
}

export function AppLayout() {
  const location = useLocation();
  const { isAuthenticated, isAdmin } = useSession();
  const { logout, isPending } = useLogout();
  /**
   * A drawer left open over the page that was just opened is the classic defect
   * of this layout. It is closed here by construction rather than by an effect:
   * the drawer remembers the page it was opened on, so the first navigation —
   * from one of its own entries or from anywhere else — closes it.
   */
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const isDrawerOpen = openedOn === location.pathname;
  const setDrawerOpen = (open: boolean): void => {
    setOpenedOn(open ? location.pathname : null);
  };

  /**
   * While the stored session is being read back, `isAuthenticated` is still
   * `false` and neither list is known to be true. The guest list is taken as the
   * fallback on purpose: it is the one that is right for anybody who has never
   * signed in, the correction it can cause is additive — a destination appears,
   * nothing the reader was about to press is taken away — and above all the row
   * stays five entries long, so «Scansiona» never jumps sideways a frame after
   * the page has been drawn. Leaving the slot empty until the answer comes would
   * do exactly that.
   */
  const destinations = destinationsFor(isAuthenticated);
  const selectedKey = destinationOf(location.pathname, destinations);

  /**
   * The account entries the `Drawer` lists. A guest sees the two ways in and
   * nothing else: «I miei animali» and «Amministrazione» are not drawn disabled,
   * they are not drawn. «Esci» is not here: it is an action, and the `Drawer`
   * has it as a button below the list.
   */
  const accountEntries: readonly AccountEntry[] = isAuthenticated
    ? [
        { key: "profile", to: paths.profile, label: it.nav.profile },
        { key: "pets", to: paths.pets, label: it.nav.pets },
        ...(isAdmin
          ? [{ key: "admin", to: paths.admin, label: it.nav.admin }]
          : []),
      ]
    : [
        { key: "login", to: paths.login, label: it.nav.login },
        { key: "register", to: paths.register, label: it.nav.register },
      ];

  const methodEntry = (
    <li>
      <NavLink className="nvw-AppLayout-link" to={paths.method}>
        {it.nav.method}
      </NavLink>
    </li>
  );

  return (
    <ThemeProvider>
      <div className="nvw-AppLayout">
        <a className="nvw-AppLayout-skip" href={`#${MAIN_ID}`}>
          {it.app.skipToContent}
        </a>

        {/* Phone only: the rail carries the brand on anything wider. */}
        <div className="nvw-AppLayout-bar">
          <AppBar
            start={
              <IconButton
                label={it.app.openMenu}
                icon="menu"
                onPress={() => {
                  setDrawerOpen(true);
                }}
              />
            }
            title={<span className="nvw-AppLayout-brand">{it.app.name}</span>}
          />
        </div>

        {/* Tablet and desktop. Hidden from everything, keyboard included, on a phone. */}
        <nav className="nvw-AppLayout-rail" aria-label={it.app.navigation}>
          <span className="nvw-AppLayout-brand nvw-AppLayout-brand--rail">
            {it.app.name}
          </span>

          <ul className="nvw-AppLayout-list">
            {destinations.map((destination) => (
              <li key={destination.key}>
                <NavLink
                  className={`nvw-AppLayout-link nvw-AppLayout-link--rail${
                    destination.key === "scan"
                      ? " nvw-AppLayout-link--scan"
                      : ""
                  }`}
                  to={destination.to}
                >
                  <Icon name={destination.icon} size="md" />
                  <span className="nvw-AppLayout-linkLabel">
                    {destination.label}
                  </span>
                </NavLink>
              </li>
            ))}
          </ul>

          <Divider />

          <ul className="nvw-AppLayout-list nvw-AppLayout-list--secondary">
            {methodEntry}
          </ul>

          <div className="nvw-AppLayout-foot">
            <BuildStamp />
          </div>
        </nav>

        <main
          className="nvw-AppLayout-main"
          id={MAIN_ID}
          aria-label={it.app.mainLandmark}
        >
          <Outlet />
        </main>

        {/* Phone only: the five destinations, thumb height, over the content. */}
        <div className="nvw-AppLayout-tabs">
          <TabBar
            label={it.app.navigation}
            {...(selectedKey === undefined ? {} : { selectedKey })}
            items={destinations.map((destination) => ({
              key: destination.key,
              label: destination.label,
              icon: destination.icon,
              href: destination.to,
            }))}
            renderItem={({ item, className, children }) => (
              <NavLink
                to={item.href ?? paths.home}
                className={`${className}${
                  item.key === "scan" ? " nvw-AppLayout-tab--scan" : ""
                }`}
              >
                {children}
              </NavLink>
            )}
          />
        </div>

        <Drawer
          title={it.app.menuTitle}
          isOpen={isDrawerOpen}
          onOpenChange={setDrawerOpen}
          headerEnd={
            <IconButton
              label={it.app.closeMenu}
              icon="close"
              onPress={() => {
                setDrawerOpen(false);
              }}
            />
          }
        >
          {/*
            The drawer carries the whole account list: whoever opens the hamburger
            finds everything the old avatar menu held. «Esci» stays a button
            below, because it is the one entry that leads nowhere.
          */}
          <nav aria-label={it.app.moreNavigation}>
            <ul className="nvw-AppLayout-list">
              {methodEntry}
              {accountEntries.map((entry) => (
                <li key={entry.key}>
                  <NavLink className="nvw-AppLayout-link" to={entry.to}>
                    {entry.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          {isAuthenticated ? (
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
          ) : null}

          <BuildStamp />
        </Drawer>

        <ApiErrorBridge />
      </div>
    </ThemeProvider>
  );
}
