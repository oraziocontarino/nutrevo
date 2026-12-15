/**
 * SearchField — a search input with a clear button.
 *
 * Platform note: react-aria's `SearchField` gives Enter-to-submit and
 * Escape-to-clear for free; here Enter is `onSubmitEditing` and there is no
 * Escape on a phone, so the clear button is the only way out — which is why it
 * is always drawn once there is something to clear, with `clearLabel` as its
 * accessible name and a press area of at least 44 points.
 */
import { useState } from "react";
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { iconSizes, radii, spacing } from "../tokens";
import { fieldStyles } from "./fieldStyles";
import { CrossIcon } from "./icons";
import { FormField } from "./FormField";
import { useTheme } from "./themeContext";
import { hitSlopFor } from "./touchTarget";

export type SearchFieldProps = {
  readonly label: string;
  readonly value?: string;
  readonly onChange?: (value: string) => void;
  readonly onSubmit?: (value: string) => void;
  readonly onClear?: () => void;
  readonly placeholder?: string;
  readonly description?: string;
  readonly isDisabled?: boolean;
  /** The accessible name of the clear button, e.g. "Cancella la ricerca". */
  readonly clearLabel: string;
};

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  input: { flex: 1 },
  clear: {
    position: "absolute",
    right: spacing.sm,
    alignItems: "center",
    justifyContent: "center",
    width: iconSizes.xl,
    height: iconSizes.xl,
    borderRadius: radii.pill,
  },
});

export function SearchField({
  label,
  value,
  onChange,
  onSubmit,
  onClear,
  placeholder,
  description,
  isDisabled = false,
  clearLabel,
}: SearchFieldProps) {
  const theme = useTheme();
  const [uncontrolled, setUncontrolled] = useState("");
  const text = value ?? uncontrolled;

  const change = (next: string): void => {
    if (value === undefined) setUncontrolled(next);
    onChange?.(next);
  };

  const extra: TextInputProps = {
    ...(placeholder === undefined ? {} : { placeholder }),
    ...(description === undefined ? {} : { accessibilityHint: description }),
    ...(onSubmit === undefined
      ? {}
      : { onSubmitEditing: () => onSubmit(text) }),
  };

  return (
    <FormField
      label={label}
      {...(description === undefined ? {} : { description })}
    >
      <View style={styles.row}>
        <TextInput
          {...extra}
          accessibilityLabel={label}
          accessibilityState={{ disabled: isDisabled }}
          editable={!isDisabled}
          value={text}
          onChangeText={change}
          returnKeyType="search"
          placeholderTextColor={theme.colors.textMuted}
          style={[
            fieldStyles.control,
            styles.input,
            {
              paddingRight: spacing.xxl,
              backgroundColor: theme.colors.surfaceRaised,
              borderWidth: theme.borderWidths.hairline,
              borderColor: theme.colors.borderStrong,
              color: theme.colors.text,
              opacity: isDisabled ? 0.5 : 1,
            },
          ]}
        />
        {text.length === 0 ? null : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={clearLabel}
            accessibilityState={{ disabled: isDisabled }}
            disabled={isDisabled}
            hitSlop={hitSlopFor(iconSizes.xl)}
            onPress={() => {
              change("");
              onClear?.();
            }}
            style={({ pressed }) => [
              styles.clear,
              {
                backgroundColor: pressed
                  ? theme.colors.surfaceSunken
                  : "transparent",
              },
            ]}
          >
            <CrossIcon size={iconSizes.md} color={theme.colors.textMuted} />
          </Pressable>
        )}
      </View>
    </FormField>
  );
}
