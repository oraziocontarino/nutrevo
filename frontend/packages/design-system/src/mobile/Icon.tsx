/**
 * Icon — one of the closed set of glyphs in `tokens/iconPaths.ts`, drawn with
 * `react-native-svg` from the very same `d` strings the web uses.
 *
 * Platform note: React Native has no `currentColor` and no inheritance of
 * colour, so this twin takes a `color` prop where the web one simply inherits
 * from the text around it. It defaults to the body colour of the active theme;
 * `IconButton`, `TabBar` and `FilterChip` pass their own.
 *
 * A glyph is a drawing and is never read out: `accessible={false}` is always
 * on, and the control around it carries the name.
 */
import Svg, { Path } from "react-native-svg";
import { ICON_VIEW_BOX, iconPaths, iconSizes, type IconName } from "../tokens";
import { useTheme } from "./themeContext";
import type { Size } from "./types";

export type { IconName };

/** `sm` 16, `md` 20, `lg` 24 — `iconSizes.md`, `lg` and `xl`. */
export type IconSize = Size;

export type IconProps = {
  readonly name: IconName;
  readonly size?: IconSize;
  /** Platform-only: the web twin inherits the colour, React Native cannot. */
  readonly color?: string;
};

const SIDE: Readonly<Record<IconSize, number>> = {
  sm: iconSizes.md,
  md: iconSizes.lg,
  lg: iconSizes.xl,
};

export function Icon({ name, size = "md", color }: IconProps) {
  const theme = useTheme();
  const side = SIDE[size];
  return (
    <Svg
      accessible={false}
      width={side}
      height={side}
      viewBox={`0 0 ${ICON_VIEW_BOX} ${ICON_VIEW_BOX}`}
      fill="none"
    >
      {iconPaths[name].map((path) => (
        <Path
          key={path}
          d={path}
          stroke={color ?? theme.colors.text}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}
