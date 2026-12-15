/**
 * ScoreGauge — the big score of a product sheet.
 *
 * Primitives only: a number, a letter, a word. It knows no threshold and no
 * rule; the grade and the band are decided in contracts/src/domain and arrive
 * already computed and already translated.
 *
 * Platform note: the web draws the dial with a `conic-gradient`, which React
 * Native has not got. Here it is a `react-native-svg` `Circle` with a dash
 * offset — the same ring, the same three sizes, the same numbers as
 * `ScoreGauge.css` (64 / 104 / 152 across, 8 / 12 / 16 of ring).
 *
 * The grade is never told by colour alone: the dial carries the number *and*
 * the letter, the word sits next to it, and the whole thing is one
 * `accessibilityRole="image"` whose `accessibleLabel` the application writes.
 */
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { spacing, typography, type GradeKey } from "../tokens";
import { useTheme } from "./themeContext";
import { type Grade, type Size } from "./types";

export type ScoreGaugeProps = {
  /** 0–100, already rounded by the caller. */
  readonly score: number;
  readonly grade: Grade;
  /** The verbal band, already translated: "Buono". */
  readonly bandLabel: string;
  /** Read out as one phrase, e.g. "57 su 100, Buono". Written by the app. */
  readonly accessibleLabel: string;
  readonly size?: Size;
};

/** The dial's own geometry: the only literals allowed in this file. */
const DIAL: Readonly<
  Record<Size, { readonly diameter: number; readonly ring: number }>
> = {
  sm: { diameter: 64, ring: 8 },
  md: { diameter: 104, ring: 12 },
  lg: { diameter: 152, ring: 16 },
};

/** The uppercase letter the reader sees → the lowercase token path. */
const GRADE_KEY: Readonly<Record<Grade, GradeKey>> = {
  A: "a",
  B: "b",
  C: "c",
  D: "d",
  E: "e",
};

const SCORE_SIZE: Readonly<Record<Size, number>> = {
  sm: typography.size.lg,
  md: typography.size.xl,
  lg: typography.size.xxl,
};

const styles = StyleSheet.create({
  root: { alignItems: "center", gap: spacing.xs },
  dial: { alignItems: "center", justifyContent: "center" },
  centre: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  score: {
    fontFamily: typography.family.sans,
    fontWeight: "700",
    lineHeight: typography.size.xxl * typography.lineHeight.tight,
  },
  grade: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    fontWeight: "600",
  },
  band: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.md,
  },
});

const clampPercentage = (score: number): number =>
  Math.min(100, Math.max(0, score));

export function ScoreGauge({
  score,
  grade,
  bandLabel,
  accessibleLabel,
  size = "md",
}: ScoreGaugeProps) {
  const theme = useTheme();
  const { diameter, ring } = DIAL[size];
  const radius = (diameter - ring) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = (clampPercentage(score) / 100) * circumference;
  const colour = theme.colors.grade[GRADE_KEY[grade]];

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibleLabel}
      style={styles.root}
    >
      <View style={[styles.dial, { width: diameter, height: diameter }]}>
        <Svg width={diameter} height={diameter}>
          <Circle
            cx={diameter / 2}
            cy={diameter / 2}
            r={radius}
            stroke={theme.colors.surfaceSunken}
            strokeWidth={ring}
            fill="none"
          />
          <Circle
            cx={diameter / 2}
            cy={diameter / 2}
            r={radius}
            stroke={colour}
            strokeWidth={ring}
            strokeLinecap="round"
            strokeDasharray={`${filled} ${circumference}`}
            fill="none"
            transform={`rotate(-90 ${diameter / 2} ${diameter / 2})`}
          />
        </Svg>
        <View accessible={false} style={styles.centre}>
          <Text
            style={[
              styles.score,
              { fontSize: SCORE_SIZE[size], color: theme.colors.text },
            ]}
          >
            {score}
          </Text>
          <Text style={[styles.grade, { color: colour }]}>{grade}</Text>
        </View>
      </View>
      <Text
        accessible={false}
        style={[styles.band, { color: theme.colors.textMuted }]}
      >
        {bandLabel}
      </Text>
    </View>
  );
}
