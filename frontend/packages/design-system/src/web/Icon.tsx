/**
 * Icon — one of the closed set of glyphs in `tokens/iconPaths.ts`.
 *
 * It is a drawing, never a name: `aria-hidden` is always on and `focusable`
 * always off, so the control around it carries the accessible name. An icon on
 * its own that means something is `IconButton` with its mandatory `label`, or
 * an icon next to text.
 *
 * The colour is `currentColor` on purpose: an icon takes the colour of the text
 * it sits in, which is why no component has to pass it one.
 *
 * Platform note: the mobile twin draws the very same `d` strings through
 * `react-native-svg`, with the same props.
 */
import { ICON_VIEW_BOX, iconPaths, type IconName } from "../tokens";
import "./Icon.css";
import type { Size } from "./types";

export type { IconName };

/** `sm` 16, `md` 20, `lg` 24 — `iconSizes.md`, `lg` and `xl`. */
export type IconSize = Size;

export type IconProps = {
  readonly name: IconName;
  readonly size?: IconSize;
};

export function Icon({ name, size = "md" }: IconProps) {
  return (
    <svg
      className={`nv-Icon nv-Icon--${size}`}
      viewBox={`0 0 ${ICON_VIEW_BOX} ${ICON_VIEW_BOX}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {iconPaths[name].map((path) => (
        <path key={path} d={path} />
      ))}
    </svg>
  );
}
