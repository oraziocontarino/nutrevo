/**
 * AppBar — the bar across the top of a screen: three slots, nothing else.
 *
 * `start` is where the drawer button goes on a narrow screen, `end` where the
 * account menu or the theme switch goes, `title` what sits between them. The
 * bar knows none of them: it lays them out.
 *
 * It sticks to the top (`position: sticky`) and reserves `safe-area-inset-top`,
 * so on a phone with a notch the content starts below the notch instead of
 * under it.
 *
 * `title` is a node and not a string on purpose: when the bar carries the
 * heading of the page the application passes its own `<h1>`, because only the
 * application knows the heading level the page needs.
 *
 * Platform note: the mobile twin has the same three slots, and takes the top
 * inset as a `safeAreaInset` number instead of reading `env()`.
 */
import type { ReactNode } from "react";
import "./AppBar.css";

export type AppBarProps = {
  /** The leading slot: the drawer button, a back button, a logo. */
  readonly start?: ReactNode;
  /** The middle slot. Pass an `<h1>` when this is the heading of the page. */
  readonly title?: ReactNode;
  /** The trailing slot: account menu, theme switch, actions. */
  readonly end?: ReactNode;
  /** Sticks to the top of the scroll container. On by default. */
  readonly isSticky?: boolean;
};

export function AppBar({ start, title, end, isSticky = true }: AppBarProps) {
  return (
    <header className={`nv-AppBar${isSticky ? " nv-AppBar--sticky" : ""}`}>
      <div className="nv-AppBar-slot nv-AppBar-start">{start}</div>
      <div className="nv-AppBar-title">{title}</div>
      <div className="nv-AppBar-slot nv-AppBar-end">{end}</div>
    </header>
  );
}
