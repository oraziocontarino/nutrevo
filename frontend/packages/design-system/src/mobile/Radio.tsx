/**
 * Radio — one option of a `RadioGroup`.
 *
 * The selected dot is a shape inside the ring, so the state is not told by
 * colour alone. Outside a `RadioGroup` the control still renders and still
 * announces itself; it simply never becomes selected, which is the same thing
 * the web twin does.
 */
import { StyleSheet, Text, View, Pressable } from "react-native";
import { iconSizes, radii, spacing, typography } from "../tokens";
import { useRadioGroup } from "./radioGroupContext";
import { useTheme } from "./themeContext";
import { hitSlopFor } from "./touchTarget";

export type RadioProps = {
  readonly value: string;
  readonly label: string;
  readonly isDisabled?: boolean;
};

const RING = iconSizes.lg;

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  ring: {
    width: RING,
    height: RING,
    borderRadius: radii.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    width: iconSizes.sm,
    height: iconSizes.sm,
    borderRadius: radii.pill,
  },
  label: {
    flexShrink: 1,
    fontFamily: typography.family.sans,
    fontSize: typography.size.md,
    lineHeight: typography.size.md * typography.lineHeight.normal,
  },
});

export function Radio({ value, label, isDisabled = false }: RadioProps) {
  const theme = useTheme();
  const group = useRadioGroup();
  const isSelected = group?.value === value;
  const disabled = isDisabled || group?.isDisabled === true;

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ disabled, checked: isSelected }}
      disabled={disabled}
      hitSlop={hitSlopFor(RING)}
      onPress={() => group?.select(value)}
      style={[styles.row, disabled ? { opacity: 0.5 } : null]}
    >
      <View
        style={[
          styles.ring,
          {
            borderWidth: theme.borderWidths.thick,
            borderColor: isSelected
              ? theme.colors.accent
              : theme.colors.borderStrong,
            backgroundColor: theme.colors.surfaceRaised,
          },
        ]}
      >
        {isSelected ? (
          <View
            style={[styles.dot, { backgroundColor: theme.colors.accent }]}
          />
        ) : null}
      </View>
      <Text style={[styles.label, { color: theme.colors.text }]}>{label}</Text>
    </Pressable>
  );
}
