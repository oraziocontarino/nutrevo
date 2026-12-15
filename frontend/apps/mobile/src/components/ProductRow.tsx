/**
 * One product in a list — favourites, history, alternatives, search results.
 *
 * Mounting only: the caller has already turned its domain object into strings and
 * numbers, exactly as it would for the design system. The whole card is the
 * target, with one accessible name, because a title-sized tap target on a phone
 * is a miss; the row's own action, when there is one, sits outside it.
 *
 * Platform note: the web twin makes the title a `<Link>` and leaves the card
 * inert. Here the card is a `Pressable`, since a phone has no pointer to aim with.
 */
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { radii, spacing, typography } from "@nutrevo/design-system/tokens";
import { Badge, ScoreGauge, useTheme } from "@nutrevo/design-system/mobile";
import type { Grade } from "@nutrevo/design-system/mobile";

export type ProductRowProps = {
  readonly title: string;
  readonly score: number;
  readonly grade: Grade;
  readonly bandLabel: string;
  readonly scoreAccessibleLabel: string;
  /** Category, species, life stage: short words, already translated. */
  readonly tags: readonly string[];
  /** Why this one is here: the reason of an alternative, the source of a history line. */
  readonly noteLabel?: string;
  readonly meta?: string;
  readonly onPress: () => void;
  /** Usually a `Button`: removing from the list, and not part of the card's target. */
  readonly action?: ReactNode;
};

export function ProductRow({
  title,
  score,
  grade,
  bandLabel,
  scoreAccessibleLabel,
  tags,
  noteLabel,
  meta,
  onPress,
  action,
}: ProductRowProps) {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: theme.colors.surfaceRaised,
          borderColor: theme.colors.border,
          borderWidth: theme.borderWidths.hairline,
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${scoreAccessibleLabel}`}
        onPress={onPress}
        style={styles.pressable}
      >
        <ScoreGauge
          score={score}
          grade={grade}
          bandLabel={bandLabel}
          accessibleLabel={scoreAccessibleLabel}
          size="sm"
        />
        <View style={styles.body}>
          <Text style={[styles.title, { color: theme.colors.text }]}>
            {title}
          </Text>
          <View style={styles.tags}>
            {tags.map((tag) => (
              <Badge key={tag} label={tag} size="sm" />
            ))}
            {noteLabel === undefined ? null : (
              <Badge label={noteLabel} tone="accent" size="sm" />
            )}
          </View>
          {meta === undefined ? null : (
            <Text style={[styles.meta, { color: theme.colors.textMuted }]}>
              {meta}
            </Text>
          )}
        </View>
      </Pressable>
      {action === undefined ? null : (
        <View style={styles.action}>{action}</View>
      )}
    </View>
  );
}

/**
 * A product the catalogue knows but that we have no evaluation for here: a search
 * result. No gauge, because inventing a score would be worse than not showing one.
 */
export function ProductLinkRow({
  title,
  tags,
  onPress,
}: {
  readonly title: string;
  readonly tags: readonly string[];
  readonly onPress: () => void;
}) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={[
        styles.root,
        styles.linkRow,
        {
          backgroundColor: theme.colors.surfaceRaised,
          borderColor: theme.colors.border,
          borderWidth: theme.borderWidths.hairline,
        },
      ]}
    >
      <Text style={[styles.title, { color: theme.colors.text }]}>{title}</Text>
      <View style={styles.tags}>
        {tags.map((tag) => (
          <Badge key={tag} label={tag} size="sm" />
        ))}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { borderRadius: radii.lg, padding: spacing.md, gap: spacing.sm },
  linkRow: { gap: spacing.xs },
  pressable: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 44,
  },
  body: { flex: 1, gap: spacing.xs },
  title: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.md,
    fontWeight: "600",
  },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  meta: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.xs,
  },
  action: { flexDirection: "row", justifyContent: "flex-end" },
});
