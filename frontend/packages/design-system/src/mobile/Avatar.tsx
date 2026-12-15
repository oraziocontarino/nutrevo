/**
 * Avatar — the initials of a name in a circle.
 *
 * The initials arrive ready: deciding that "Orazio Contarino" becomes "OC" is
 * the application's business, not the design system's.
 *
 * `label` decides whether the circle is read out, exactly as on the web: left
 * out, next to the name written in full, it is hidden from the screen reader;
 * standing alone, it is announced as an image with that name.
 */
import { StyleSheet, Text, View } from "react-native";
import { controlSizes, radii, typography } from "../tokens";
import { useTheme } from "./themeContext";
import type { Size } from "./types";

export type AvatarProps = {
  /** One to three characters, already shortened by the application. */
  readonly initials: string;
  /**
   * The accessible name. Leave it out when the name is written next to the
   * circle: the circle then disappears from the screen reader, as it should.
   */
  readonly label?: string;
  readonly size?: Size;
};

const styles = StyleSheet.create({
  circle: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radii.pill,
  },
  sm: { width: controlSizes.sm, height: controlSizes.sm },
  md: { width: controlSizes.md, height: controlSizes.md },
  lg: { width: controlSizes.lg, height: controlSizes.lg },
  initials: {
    fontFamily: typography.family.sans,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  textSm: { fontSize: typography.size.xs },
  textMd: { fontSize: typography.size.sm },
  textLg: { fontSize: typography.size.md },
});

const circleStyle = { sm: styles.sm, md: styles.md, lg: styles.lg } as const;
const textStyle = {
  sm: styles.textSm,
  md: styles.textMd,
  lg: styles.textLg,
} as const;

export function Avatar({ initials, label, size = "md" }: AvatarProps) {
  const theme = useTheme();
  const named =
    label === undefined
      ? { accessible: false as const }
      : {
          accessible: true as const,
          accessibilityRole: "image" as const,
          accessibilityLabel: label,
        };

  return (
    <View
      {...named}
      style={[
        styles.circle,
        circleStyle[size],
        { backgroundColor: theme.colors.surfaceSunken },
      ]}
    >
      <Text
        style={[styles.initials, textStyle[size], { color: theme.colors.text }]}
      >
        {initials}
      </Text>
    </View>
  );
}
