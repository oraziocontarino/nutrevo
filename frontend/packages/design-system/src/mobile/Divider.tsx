/**
 * Divider — a hairline between two groups.
 *
 * Platform note: the web twin is react-aria's `Separator`, which carries
 * `role="separator"`. React Native has no such role that adds anything, so
 * this is a plain `View` marked `accessible={false}`: the grouping it draws is
 * already told by the headings around it. Same props.
 */
import { StyleSheet, View } from "react-native";
import { borderWidths, iconSizes } from "../tokens";
import { useTheme } from "./themeContext";

export type DividerOrientation = "horizontal" | "vertical";

export type DividerProps = {
  readonly orientation?: DividerOrientation;
};

const styles = StyleSheet.create({
  horizontal: { width: "100%", height: borderWidths.hairline },
  vertical: {
    width: borderWidths.hairline,
    alignSelf: "stretch",
    // A rule between two controls should not be taller than they are.
    minHeight: iconSizes.lg,
  },
});

export function Divider({ orientation = "horizontal" }: DividerProps) {
  const theme = useTheme();
  return (
    <View
      accessible={false}
      style={[
        orientation === "horizontal" ? styles.horizontal : styles.vertical,
        { backgroundColor: theme.colors.border },
      ]}
    />
  );
}
