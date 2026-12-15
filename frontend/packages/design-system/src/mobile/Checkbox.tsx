/**
 * Checkbox — a boolean choice, with an optional indeterminate state.
 *
 * Platform note: react-aria's `Checkbox` is a `<label>`, so label and
 * description belong to the accessible name for free. Here the whole row is
 * one `Pressable` with `accessibilityRole="checkbox"`; the name is the label,
 * the description is the hint, and the state travels in `accessibilityState`
 * (`checked: "mixed"` for indeterminate), not in the colour.
 *
 * The mark is a drawing and the state is also told by shape — tick, dash —
 * never by colour alone. The box is 20 points wide, so the press area is grown
 * to the 44 the finger needs.
 */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { iconSizes, radii, spacing, typography } from "../tokens";
import { DashIcon, TickIcon } from "./icons";
import { useTheme } from "./themeContext";
import { hitSlopFor } from "./touchTarget";

export type CheckboxProps = {
  readonly label: string;
  readonly isSelected?: boolean;
  readonly defaultSelected?: boolean;
  readonly onChange?: (value: boolean) => void;
  readonly isIndeterminate?: boolean;
  readonly isDisabled?: boolean;
  readonly isInvalid?: boolean;
  readonly description?: string;
};

const BOX = iconSizes.lg;

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  box: {
    width: BOX,
    height: BOX,
    borderRadius: radii.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { flexShrink: 1, gap: spacing.xxs },
  label: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.md,
    lineHeight: typography.size.md * typography.lineHeight.normal,
  },
  description: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.xs,
    lineHeight: typography.size.xs * typography.lineHeight.normal,
  },
});

export function Checkbox({
  label,
  isSelected,
  defaultSelected = false,
  onChange,
  isIndeterminate = false,
  isDisabled = false,
  isInvalid = false,
  description,
}: CheckboxProps) {
  const theme = useTheme();
  const [uncontrolled, setUncontrolled] = useState(defaultSelected);
  const checked = isSelected ?? uncontrolled;

  const toggle = (): void => {
    const next = !checked;
    if (isSelected === undefined) setUncontrolled(next);
    onChange?.(next);
  };

  const filled = isIndeterminate || checked;

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{
        disabled: isDisabled,
        checked: isIndeterminate ? "mixed" : checked,
      }}
      {...(description === undefined ? {} : { accessibilityHint: description })}
      aria-invalid={isInvalid}
      disabled={isDisabled}
      hitSlop={hitSlopFor(BOX)}
      onPress={toggle}
      style={[styles.row, isDisabled ? { opacity: 0.5 } : null]}
    >
      <View
        style={[
          styles.box,
          {
            backgroundColor: filled
              ? theme.colors.accent
              : theme.colors.surfaceRaised,
            borderWidth: theme.borderWidths.thick,
            borderColor: isInvalid
              ? theme.colors.danger
              : filled
                ? theme.colors.accent
                : theme.colors.borderStrong,
          },
        ]}
      >
        {isIndeterminate ? (
          <DashIcon size={BOX} color={theme.colors.textInverted} />
        ) : checked ? (
          <TickIcon size={BOX} color={theme.colors.textInverted} />
        ) : null}
      </View>
      <View style={styles.text}>
        <Text style={[styles.label, { color: theme.colors.text }]}>
          {label}
        </Text>
        {description === undefined ? null : (
          <Text style={[styles.description, { color: theme.colors.textMuted }]}>
            {description}
          </Text>
        )}
      </View>
    </Pressable>
  );
}
