/**
 * PetIconPicker — the choice of the drawing of an animal, among the few that exist.
 *
 * The same props as the web twin: a radio group whose options are drawings, each
 * announced with its name, the selected one marked by a thicker outline and not by
 * colour alone. The coat paints every option the way the animal will look.
 */
import { Pressable, StyleSheet, Text, View } from "react-native";
import { radii, spacing, typography } from "../tokens";
import { PetAvatar } from "./PetAvatar";
import { useTheme } from "./themeContext";

export type PetIconOption = {
  /** The key of the drawing, e.g. `cat_1`. */
  readonly id: string;
  /** Its name, already translated: «Gatto». */
  readonly label: string;
};

export type PetIconPickerProps = {
  /** The accessible name of the group: «Disegno». */
  readonly label: string;
  readonly options: readonly PetIconOption[];
  readonly value?: string;
  /** The coat the drawings are painted with. */
  readonly coat: string;
  readonly onChange: (id: string) => void;
};

const styles = StyleSheet.create({
  root: { gap: spacing.xs },
  label: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    fontWeight: "600",
  },
  options: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  option: {
    alignItems: "center",
    gap: spacing.xxs,
    padding: spacing.sm,
    borderRadius: radii.md,
  },
  name: { fontFamily: typography.family.sans, fontSize: typography.size.sm },
});

export function PetIconPicker({
  label,
  options,
  value,
  coat,
  onChange,
}: PetIconPickerProps) {
  const theme = useTheme();

  return (
    <View style={styles.root} accessibilityRole="radiogroup">
      <Text style={[styles.label, { color: theme.colors.text }]}>{label}</Text>
      <View style={styles.options}>
        {options.map((option) => {
          const selected = option.id === value;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected }}
              onPress={() => {
                onChange(option.id);
              }}
              style={[
                styles.option,
                {
                  borderWidth: selected
                    ? theme.borderWidths.thick
                    : theme.borderWidths.hairline,
                  borderColor: selected
                    ? theme.colors.accent
                    : theme.colors.borderStrong,
                },
              ]}
            >
              <PetAvatar iconKey={option.id} coat={coat} size="lg" />
              <Text
                style={[
                  styles.name,
                  {
                    color: theme.colors.text,
                    fontWeight: selected ? "600" : "400",
                  },
                ]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
