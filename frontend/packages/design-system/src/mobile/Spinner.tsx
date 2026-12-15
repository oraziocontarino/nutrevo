/**
 * Spinner — an indeterminate "working" indicator.
 *
 * Platform note: the web twin is react-aria's indeterminate `ProgressBar`;
 * here it is `ActivityIndicator`, the platform's own, which already announces
 * itself as busy. `label` is the accessible name only — the drawing carries no
 * text, exactly as on the web.
 */
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { iconSizes } from "../tokens";
import { useTheme } from "./themeContext";
import type { Size } from "./types";

export type SpinnerProps = {
  /** The accessible name, e.g. "Caricamento in corso". */
  readonly label: string;
  readonly size?: Size;
};

const styles = StyleSheet.create({
  sm: { width: iconSizes.lg, height: iconSizes.lg },
  md: { width: iconSizes.xl, height: iconSizes.xl },
  lg: { width: iconSizes.xxl, height: iconSizes.xxl },
  root: { alignItems: "center", justifyContent: "center" },
});

const boxStyle = { sm: styles.sm, md: styles.md, lg: styles.lg } as const;

export function Spinner({ label, size = "md" }: SpinnerProps) {
  const theme = useTheme();

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      style={[styles.root, boxStyle[size]]}
    >
      <ActivityIndicator
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        size={size === "lg" ? "large" : "small"}
        color={theme.colors.accent}
      />
    </View>
  );
}
