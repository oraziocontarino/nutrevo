/**
 * FilterChip — a pill that is either on or off.
 *
 * The rule that matters survives the platform change: the selected state is
 * never told by colour alone. A selected chip grows a tick and a full border,
 * and carries `accessibilityState={{ selected: true }}`.
 *
 * Platform note: a `Pressable` instead of react-aria's `ToggleButton`, so
 * there is no hover and the pressed state is the `{ pressed }` render
 * argument. The props are the web ones.
 */
import { Pressable, StyleSheet, Text, View } from "react-native";
import { radii, spacing, touchTargets, typography } from "../tokens";
import { Icon } from "./Icon";
import { useTheme } from "./themeContext";

export type FilterChipProps = {
  /** The visible label, already translated. */
  readonly label: string;
  readonly isSelected: boolean;
  readonly onChange: (isSelected: boolean) => void;
  /** How many items the filter would leave. Shown after the label. */
  readonly count?: number;
  readonly isDisabled?: boolean;
};

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    minHeight: touchTargets.minimum,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
  },
  label: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    lineHeight: typography.size.sm * typography.lineHeight.tight,
  },
  count: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    fontVariant: ["tabular-nums"],
  },
  disabled: { opacity: 0.5 },
});

export function FilterChip({
  label,
  isSelected,
  onChange,
  count,
  isDisabled = false,
}: FilterChipProps) {
  const theme = useTheme();
  const tint = isSelected ? theme.colors.accent : theme.colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: isSelected, disabled: isDisabled }}
      disabled={isDisabled}
      onPress={() => onChange(!isSelected)}
      style={({ pressed }) => [
        styles.chip,
        {
          borderWidth: isSelected
            ? theme.borderWidths.thick
            : theme.borderWidths.hairline,
          borderColor: isSelected
            ? theme.colors.accent
            : theme.colors.borderStrong,
          backgroundColor:
            pressed || isSelected
              ? theme.colors.surfaceSunken
              : theme.colors.surfaceRaised,
        },
        isDisabled ? styles.disabled : null,
      ]}
    >
      {isSelected ? (
        <View accessible={false}>
          <Icon name="check" size="sm" color={tint} />
        </View>
      ) : null}
      <Text
        style={[
          styles.label,
          { color: tint, fontWeight: isSelected ? "600" : "500" },
        ]}
      >
        {label}
      </Text>
      {count === undefined ? null : (
        <Text
          style={[
            styles.count,
            { color: isSelected ? tint : theme.colors.textMuted },
          ]}
        >
          {count}
        </Text>
      )}
    </Pressable>
  );
}
