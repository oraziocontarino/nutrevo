/**
 * The frame of the web application, in three shapes.
 *
 * The old frame had one: a sidebar that, under 52rem, turned into a row of
 * wrapped links — eight of them, all the same weight. That is the defect this
 * file fixes, and it was structural, not cosmetic.
 *
 *   < 48rem (phone)   `AppBar` at the top with the drawer button and the
 *                     account menu behind the avatar, `TabBar` at the bottom
 *                     with the four destinations, the rest in the `Drawer`.
 *   48–64rem (tablet) a narrow rail: icon over label, the secondary entries
 *                     under a divider, the account menu at the foot.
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
 * The account is not a destination here, and that is the one place this shell
 * parts company with the phone application. On the web it lives where every
 * site puts it: behind the avatar, in a `Menu`, at all three widths — plus the
 * `Drawer`, which stays the second way in on a phone. On a native application
 * an account tab is the convention, so `apps/mobile` keeps its fifth tab.
 *
 * Scansiona is still drawn larger and raised — the barcode is a first class way
 * in, not an item of a list — but it is now the third of four rather than the
 * middle of five, and the old argument for the middle slot («the odd count is
 * what puts it under the thumb») no longer holds. We accept the new position
 * for two reasons. A right thumb comes to rest just right of centre, which is
 * precisely where the third of four sits, so the slot it actually reaches is
 * the one Scansiona still holds. And what the bar gave up to get there was
 * «Profilo», which nobody looks for in a bottom bar: on the web the account is
 * the avatar at the top right, and a reader who wants it goes there first.
 * The row stays the same length in both states of the session — «I miei
 * prodotti» becomes «Accedi» — so Scansiona never moves under a different
 * thumb between one page and the next.
 */
import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  AppBar,
  Avatar,
  Button,
  Divider,
  Drawer,
  Icon,
  IconButton,
  Menu,
  TabBar,
  type IconName,
  type MenuItemSpec,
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
 * The four primary destinations, in the order they are read.
 *
 * Only the last slot depends on the session: «I miei prodotti» for whoever is
 * signed in, «Accedi» for whoever is not. A guest is never shown a destination
 * that would answer «accedi prima» — the entry is not drawn at all, and the way
 * in stands in its place. The other three, «Scansiona» third above all, never
 * move.
 *
 * «Accedi» is drawn with `login` and not with `user` because `user` is the
 * avatar's glyph up in the bar: the same drawing twice on one screen, once for
 * a destination and once for the account, reads as one thing seen twice.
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
];

/**
 * Where each account entry leads. `logout` is deliberately absent: it is an
 * action, not a place, and the lookup returning `undefined` is what tells the
 * handler so.
 */
const ACCOUNT_PATHS: Readonly<Record<string, string>> = {
  profile: paths.profile,
  pets: paths.pets,
  admin: paths.admin,
  login: paths.login,
  register: paths.register,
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

/** One or two letters for the avatar: the name itself is written next to it. */
const initialsOf = (displayName: string): string =>
  displayName
    .split(" ")
    .filter((part) => part.length > 0)
    .slice(0, 2)
    .map((part) => part.slice(0, 1).toUpperCase())
    .join("");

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
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, isAdmin, user } = useSession();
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
   * stays four entries long, so «Scansiona» never jumps sideways a frame after
   * the page has been drawn. Leaving the slot empty until the answer comes would
   * do exactly that.
   */
  const destinations = destinationsFor(isAuthenticated);
  const selectedKey = destinationOf(location.pathname, destinations);

  /**
   * The account, in one list used by the menu at every width and by the drawer
   * on a phone. A guest sees the two ways in and nothing else: «Profilo» and
   * «Amministrazione» are not drawn disabled, they are not drawn.
   *
   * «Amministrazione» used to sit among the secondary entries of the rail,
   * beside «Metodo di valutazione». It belongs here: whoever uses it looks for
   * it under their own name, not in a list of pages about the product.
   */
  const adminItems: readonly MenuItemSpec[] = isAdmin
    ? [{ key: "admin", label: it.nav.admin, icon: "settings" }]
    : [];
  const accountItems: readonly MenuItemSpec[] = isAuthenticated
    ? [
        { key: "profile", label: it.nav.profile, icon: "user" },
        { key: "pets", label: it.nav.pets, icon: "heart" },
        ...adminItems,
        {
          key: "logout",
          label: it.nav.logout,
          icon: "logout",
          isDestructive: true,
        },
      ]
    : [
        { key: "login", label: it.nav.login, icon: "login" },
        // Both ways in, side by side: with no private entry left to press, the
        // avatar menu is the only place a guest is offered an account.
        { key: "register", label: it.nav.register },
      ];

  const onAccountAction = (key: string): void => {
    if (key === "logout") {
      void logout();
      return;
    }
    const to = ACCOUNT_PATHS[key];
    if (to !== undefined) {
      void navigate(to);
    }
  };

  /**
   * The two controls that open the account menu — one in the bar of a phone,
   * one in the foot of the rail — and the rule they both obey.
   *
   * `Menu` has no name of its own: react-aria names the panel after the control
   * that opened it, so a trigger called «Account» would make the menu say
   * «Account» to a screen reader. Both triggers therefore carry the name of
   * whoever is reading, or «Accedi» for a guest. In the bar the circle is all
   * there is room for, so the name is an `aria-label` and the `Avatar` is left
   * without a `label` of its own, which marks it `aria-hidden` — the name is
   * said once, by the button. In the rail there is room for both, so the name
   * is written out beside the circle and the button needs no `aria-label`.
   * `Menu.test.tsx` reads the computed names rather than trusting this comment.
   */
  const barTrigger =
    isAuthenticated && user !== null ? (
      <Button
        variant="ghost"
        size="sm"
        isPending={isPending}
        aria-label={user.displayName}
      >
        <Avatar initials={initialsOf(user.displayName)} size="sm" />
      </Button>
    ) : (
      <IconButton label={it.nav.login} icon="user" size="sm" />
    );

  const railTrigger =
    isAuthenticated && user !== null ? (
      <Button variant="ghost" size="sm" isPending={isPending}>
        <Avatar initials={initialsOf(user.displayName)} size="sm" />
        {user.displayName}
      </Button>
    ) : (
      <Button variant="ghost" size="sm">
        {it.nav.login}
      </Button>
    );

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
            end={
              <Menu
                placement="bottom end"
                items={accountItems}
                onAction={onAccountAction}
                trigger={barTrigger}
              />
            }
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
            <Menu
              placement="top start"
              items={accountItems}
              onAction={onAccountAction}
              trigger={railTrigger}
            />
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

        {/* Phone only: the four destinations, thumb height, over the content. */}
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
            The drawer is the second way to the account on a phone, and it
            carries the same entries as the menu: whoever opens the hamburger
            instead of the avatar must not find a shorter list. «Esci» stays a
            button below, because it is the one entry that leads nowhere.
          */}
          <nav aria-label={it.app.moreNavigation}>
            <ul className="nvw-AppLayout-list">
              {methodEntry}
              {accountItems.map((item) => {
                const to = ACCOUNT_PATHS[item.key];
                return to === undefined ? null : (
                  <li key={item.key}>
                    <NavLink className="nvw-AppLayout-link" to={to}>
                      {item.label}
                    </NavLink>
                  </li>
                );
              })}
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
