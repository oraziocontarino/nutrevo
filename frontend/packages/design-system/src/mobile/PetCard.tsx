/**
 * PetCard — one animal of the family: its drawing, its name, a line of facts, what it
 * must eat with care, and the two things that can be done to it.
 *
 * The same props as the web twin. Everything arrives as text already written, and the
 * two actions carry a visible `label` and an `accessibleLabel` that names the animal.
 */
import { StyleSheet, Text, View } from "react-native";
import { radii, spacing, typography } from "../tokens";
import { Button } from "./Button";
import { PetAvatar } from "./PetAvatar";
import { useTheme } from "./themeContext";

export type PetCardAction = {
  /** The visible label: «Modifica». */
  readonly label: string;
  /** The accessible name, which says whose: «Modifica Briciola». */
  readonly accessibleLabel: string;
  readonly onPress: () => void;
};

export type PetCardProps = {
  readonly name: string;
  /** Which drawing, e.g. `cat_1`. */
  readonly iconKey: string;
  /** The coat colour, by token name. */
  readonly coat: string;
  /** The line of facts: «Gatto · 6 anni e 9 mesi · 4,2 kg». */
  readonly details: string;
  /** The conditions, as labels. Empty draws `noTargetsLabel` instead. */
  readonly targets: readonly string[];
  /** The accessible name of the list of conditions. */
  readonly targetsLabel: string;
  /** What to say when there is nothing to declare. */
  readonly noTargetsLabel: string;
  readonly edit: PetCardAction;
  readonly remove: PetCardAction;
};

const styles = StyleSheet.create({
  root: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
  },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  body: { flex: 1, gap: spacing.xxs },
  name: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.lg,
    fontWeight: "600",
  },
  muted: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
  },
  targets: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  target: {
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xxs,
  },
  targetText: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
  },
  actions: { flexDirection: "row", gap: spacing.sm },
});

export function PetCard({
  name,
  iconKey,
  coat,
  details,
  targets,
  targetsLabel,
  noTargetsLabel,
  edit,
  remove,
}: PetCardProps) {
  const theme = useTheme();

  return (
    <View
      accessible={false}
      style={[
        styles.root,
        {
          backgroundColor: theme.colors.surfaceRaised,
          borderWidth: theme.borderWidths.hairline,
          borderColor: theme.colors.border,
        },
      ]}
    >
      <View style={styles.header}>
        <PetAvatar iconKey={iconKey} coat={coat} size="lg" />
        <View style={styles.body}>
          <Text
            accessibilityRole="header"
            style={[styles.name, { color: theme.colors.text }]}
          >
            {name}
          </Text>
          <Text style={[styles.muted, { color: theme.colors.textMuted }]}>
            {details}
          </Text>
        </View>
      </View>
      {targets.length === 0 ? (
        <Text style={[styles.muted, { color: theme.colors.textMuted }]}>
          {noTargetsLabel}
        </Text>
      ) : (
        <View
          accessible
          accessibilityLabel={`${targetsLabel}: ${targets.join(", ")}`}
          style={styles.targets}
        >
          {targets.map((target) => (
            <View
              key={target}
              style={[
                styles.target,
                {
                  backgroundColor: theme.colors.surfaceSunken,
                  borderWidth: theme.borderWidths.hairline,
                  borderColor: theme.colors.borderStrong,
                },
              ]}
            >
              <Text style={[styles.targetText, { color: theme.colors.text }]}>
                {target}
              </Text>
            </View>
          ))}
        </View>
      )}
      <View style={styles.actions}>
        <Button
          variant="secondary"
          size="sm"
          aria-label={edit.accessibleLabel}
          onPress={edit.onPress}
        >
          {edit.label}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          aria-label={remove.accessibleLabel}
          onPress={remove.onPress}
        >
          {remove.label}
        </Button>
      </View>
    </View>
  );
}
