/**
 * IngredientList — the recipe, in the order the label declares it.
 *
 * Platform note: there is no `<ol>` in React Native, so `ordered` is what
 * draws the position number in front of each line. The prop keeps its meaning
 * and its default (`true`): the recipe is an ordered list, and the order is
 * information.
 *
 * A flag is shown as a dot *and* its word (`flagLabel`, written by the app);
 * without a word no dot is drawn, since a dot alone would tell by colour only.
 * A `null` percentage means "not declared": nothing is printed.
 */
import { StyleSheet, Text, View } from "react-native";
import { iconSizes, radii, spacing, typography } from "../tokens";
import { useTheme } from "./themeContext";

export type IngredientFlag = "positive" | "neutral" | "warning";

export type IngredientListItem = {
  readonly id: string;
  readonly name: string;
  /** 0–100; `null` or absent means not declared. */
  readonly percentage?: number | null;
  readonly flag?: IngredientFlag;
  /** The word of the flag, already translated. */
  readonly flagLabel?: string;
};

export type IngredientListProps = {
  readonly items: readonly IngredientListItem[];
  /** Shown when there are no ingredients. */
  readonly emptyLabel: string;
  /** Defaults to `true`: the recipe is an ordered list. */
  readonly ordered?: boolean;
};

const DOT = iconSizes.xs;

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  position: {
    minWidth: iconSizes.lg,
    fontFamily: typography.family.mono,
    fontSize: typography.size.xs,
    textAlign: "right",
  },
  name: {
    flex: 1,
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
  },
  percentage: {
    fontFamily: typography.family.mono,
    fontSize: typography.size.sm,
  },
  flag: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  dot: { width: DOT, height: DOT, borderRadius: radii.pill },
  flagLabel: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.xs,
  },
  empty: {
    padding: spacing.md,
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
  },
});

const percentFormat = new Intl.NumberFormat(undefined, {
  style: "percent",
  maximumFractionDigits: 1,
});

export function IngredientList({
  items,
  emptyLabel,
  ordered = true,
}: IngredientListProps) {
  const theme = useTheme();

  const flagColour: Record<IngredientFlag, string> = {
    positive: theme.colors.level.good,
    neutral: theme.colors.borderStrong,
    warning: theme.colors.level.moderate,
  };

  if (items.length === 0) {
    return (
      <Text style={[styles.empty, { color: theme.colors.textMuted }]}>
        {emptyLabel}
      </Text>
    );
  }

  return (
    <View accessibilityRole="list">
      {items.map((item, index) => (
        <View key={item.id} style={styles.row}>
          {ordered ? (
            <Text
              accessible={false}
              style={[styles.position, { color: theme.colors.textMuted }]}
            >
              {index + 1}
            </Text>
          ) : null}
          <Text style={[styles.name, { color: theme.colors.text }]}>
            {item.name}
          </Text>
          {item.percentage === undefined || item.percentage === null ? null : (
            <Text
              style={[styles.percentage, { color: theme.colors.textMuted }]}
            >
              {percentFormat.format(item.percentage / 100)}
            </Text>
          )}
          {item.flag === undefined || item.flagLabel === undefined ? null : (
            <View style={styles.flag}>
              <View
                accessible={false}
                style={[styles.dot, { backgroundColor: flagColour[item.flag] }]}
              />
              <Text
                style={[styles.flagLabel, { color: theme.colors.textMuted }]}
              >
                {item.flagLabel}
              </Text>
            </View>
          )}
        </View>
      ))}
    </View>
  );
}
