/**
 * Badge — a short, non-interactive status label.
 *
 * The tone is never told by colour alone: the label is the message and the
 * coloured tones carry a dot besides.
 */
import { StyleSheet, Text, View } from "react-native";
import { iconSizes, radii, spacing, typography } from "../tokens";
import { useTheme } from "./themeContext";
import type { Size } from "./types";

export type BadgeTone = "neutral" | "good" | "moderate" | "bad" | "accent";

export type BadgeProps = {
  readonly label: string;
  readonly tone?: BadgeTone;
  readonly size?: Size;
};

const styles = StyleSheet.create({
  root: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: spacing.xs,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
  dot: {
    width: iconSizes.xs,
    height: iconSizes.xs,
    borderRadius: radii.pill,
  },
  label: { fontFamily: typography.family.sans, fontWeight: "600" },
  sm: { fontSize: typography.size.xs },
  md: { fontSize: typography.size.sm },
  lg: { fontSize: typography.size.md },
});

const labelSize = { sm: styles.sm, md: styles.md, lg: styles.lg } as const;

export function Badge({ label, tone = "neutral", size = "md" }: BadgeProps) {
  const theme = useTheme();

  const dotColour: Record<BadgeTone, string> = {
    neutral: theme.colors.borderStrong,
    good: theme.colors.level.good,
    moderate: theme.colors.level.moderate,
    bad: theme.colors.level.bad,
    accent: theme.colors.accent,
  };

  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={label}
      style={[styles.root, { backgroundColor: theme.colors.surfaceSunken }]}
    >
      <View
        accessible={false}
        style={[styles.dot, { backgroundColor: dotColour[tone] }]}
      />
      <Text
        style={[styles.label, labelSize[size], { color: theme.colors.text }]}
      >
        {label}
      </Text>
    </View>
  );
}
