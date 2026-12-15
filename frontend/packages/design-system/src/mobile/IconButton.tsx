/**
 * IconButton — a button whose whole label is a drawing.
 *
 * `label` is required in the type: an icon-only button with no accessible name
 * is invisible to anyone who cannot see it, and the point of this component is
 * that writing one is impossible rather than merely discouraged.
 *
 * Platform note: a `Pressable` instead of react-aria-components' `Button`, the
 * pressed state as the `{ pressed }` render argument instead of an attribute,
 * and no hover — a touch screen has no pointer. The props are the web ones.
 */
import {
  Pressable,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { controlSizes, radii } from "../tokens";
import { Icon, type IconName } from "./Icon";
import { useTheme } from "./themeContext";
import { hitSlopFor } from "./touchTarget";
import type { Size } from "./types";

export type IconButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type IconButtonSize = Size;

export type IconButtonProps = {
  /** The accessible name, already translated. There is no way to omit it. */
  readonly label: string;
  readonly icon: IconName;
  readonly variant?: IconButtonVariant;
  readonly size?: IconButtonSize;
  readonly isDisabled?: boolean;
  readonly onPress?: () => void;
};

const styles = StyleSheet.create({
  base: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radii.md,
  },
  sm: { width: controlSizes.sm, height: controlSizes.sm },
  md: { width: controlSizes.md, height: controlSizes.md },
  lg: { width: controlSizes.lg, height: controlSizes.lg },
  disabled: { opacity: 0.5 },
});

const sizeStyle = { sm: styles.sm, md: styles.md, lg: styles.lg } as const;

export function IconButton({
  label,
  icon,
  variant = "ghost",
  size = "md",
  isDisabled = false,
  onPress,
}: IconButtonProps) {
  const theme = useTheme();

  const background: Record<IconButtonVariant, readonly [string, string]> = {
    primary: [theme.colors.accent, theme.colors.accentPressed],
    secondary: [theme.colors.surfaceRaised, theme.colors.surfaceSunken],
    ghost: ["transparent", theme.colors.surfaceSunken],
    danger: [theme.colors.danger, theme.colors.dangerPressed],
  };
  const foreground: Record<IconButtonVariant, string> = {
    primary: theme.colors.textInverted,
    secondary: theme.colors.text,
    ghost: theme.colors.text,
    danger: theme.colors.textInverted,
  };

  const [resting, pressedColour] = background[variant];
  const border =
    variant === "secondary"
      ? {
          borderWidth: theme.borderWidths.hairline,
          borderColor: theme.colors.borderStrong,
        }
      : null;

  const surface = (pressed: boolean): StyleProp<ViewStyle> => [
    styles.base,
    sizeStyle[size],
    border,
    { backgroundColor: pressed ? pressedColour : resting },
    isDisabled ? styles.disabled : null,
  ];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      hitSlop={hitSlopFor(theme.controlSizes[size])}
      style={({ pressed }) => surface(pressed)}
      {...(onPress === undefined ? {} : { onPress })}
    >
      <Icon name={icon} size={size} color={foreground[variant]} />
    </Pressable>
  );
}
