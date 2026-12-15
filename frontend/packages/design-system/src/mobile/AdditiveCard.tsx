/**
 * AdditiveCard — an additive as it appears in a list: code, name, description,
 * category, risk.
 *
 * The risk is a word and a dot, never a dot alone. The mapping risk → colour
 * is presentation and lives here; the risk itself is decided in
 * contracts/src/domain and arrives as a string literal.
 */
import { StyleSheet, Text, View } from "react-native";
import { iconSizes, radii, spacing, typography } from "../tokens";
import { Button } from "./Button";
import { useTheme } from "./themeContext";
import type { AdditiveRisk } from "./types";

export type AdditiveCardProps = {
  /** The E number or equivalent code: "E320". */
  readonly code: string;
  readonly name: string;
  readonly description: string;
  /** The category, already translated: "Antiossidante". */
  readonly categoryLabel: string;
  readonly risk: AdditiveRisk;
  /** The word of the risk, already translated: "Rischio moderato". */
  readonly riskLabel: string;
  /** The accessible name of the action, e.g. "Apri la scheda di E320". */
  readonly openLabel: string;
  /** Omit it and the card is not actionable. */
  readonly onOpen?: () => void;
};

const DOT = iconSizes.sm;

const styles = StyleSheet.create({
  root: { borderRadius: radii.lg, padding: spacing.lg, gap: spacing.sm },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  code: {
    fontFamily: typography.family.mono,
    fontSize: typography.size.sm,
    fontWeight: "600",
  },
  name: {
    flex: 1,
    fontFamily: typography.family.sans,
    fontSize: typography.size.md,
    fontWeight: "600",
  },
  category: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.xs,
  },
  description: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    lineHeight: typography.size.sm * typography.lineHeight.normal,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  risk: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  dot: { width: DOT, height: DOT, borderRadius: radii.pill },
  riskLabel: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
  },
});

export function AdditiveCard({
  code,
  name,
  description,
  categoryLabel,
  risk,
  riskLabel,
  openLabel,
  onOpen,
}: AdditiveCardProps) {
  const theme = useTheme();

  const riskColour: Record<AdditiveRisk, string> = {
    none: theme.colors.level.good,
    limited: theme.colors.level.good,
    moderate: theme.colors.level.moderate,
    high: theme.colors.level.bad,
  };

  return (
    <View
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
        <Text style={[styles.code, { color: theme.colors.textMuted }]}>
          {code}
        </Text>
        <Text
          accessibilityRole="header"
          style={[styles.name, { color: theme.colors.text }]}
        >
          {name}
        </Text>
        <Text style={[styles.category, { color: theme.colors.textMuted }]}>
          {categoryLabel}
        </Text>
      </View>

      <Text style={[styles.description, { color: theme.colors.text }]}>
        {description}
      </Text>

      <View style={styles.footer}>
        <View style={styles.risk}>
          <View
            accessible={false}
            style={[styles.dot, { backgroundColor: riskColour[risk] }]}
          />
          <Text style={[styles.riskLabel, { color: theme.colors.text }]}>
            {riskLabel}
          </Text>
        </View>
        {onOpen === undefined ? null : (
          <Button variant="secondary" size="sm" onPress={onOpen}>
            {openLabel}
          </Button>
        )}
      </View>
    </View>
  );
}
