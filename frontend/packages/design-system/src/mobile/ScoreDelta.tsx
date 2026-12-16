/**
 * ScoreDelta — the grade a product has now, and the grade an edit would give it.
 *
 * Two `ScoreGauge`s and nothing else: it knows no threshold, computes no
 * difference and decides nothing. Whether the two sides differ is `isChanged`,
 * worked out by the caller.
 *
 * Platform note: the web puts the two dials side by side with an arrow between
 * them. Two dials do not fit the width of a phone, so here they are **stacked**
 * and the arrow points down. Same props, same names, same order.
 */
import { StyleSheet, Text, View } from "react-native";
import { spacing, typography } from "../tokens";
import { ScoreGauge } from "./ScoreGauge";
import { useTheme } from "./themeContext";
import type { Grade } from "./types";

export type ScoreDeltaSide = {
  /** 0–100, already rounded by the caller. */
  readonly score: number;
  readonly grade: Grade;
  /** The verbal band, already translated: «Buono». */
  readonly bandLabel: string;
  /** The caption under this side: «Adesso», «Dopo la correzione». */
  readonly caption: string;
  /** Read out as one phrase. Written by the app. */
  readonly accessibleLabel: string;
};

export type ScoreDeltaProps = {
  readonly before: ScoreDeltaSide;
  readonly after: ScoreDeltaSide;
  /** Whether the edit moves the judgement at all. Decided by the caller. */
  readonly isChanged: boolean;
  /** Said when it does not: «Il voto non cambia.» */
  readonly unchangedLabel: string;
  /** The whole comparison in one phrase, for a screen reader. */
  readonly accessibleLabel: string;
};

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  side: { alignItems: "center", gap: spacing.xs },
  caption: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    lineHeight: typography.size.sm * typography.lineHeight.normal,
  },
  arrow: {
    alignSelf: "center",
    fontSize: typography.size.xl,
    lineHeight: typography.size.xl,
  },
  unchanged: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    lineHeight: typography.size.sm * typography.lineHeight.normal,
  },
});

function Side({ side }: { readonly side: ScoreDeltaSide }) {
  const theme = useTheme();
  return (
    <View style={styles.side}>
      <ScoreGauge
        score={side.score}
        grade={side.grade}
        bandLabel={side.bandLabel}
        accessibleLabel={side.accessibleLabel}
        size="md"
      />
      <Text style={[styles.caption, { color: theme.colors.textMuted }]}>
        {side.caption}
      </Text>
    </View>
  );
}

export function ScoreDelta({
  before,
  after,
  isChanged,
  unchangedLabel,
  accessibleLabel,
}: ScoreDeltaProps) {
  const theme = useTheme();

  return (
    <View
      style={styles.root}
      accessible
      accessibilityRole="summary"
      accessibilityLabel={accessibleLabel}
    >
      <Side side={before} />
      {/* Decoration: the whole comparison is already named above. */}
      <Text
        accessibilityElementsHidden
        importantForAccessibility="no"
        style={[styles.arrow, { color: theme.colors.textMuted }]}
      >
        ↓
      </Text>
      <Side side={after} />
      {isChanged ? null : (
        <Text style={[styles.unchanged, { color: theme.colors.textMuted }]}>
          {unchangedLabel}
        </Text>
      )}
    </View>
  );
}
