/**
 * IconButton — a button whose whole label is a drawing.
 *
 * `label` is required in the type, and `aria-label` is taken off the props it
 * accepts: an icon-only button with no accessible name is invisible to anyone
 * who cannot see it, and the point of this component is that writing one is
 * impossible rather than merely discouraged.
 *
 * Platform note: this is react-aria-components' `Button`, so it is `onPress`,
 * not `onClick`; the mobile twin has the same props on a `Pressable`.
 */
import {
  Button as AriaButton,
  type ButtonProps as AriaButtonProps,
} from "react-aria-components";
import "./IconButton.css";
import { Icon, type IconName } from "./Icon";
import type { Size } from "./types";

export type IconButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type IconButtonSize = Size;

export type IconButtonProps = Omit<
  AriaButtonProps,
  "className" | "style" | "children" | "aria-label" | "aria-labelledby"
> & {
  /** The accessible name, already translated. There is no way to omit it. */
  readonly label: string;
  readonly icon: IconName;
  readonly variant?: IconButtonVariant;
  readonly size?: IconButtonSize;
};

export function IconButton({
  label,
  icon,
  variant = "ghost",
  size = "md",
  ...props
}: IconButtonProps) {
  return (
    <AriaButton
      {...props}
      aria-label={label}
      className={`nv-IconButton nv-IconButton--${variant} nv-IconButton--${size}`}
    >
      <Icon name={icon} size={size} />
    </AriaButton>
  );
}
