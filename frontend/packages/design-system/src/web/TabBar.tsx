/**
 * TabBar — the bar of primary destinations along the bottom of the screen.
 * On a phone this is the navigation; on the web it is the same five places
 * when the window is too narrow for a sidebar.
 *
 * It does not know how the application routes. react-router is not a dependency
 * of the design system and never will be, so a destination is rendered through
 * `renderItem`: the bar hands over the item, whether it is the current one, the
 * class that carries the whole look and the icon-over-label already laid out,
 * and the application wraps that in its own `NavLink`. Without `renderItem` the
 * bar falls back to a RAC `Link` when the item has an `href`, and to a RAC
 * `Button` calling `onSelect` when it has not.
 *
 * The current destination is marked with `aria-current="page"`, an indicator
 * bar and a heavier label — never by colour alone.
 *
 * Every target is at least `touchTargets.minimum` (44px) tall, and the bar
 * reserves `safe-area-inset-bottom` so the last row of labels is not under the
 * home indicator.
 *
 * Platform note: the mobile twin takes the same props, except that `renderItem`
 * receives a `style` instead of a `className` — React Native has no classes —
 * and the inset arrives as the `safeAreaInset` number.
 */
import type { ReactNode } from "react";
import { Button, Link } from "react-aria-components";
import "./TabBar.css";
import { Icon, type IconName } from "./Icon";

export type TabBarItem = {
  /** Stable key; matched against `selectedKey`. */
  readonly key: string;
  /** The visible label, already translated. */
  readonly label: string;
  readonly icon: IconName;
  /** Where it goes, when the application navigates by URL. */
  readonly href?: string;
};

/** What `renderItem` is given. Everything but the element is decided here. */
export type TabBarItemRenderProps = {
  readonly item: TabBarItem;
  readonly isSelected: boolean;
  /** Put this on your own element: it carries the whole look of a destination. */
  readonly className: string;
  /** The icon over the label, already laid out. Render it as the child. */
  readonly children: ReactNode;
};

export type TabBarProps = {
  /** The accessible name of the navigation, already translated. */
  readonly label: string;
  readonly items: readonly TabBarItem[];
  readonly selectedKey?: string;
  /** Called by the fallback rendering of an item that has no `href`. */
  readonly onSelect?: (key: string) => void;
  /** Render a destination yourself — with react-router's `NavLink`, say. */
  readonly renderItem?: (props: TabBarItemRenderProps) => ReactNode;
};

const itemClassName = (isSelected: boolean): string =>
  `nv-TabBar-link${isSelected ? " nv-TabBar-link--selected" : ""}`;

export function TabBar({
  label,
  items,
  selectedKey,
  onSelect,
  renderItem,
}: TabBarProps) {
  const defaultItem = ({
    item,
    isSelected,
    className,
    children,
  }: TabBarItemRenderProps): ReactNode => {
    const current = isSelected ? { "aria-current": "page" as const } : {};
    return item.href === undefined ? (
      <Button
        className={className}
        {...current}
        {...(onSelect === undefined
          ? {}
          : { onPress: () => onSelect(item.key) })}
      >
        {children}
      </Button>
    ) : (
      <Link className={className} href={item.href} {...current}>
        {children}
      </Link>
    );
  };

  const render = renderItem ?? defaultItem;

  return (
    <nav className="nv-TabBar" aria-label={label}>
      <ul className="nv-TabBar-list">
        {items.map((item) => {
          const isSelected = item.key === selectedKey;
          return (
            <li key={item.key} className="nv-TabBar-item">
              {render({
                item,
                isSelected,
                className: itemClassName(isSelected),
                children: (
                  <>
                    <span className="nv-TabBar-indicator" aria-hidden="true" />
                    <Icon name={item.icon} size="md" />
                    <span className="nv-TabBar-label">{item.label}</span>
                  </>
                ),
              })}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
