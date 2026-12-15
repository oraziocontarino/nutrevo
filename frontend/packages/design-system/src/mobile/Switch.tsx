/**
 * Switch — an immediate on/off setting.
 *
 * Platform note: React Native's own `Switch` is the platform control, with the
 * platform's gesture and the platform's announcement; only its colours are
 * ours. The row around it is the label, pressable too, so the target is the
 * whole line and not just the track.
 *
 * The thumb position tells the state together with the track fill, not colour
 * alone — that part the platform already gets right.
 */
import { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Switch as RNSwitch,
  Text,
  View,
} from "react-native";
import { spacing, touchTargets, typography } from "../tokens";
import { useTheme } from "./themeContext";

export type SwitchProps = {
  readonly label: string;
  readonly isSelected?: boolean;
  readonly onChange?: (value: boolean) => void;
  readonly isDisabled?: boolean;
  /** Which side of the track the label sits on. */
  readonly labelPosition?: "start" | "end";
};

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: touchTargets.minimum,
  },
  reversed: { flexDirection: "row-reverse" },
  label: {
    flexShrink: 1,
    fontFamily: typography.family.sans,
    fontSize: typography.size.md,
    lineHeight: typography.size.md * typography.lineHeight.normal,
  },
});

export function Switch({
  label,
  isSelected,
  onChange,
  isDisabled = false,
  labelPosition = "end",
}: SwitchProps) {
  const theme = useTheme();
  const [uncontrolled, setUncontrolled] = useState(false);
  const checked = isSelected ?? uncontrolled;

  const toggle = (next: boolean): void => {
    if (isSelected === undefined) setUncontrolled(next);
    onChange?.(next);
  };

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, checked }}
      disabled={isDisabled}
      onPress={() => toggle(!checked)}
      style={[
        styles.row,
        labelPosition === "start" ? styles.reversed : null,
        isDisabled ? { opacity: 0.5 } : null,
      ]}
    >
      <View accessible={false} importantForAccessibility="no-hide-descendants">
        <RNSwitch
          value={checked}
          disabled={isDisabled}
          onValueChange={toggle}
          trackColor={{
            false: theme.colors.surfaceSunken,
            true: theme.colors.accent,
          }}
          thumbColor={theme.colors.surfaceRaised}
        />
      </View>
      <Text style={[styles.label, { color: theme.colors.text }]}>{label}</Text>
    </Pressable>
  );
}
