/**
 * Skeleton — a placeholder shaped like the content that is loading.
 *
 * One region named by `label` and announced as busy; the grey shapes are
 * decorative. There is no pulse here: an animation that never ends keeps the
 * bridge awake on a phone, and the web twin stops it under reduced motion
 * anyway.
 */
import { StyleSheet, View } from "react-native";
import { radii, spacing, typography } from "../tokens";
import { useTheme } from "./themeContext";

export type SkeletonProps = {
  readonly shape?: "text" | "block" | "circle";
  /** Number of lines, for `shape="text"` only. */
  readonly lines?: number;
  /** The accessible name, e.g. "Caricamento del contenuto". */
  readonly label: string;
};

const CIRCLE = spacing.xxl;

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  text: {
    height: typography.size.md * typography.lineHeight.normal,
    borderRadius: radii.sm,
  },
  block: { height: spacing.xxxl * 2, borderRadius: radii.lg },
  circle: { width: CIRCLE, height: CIRCLE, borderRadius: radii.pill },
});

const shapeStyle = {
  text: styles.text,
  block: styles.block,
  circle: styles.circle,
} as const;

export function Skeleton({ shape = "text", lines = 1, label }: SkeletonProps) {
  const theme = useTheme();
  const count = shape === "text" ? Math.max(1, Math.floor(lines)) : 1;

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      style={styles.root}
    >
      {Array.from({ length: count }, (_unused, index) => (
        <View
          key={index}
          accessible={false}
          style={[
            shapeStyle[shape],
            { backgroundColor: theme.colors.surfaceSunken },
          ]}
        />
      ))}
    </View>
  );
}
