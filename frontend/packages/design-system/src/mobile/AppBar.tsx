/**
 * AppBar — the bar across the top of a screen: three slots, nothing else.
 *
 * Platform note: the web twin reserves the notch with
 * `env(safe-area-inset-top)`. React Native has no `env()`, and `SafeAreaView`
 * is deprecated in 0.88, so the inset arrives as a number from the
 * application, which owns the safe-area provider. `isSticky` has no twin
 * either: there is no `position: sticky` here — a bar stays put by being
 * outside the `ScrollView`, which is the application's layout, not ours.
 * `title` is a node, so a screen that needs a heading passes its own `<Text>`.
 */
import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { spacing, typography } from "../tokens";
import { useTheme } from "./themeContext";

export type AppBarProps = {
  /** The leading slot: the back button, a logo. */
  readonly start?: ReactNode;
  /** The middle slot. A `string` is wrapped in `<Text>` for you. */
  readonly title?: ReactNode;
  /** The trailing slot: actions. */
  readonly end?: ReactNode;
  /**
   * Platform-only: `useSafeAreaInsets().top`, passed by the application.
   * Zero on a phone without a notch, which is also the default.
   */
  readonly safeAreaInset?: number;
};

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  slot: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  end: { justifyContent: "flex-end" },
  title: { flex: 1, minWidth: 0 },
  titleText: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.lg,
    fontWeight: "600",
    lineHeight: typography.size.lg * typography.lineHeight.tight,
  },
});

export function AppBar({ start, title, end, safeAreaInset = 0 }: AppBarProps) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.bar,
        {
          paddingTop: spacing.sm + safeAreaInset,
          backgroundColor: theme.colors.surfaceRaised,
          borderBottomWidth: theme.borderWidths.hairline,
          borderBottomColor: theme.colors.border,
        },
      ]}
    >
      <View style={styles.slot}>{start}</View>
      <View style={styles.title}>
        {typeof title === "string" ? (
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            style={[styles.titleText, { color: theme.colors.text }]}
          >
            {title}
          </Text>
        ) : (
          title
        )}
      </View>
      <View style={[styles.slot, styles.end]}>{end}</View>
    </View>
  );
}
