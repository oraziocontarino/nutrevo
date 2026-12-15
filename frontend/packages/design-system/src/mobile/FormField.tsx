/**
 * FormField — label, description, error, required marker. Every field reuses it.
 *
 * Platform note: there is no react-aria field context here, so nothing is wired
 * by id. The layout is this component's job; naming the control is the control's
 * job — `TextField`, `Select` and friends pass `accessibilityLabel`,
 * `accessibilityHint` and `accessibilityState={{ invalid }}` to the element the
 * user actually focuses, which is what a screen reader reads on a phone.
 *
 * Consequence: unlike the web twin, `errorMessage` is drawn whenever it is
 * given. The field components pass it only while they are invalid.
 *
 * No string is written here: label, description, error and the required marker
 * all arrive as props, already translated.
 */
import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { spacing, typography } from "../tokens";
import { useTheme } from "./themeContext";

export type FormFieldProps = {
  readonly label: string;
  /** Helper text, rendered before the control is used. */
  readonly description?: string;
  /** Drawn when given; the field passes it only while it is invalid. */
  readonly errorMessage?: string;
  /** The marker next to a required label, e.g. "*". Omit it and none is drawn. */
  readonly requiredMarker?: string;
  /** The accessible wording of the marker, e.g. "obbligatorio". */
  readonly requiredMarkerLabel?: string;
  /** The control itself. */
  readonly children: ReactNode;
};

const styles = StyleSheet.create({
  root: { gap: spacing.xs },
  labelRow: { flexDirection: "row", gap: spacing.xxs },
  label: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    fontWeight: "600",
    lineHeight: typography.size.sm * typography.lineHeight.normal,
  },
  helper: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.xs,
    lineHeight: typography.size.xs * typography.lineHeight.normal,
  },
});

export function FormField({
  label,
  description,
  errorMessage,
  requiredMarker,
  requiredMarkerLabel,
  children,
}: FormFieldProps) {
  const theme = useTheme();

  return (
    <View style={styles.root}>
      <View style={styles.labelRow}>
        <Text style={[styles.label, { color: theme.colors.text }]}>
          {label}
        </Text>
        {requiredMarker === undefined ? null : (
          <Text
            style={[styles.label, { color: theme.colors.danger }]}
            {...(requiredMarkerLabel === undefined
              ? {}
              : { accessibilityLabel: requiredMarkerLabel })}
          >
            {requiredMarker}
          </Text>
        )}
      </View>
      {children}
      {description === undefined ? null : (
        <Text style={[styles.helper, { color: theme.colors.textMuted }]}>
          {description}
        </Text>
      )}
      {errorMessage === undefined ? null : (
        <Text
          accessibilityRole="alert"
          style={[styles.helper, { color: theme.colors.danger }]}
        >
          {errorMessage}
        </Text>
      )}
    </View>
  );
}
