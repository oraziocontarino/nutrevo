/**
 * Menu — the dropdown of RAC's `MenuTrigger` + `Popover` + `Menu` + `MenuItem`.
 * It is what the account button opens on a desktop.
 *
 * Typing to jump to an entry, the arrow keys, Escape, the click outside, the
 * placement that flips when the window edge is near and the return of focus to
 * the trigger all come from the library.
 *
 * `trigger` has to be a RAC `Button` — `Button` or `IconButton` from this
 * package both are — because `MenuTrigger` hands it `aria-haspopup` and
 * `aria-expanded` through context. A plain `<button>` renders but says nothing.
 *
 * **The menu takes its accessible name from the trigger, and there is no prop
 * to change that.** `MenuTrigger` writes an `aria-labelledby` pointing at the
 * control that opened the panel, and ARIA gives `aria-labelledby` precedence
 * over `aria-label`: a `label` prop here would be written into the DOM and then
 * ignored, which is exactly what it used to do — the account menu called itself
 * «Account» in the source and «Accedi» to a screen reader. Rather than fight
 * the library to impose a second name, the rule is stated: whatever you pass as
 * `trigger` must carry a name worth hearing, because it names the menu too.
 * That is also the better name — it is the one the reader just pressed.
 * Asserted in `Menu.test.tsx`.
 *
 * Platform note: there is no mobile twin, on purpose. A dropdown anchored to a
 * point is a pointer idea; on a phone the same choices are a `Sheet`, which is
 * reachable with a thumb. See `mobile/parity.test.ts`.
 */
import type { ReactNode } from "react";
import {
  Menu as AriaMenu,
  MenuItem,
  MenuTrigger,
  Popover,
} from "react-aria-components";
import "./Menu.css";
import { Icon, type IconName } from "./Icon";

/** Where the panel opens, when there is room. RAC flips it when there is not. */
export type MenuPlacement =
  "bottom start" | "bottom end" | "top start" | "top end";

export type MenuItemSpec = {
  /** Stable key, handed back to `onAction`. */
  readonly key: string;
  /** The visible label, already translated. */
  readonly label: string;
  readonly icon?: IconName;
  /** Signing out, deleting: drawn in the danger colour *and* given the icon. */
  readonly isDestructive?: boolean;
  readonly isDisabled?: boolean;
};

export type MenuProps = {
  /**
   * The control that opens it: a RAC button, i.e. `Button` or `IconButton`.
   * It names the menu as well as itself — see the note at the top of the file.
   */
  readonly trigger: ReactNode;
  readonly items: readonly MenuItemSpec[];
  readonly onAction: (key: string) => void;
  readonly placement?: MenuPlacement;
};

export function Menu({
  trigger,
  items,
  onAction,
  placement = "bottom end",
}: MenuProps) {
  return (
    <MenuTrigger>
      {trigger}
      <Popover className="nv-Menu-popover" placement={placement}>
        <AriaMenu className="nv-Menu" onAction={(key) => onAction(String(key))}>
          {items.map((item) => (
            <MenuItem
              key={item.key}
              id={item.key}
              className={`nv-Menu-item${item.isDestructive === true ? " nv-Menu-item--destructive" : ""}`}
              isDisabled={item.isDisabled ?? false}
            >
              {item.icon === undefined ? null : (
                <Icon name={item.icon} size="sm" />
              )}
              <span className="nv-Menu-label">{item.label}</span>
            </MenuItem>
          ))}
        </AriaMenu>
      </Popover>
    </MenuTrigger>
  );
}
