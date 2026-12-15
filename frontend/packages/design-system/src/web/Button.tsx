/**
 * Button — the model every other component in `web/` follows.
 *
 * Platform note: this is react-aria-components' `Button`, so it is `onPress`,
 * not `onClick`. The mobile twin has the same name and the same props on a
 * `Pressable`; `[data-hovered]` simply never happens there.
 *
 * The three rules this file establishes:
 *   1. the behaviour comes from RAC, only the style is ours;
 *   2. the class is `nv-Button`, the variants are `nv-Button--primary` and
 *      `nv-Button--md`: a modifier per axis, never one class per combination;
 *   3. states are read from RAC's attributes — `[data-focus-visible]`,
 *      `[data-pressed]`, `[data-disabled]`, `[data-pending]`. Never `:focus`.
 */
import {
  Button as AriaButton,
  type ButtonProps as AriaButtonProps,
} from "react-aria-components";
import "./Button.css";
import { type Size } from "./types";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = Size;

export type ButtonProps = Omit<AriaButtonProps, "className" | "style"> & {
  /** The visual weight of the action. */
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  /**
   * While pending the button stays focusable, stops responding to presses and
   * announces itself as busy — RAC does all three. The label of the pending
   * state is the caller's business: pass it as children.
   */
  readonly isPending?: boolean;
};

export function Button({
  variant = "primary",
  size = "md",
  ...props
}: ButtonProps) {
  return (
    <AriaButton
      {...props}
      className={`nv-Button nv-Button--${variant} nv-Button--${size}`}
    />
  );
}
