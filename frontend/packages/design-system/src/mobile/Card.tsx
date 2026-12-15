/**
 * Card — a raised surface that groups related content.
 *
 * Platform note: there are no landmarks in React Native, so `as` has nothing
 * to choose between `article`, `section` and `div`. The prop is kept, and
 * ignored, so the two platforms are written the same way; the elevation
 * arrives as `shadowElevation` (numbers), never as the CSS `shadows` strings.
 *
 * Not interactive: a card that acts wraps its own `Button`.
 */
import type { ReactNode } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { radii, shadowElevation, spacing } from "../tokens";
import { useTheme } from "./themeContext";
import type { Size } from "./types";

export type CardElevation = "none" | "sm" | "md" | "lg";

export type CardProps = {
  readonly children: ReactNode;
  /** Accepted for parity with the web twin; React Native has no landmarks. */
  readonly as?: "article" | "section" | "div";
  readonly padding?: Size;
  readonly elevation?: CardElevation;
};

const styles = StyleSheet.create({
  root: { borderRadius: radii.lg },
  paddingSm: { padding: spacing.sm },
  paddingMd: { padding: spacing.lg },
  paddingLg: { padding: spacing.xl },
});

const paddingStyle = {
  sm: styles.paddingSm,
  md: styles.paddingMd,
  lg: styles.paddingLg,
} as const;

const OPACITY: Readonly<Record<CardElevation, number>> = {
  none: 0,
  sm: 0.08,
  md: 0.12,
  lg: 0.16,
};

export function Card({
  children,
  padding = "md",
  elevation = "sm",
}: CardProps) {
  const theme = useTheme();
  const depth = shadowElevation[elevation];

  // iOS reads the four shadow properties, Android only `elevation`: the same
  // token feeds both, so the two platforms land on the same ladder.
  const lift = Platform.select({
    ios: {
      shadowColor: theme.colors.surfaceInverted,
      shadowOpacity: OPACITY[elevation],
      shadowRadius: depth * 2,
      shadowOffset: { width: 0, height: depth },
    },
    default: { elevation: depth },
  });

  return (
    <View
      style={[
        styles.root,
        paddingStyle[padding],
        { backgroundColor: theme.colors.surfaceRaised },
        lift,
      ]}
    >
      {children}
    </View>
  );
}
