/**
 * RankingRow — one line of a ranking: position, product, score.
 *
 * Primitives only (no product object). Actionable when `onPress` is given: the
 * whole row becomes one `Pressable` with one accessible name, the product's,
 * which is what the web achieves by stretching the button's hit area.
 *
 * The gauge's accessible phrase arrives whole as `scoreAccessibleLabel`: this
 * component never joins score, grade and band itself — that word order is
 * wrong in the next language, and the sentence is the application's to write.
 */
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { radii, spacing, touchTargets, typography } from "../tokens";
import { ScoreGauge } from "./ScoreGauge";
import { useTheme } from "./themeContext";
import { type Grade } from "./types";

export type RankingRowProps = {
  readonly position: number;
  readonly name: string;
  readonly brand: string;
  /** 0–100, already rounded. */
  readonly score: number;
  readonly grade: Grade;
  /** The verbal band, already translated: "Buono". */
  readonly bandLabel: string;
  /**
   * The whole accessible sentence of the gauge, already written and translated
   * by the application: "Punteggio 72 su 100, voto B, buono".
   */
  readonly scoreAccessibleLabel: string;
  readonly imageUrl?: string;
  readonly onPress?: () => void;
};

const THUMB = 48;

const styles = StyleSheet.create({
  root: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: touchTargets.minimum,
    paddingVertical: spacing.sm,
  },
  position: {
    minWidth: spacing.xl,
    fontFamily: typography.family.mono,
    fontSize: typography.size.md,
    fontWeight: "600",
    textAlign: "right",
  },
  // The thumbnail's own geometry: a square the size of a large control.
  image: { width: THUMB, height: THUMB, borderRadius: radii.md },
  text: { flex: 1, gap: spacing.xxs },
  name: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.md,
    fontWeight: "600",
  },
  brand: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.xs,
  },
});

export function RankingRow({
  position,
  name,
  brand,
  score,
  grade,
  bandLabel,
  scoreAccessibleLabel,
  imageUrl,
  onPress,
}: RankingRowProps) {
  const theme = useTheme();

  const body = (
    <>
      <Text
        accessible={false}
        style={[styles.position, { color: theme.colors.textMuted }]}
      >
        {position}
      </Text>
      {imageUrl === undefined ? (
        <View
          accessible={false}
          style={[
            styles.image,
            { backgroundColor: theme.colors.surfaceSunken },
          ]}
        />
      ) : (
        <Image
          accessible={false}
          accessibilityIgnoresInvertColors
          source={{ uri: imageUrl }}
          style={styles.image}
        />
      )}
      <View style={styles.text}>
        <Text style={[styles.name, { color: theme.colors.text }]}>{name}</Text>
        <Text style={[styles.brand, { color: theme.colors.textMuted }]}>
          {brand}
        </Text>
      </View>
      <ScoreGauge
        size="sm"
        score={score}
        grade={grade}
        bandLabel={bandLabel}
        accessibleLabel={scoreAccessibleLabel}
      />
    </>
  );

  if (onPress === undefined) {
    return <View style={styles.root}>{body}</View>;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityHint={scoreAccessibleLabel}
      onPress={onPress}
      style={({ pressed }) => [
        styles.root,
        {
          backgroundColor: pressed ? theme.colors.surfaceSunken : "transparent",
        },
      ]}
    >
      {body}
    </Pressable>
  );
}
