/**
 * Tag — a removable chip (a dietary preference, a filter).
 *
 * Platform note: react-aria needs a `TagGroup` around a `Tag`; here the chip
 * stands on its own. Same props: omit `onRemove` and the chip cannot be
 * removed, and the remove button's accessible name is `removeLabel`.
 */
import { Pressable, StyleSheet, Text, View } from "react-native";
import { iconSizes, radii, spacing, typography } from "../tokens";
import { CrossIcon } from "./icons";
import { useTheme } from "./themeContext";
import { hitSlopFor } from "./touchTarget";

export type TagProps = {
  readonly label: string;
  /** Omit it and the chip cannot be removed. */
  readonly onRemove?: () => void;
  /** The accessible name of the remove button, e.g. "Rimuovi vegano". */
  readonly removeLabel?: string;
  readonly isDisabled?: boolean;
};

const styles = StyleSheet.create({
  root: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: spacing.xs,
    borderRadius: radii.pill,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    paddingVertical: spacing.xs,
  },
  label: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    lineHeight: typography.size.sm * typography.lineHeight.normal,
  },
  remove: {
    alignItems: "center",
    justifyContent: "center",
    width: iconSizes.lg,
    height: iconSizes.lg,
    borderRadius: radii.pill,
  },
});

export function Tag({ label, onRemove, removeLabel, isDisabled }: TagProps) {
  const theme = useTheme();
  const disabled = isDisabled === true;

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: theme.colors.surfaceSunken,
          borderWidth: theme.borderWidths.hairline,
          borderColor: theme.colors.border,
          opacity: disabled ? 0.5 : 1,
        },
      ]}
    >
      <Text style={[styles.label, { color: theme.colors.text }]}>{label}</Text>
      {onRemove === undefined ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled }}
          {...(removeLabel === undefined
            ? {}
            : { accessibilityLabel: removeLabel })}
          disabled={disabled}
          hitSlop={hitSlopFor(iconSizes.lg)}
          onPress={onRemove}
          style={({ pressed }) => [
            styles.remove,
            {
              backgroundColor: pressed ? theme.colors.border : "transparent",
            },
          ]}
        >
          <CrossIcon size={iconSizes.sm} color={theme.colors.textMuted} />
        </Pressable>
      )}
    </View>
  );
}
