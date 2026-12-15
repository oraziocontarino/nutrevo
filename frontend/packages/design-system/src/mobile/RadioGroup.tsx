/**
 * RadioGroup — one choice among a few. Compose with `Radio` children.
 *
 * Platform note: there is no arrow-key navigation to own on a touch screen, so
 * what react-aria's `RadioGroup` gives — the single tab stop, the roving focus
 * — has no twin. What stays is the group's accessible name and role, and the
 * selected value passed down by context.
 */
import { useMemo, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { spacing } from "../tokens";
import { FormField } from "./FormField";
import { RadioGroupContext, type RadioGroupState } from "./radioGroupContext";

export type RadioGroupProps = {
  readonly label: string;
  readonly value?: string;
  readonly onChange?: (value: string) => void;
  readonly orientation?: "vertical" | "horizontal";
  readonly description?: string;
  readonly errorMessage?: string;
  readonly isRequired?: boolean;
  readonly isDisabled?: boolean;
  /** The `Radio` elements. */
  readonly children: ReactNode;
};

const styles = StyleSheet.create({
  vertical: { gap: spacing.sm },
  horizontal: { flexDirection: "row", flexWrap: "wrap", gap: spacing.lg },
});

export function RadioGroup({
  label,
  value,
  onChange,
  orientation = "vertical",
  description,
  errorMessage,
  isRequired = false,
  isDisabled = false,
  children,
}: RadioGroupProps) {
  const [uncontrolled, setUncontrolled] = useState<string | undefined>(
    undefined,
  );
  const selected = value ?? uncontrolled;

  const state: RadioGroupState = useMemo(
    () => ({
      value: selected,
      isDisabled,
      select: (next: string) => {
        if (value === undefined) setUncontrolled(next);
        onChange?.(next);
      },
    }),
    [selected, isDisabled, value, onChange],
  );

  return (
    <FormField
      label={label}
      {...(description === undefined ? {} : { description })}
      {...(errorMessage === undefined ? {} : { errorMessage })}
    >
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        accessibilityState={{ disabled: isDisabled }}
        aria-required={isRequired}
        style={
          orientation === "horizontal" ? styles.horizontal : styles.vertical
        }
      >
        <RadioGroupContext value={state}>{children}</RadioGroupContext>
      </View>
    </FormField>
  );
}
