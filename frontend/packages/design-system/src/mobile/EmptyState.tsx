/**
 * EmptyState — what to show when there is nothing to show.
 *
 * Title and description arrive translated; the icon and the action are nodes
 * the application composes (a `Button`, usually).
 */
import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { spacing, typography } from "../tokens";
import { useTheme } from "./themeContext";

export type EmptyStateProps = {
  readonly title: string;
  readonly description?: string;
  readonly icon?: ReactNode;
  readonly action?: ReactNode;
};

const styles = StyleSheet.create({
  root: { alignItems: "center", gap: spacing.sm, padding: spacing.xl },
  title: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.lg,
    fontWeight: "600",
    lineHeight: typography.size.lg * typography.lineHeight.tight,
    textAlign: "center",
  },
  description: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    lineHeight: typography.size.sm * typography.lineHeight.normal,
    textAlign: "center",
  },
  action: { marginTop: spacing.sm },
});

export function EmptyState({
  title,
  description,
  icon,
  action,
}: EmptyStateProps) {
  const theme = useTheme();

  return (
    <View style={styles.root}>
      {icon === undefined ? null : <View accessible={false}>{icon}</View>}
      <Text
        accessibilityRole="header"
        style={[styles.title, { color: theme.colors.text }]}
      >
        {title}
      </Text>
      {description === undefined ? null : (
        <Text style={[styles.description, { color: theme.colors.textMuted }]}>
          {description}
        </Text>
      )}
      {action === undefined ? null : (
        <View style={styles.action}>{action}</View>
      )}
    </View>
  );
}
