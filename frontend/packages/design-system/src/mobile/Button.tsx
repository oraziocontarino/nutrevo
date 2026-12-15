/**
 * Button — the model every other component in `mobile/` follows.
 *
 * Platform notes:
 *   - `Pressable` instead of react-aria-components' `Button`. The prop is still
 *     `onPress`, so `<Button variant="primary" isDisabled onPress={…}>` reads
 *     the same on both sides.
 *   - there is no `[data-hovered]` twin: a touch screen has no pointer. The
 *     pressed state arrives as the `{ pressed }` render argument instead of as
 *     an attribute selector.
 *   - a bare string inside a `View` crashes React Native, so a `string` child
 *     is wrapped in `<Text>` here. Any other node is rendered as it is.
 *
 * The three rules this file establishes:
 *   1. geometry (spacing, radii, control sizes) goes into `StyleSheet.create`;
 *   2. colours come from `useTheme()` and are applied inline — never a literal;
 *   3. the press area is at least `touchTargets.minimum` on every side.
 */
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { controlSizes, radii, spacing, typography } from "../tokens";
import { useTheme } from "./themeContext";
import { hitSlopFor } from "./touchTarget";
import type { Size } from "./types";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = Size;

export type ButtonProps = {
  /** The visual weight of the action. */
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  /**
   * While pending the button stops responding to presses and announces itself
   * as busy. The label of the pending state is the caller's business: pass it
   * as children.
   */
  readonly isPending?: boolean;
  readonly isDisabled?: boolean;
  readonly onPress?: () => void;
  /**
   * The accessible name, when it is not the visible text.
   *
   * `Pressable` reads its children aloud, so by default a button says what it
   * shows — which is right until the two have to differ: «Filtri» drawn next to
   * a badge that says «3» has to be announced «Filtri, 3 filtri attivi», or the
   * number is read as a bare digit that means nothing. Spelled `aria-label`
   * because that is what the web twin is given, and the two sides of this
   * package carry the same prop names; React Native wants
   * `accessibilityLabel`, and the translation happens here, once.
   */
  readonly "aria-label"?: string;
  /** The label. A `string` is wrapped in `<Text>` for you. */
  readonly children: ReactNode;
};

const styles = StyleSheet.create({
  base: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
  },
  sm: { minHeight: controlSizes.sm },
  md: { minHeight: controlSizes.md },
  lg: { minHeight: controlSizes.lg },
  labelSm: { fontSize: typography.size.sm },
  labelMd: { fontSize: typography.size.md },
  labelLg: { fontSize: typography.size.md },
  label: {
    fontFamily: typography.family.sans,
    fontWeight: "600",
    lineHeight: typography.size.md * typography.lineHeight.tight,
    textAlign: "center",
  },
  disabled: { opacity: 0.5 },
});

const sizeStyle = { sm: styles.sm, md: styles.md, lg: styles.lg } as const;
const labelSizeStyle = {
  sm: styles.labelSm,
  md: styles.labelMd,
  lg: styles.labelLg,
} as const;

export function Button({
  variant = "primary",
  size = "md",
  isPending = false,
  isDisabled = false,
  onPress,
  "aria-label": accessibleName,
  children,
}: ButtonProps) {
  const theme = useTheme();
  const isInert = isDisabled || isPending;

  const background: Record<ButtonVariant, readonly [string, string]> = {
    primary: [theme.colors.accent, theme.colors.accentPressed],
    secondary: [theme.colors.surfaceRaised, theme.colors.surfaceSunken],
    ghost: ["transparent", theme.colors.surfaceSunken],
    danger: [theme.colors.danger, theme.colors.dangerPressed],
  };
  const foreground: Record<ButtonVariant, string> = {
    primary: theme.colors.textInverted,
    secondary: theme.colors.text,
    ghost: theme.colors.accent,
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
    isInert ? styles.disabled : null,
  ];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isInert, busy: isPending }}
      {...(accessibleName === undefined
        ? {}
        : { accessibilityLabel: accessibleName })}
      disabled={isInert}
      hitSlop={hitSlopFor(theme.controlSizes[size])}
      style={({ pressed }) => surface(pressed)}
      {...(onPress === undefined ? {} : { onPress })}
    >
      {isPending ? (
        <View accessible={false}>
          <ActivityIndicator
            size="small"
            color={foreground[variant]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          />
        </View>
      ) : null}
      {typeof children === "string" ? (
        <Text
          style={[
            styles.label,
            labelSizeStyle[size],
            { color: foreground[variant] },
          ]}
        >
          {children}
        </Text>
      ) : (
        children
      )}
    </Pressable>
  );
}
