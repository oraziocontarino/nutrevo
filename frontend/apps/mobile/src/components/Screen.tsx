/**
 * The frame every screen sits in, and the two little pieces every screen repeats:
 * the heading and the section title.
 *
 * It owns the scroll, the padding and the background — so a screen never writes a
 * colour or a spacing of its own — and nothing else. The twin of the web's
 * `ScreenHeader` in `components/ProductCard.tsx`.
 */
import type { ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { spacing, typography } from "@nutrevo/design-system/tokens";
import { useTheme } from "@nutrevo/design-system/mobile";

export function Screen({ children }: { readonly children: ReactNode }) {
  const theme = useTheme();
  return (
    <ScrollView
      style={{ backgroundColor: theme.colors.surface }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export function ScreenHeader({
  title,
  description,
}: {
  readonly title: string;
  readonly description?: string;
}) {
  const theme = useTheme();
  return (
    <View style={styles.header}>
      <Text
        accessibilityRole="header"
        style={[styles.title, { color: theme.colors.text }]}
      >
        {title}
      </Text>
      {description === undefined ? null : (
        <Text style={[styles.body, { color: theme.colors.textMuted }]}>
          {description}
        </Text>
      )}
    </View>
  );
}

export function Section({
  title,
  children,
}: {
  readonly title?: string;
  readonly children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      {title === undefined ? null : (
        <Text
          accessibilityRole="header"
          style={[styles.sectionTitle, { color: theme.colors.text }]}
        >
          {title}
        </Text>
      )}
      {children}
    </View>
  );
}

/** A paragraph. The one place body text gets its size and its colour. */
export function Paragraph({
  children,
  tone = "default",
}: {
  readonly children: ReactNode;
  readonly tone?: "default" | "muted";
}) {
  const theme = useTheme();
  return (
    <Text
      style={[
        styles.body,
        {
          color: tone === "muted" ? theme.colors.textMuted : theme.colors.text,
        },
      ]}
    >
      {children}
    </Text>
  );
}

/** A label/value pair, as the analytical panel and the additive card print it. */
export function DefinitionRow({
  label,
  value,
}: {
  readonly label: string;
  readonly value: string;
}) {
  const theme = useTheme();
  return (
    <View
      style={[styles.definition, { borderBottomColor: theme.colors.border }]}
    >
      <Text style={[styles.body, { color: theme.colors.textMuted }]}>
        {label}
      </Text>
      <Text style={[styles.definitionValue, { color: theme.colors.text }]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  header: { gap: spacing.xs },
  title: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.xl,
    fontWeight: "700",
  },
  section: { gap: spacing.sm },
  sectionTitle: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.lg,
    fontWeight: "600",
  },
  body: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    lineHeight: typography.size.sm * typography.lineHeight.normal,
  },
  definition: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.md,
    paddingVertical: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  definitionValue: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    fontWeight: "600",
  },
});
