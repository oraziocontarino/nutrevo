/**
 * ScaleBar — the banded bar with the marker, under an expanded criterion.
 *
 * It knows no criterion. It receives numbers: the extremes of the scale, the
 * bands with their level, the measured value, the thresholds to print. Where a
 * band ends in `null` the scale is open ended and the right end reads `820+`.
 *
 * A bar cannot be read out, so the whole thing is one
 * `accessibilityRole="image"` and the application supplies `accessibleLabel`,
 * a complete sentence: value, unit, level and thresholds. The visible part
 * always shows the measured value in words too — never colour alone.
 *
 * Platform note: percentages work in a React Native `View` too, so the layout
 * is the web one. The bar's own geometry (12 across for the track, a marker
 * overhanging it by 2) is the same literal as `ScaleBar.css`.
 */
import { StyleSheet, Text, View } from "react-native";
import { radii, spacing, typography } from "../tokens";
import { useTheme } from "./themeContext";
import type { Level } from "./types";

export type ScaleBand = {
  readonly from: number;
  /** `null` closes the band at the open end of the scale. */
  readonly to: number | null;
  readonly level: Level;
};

export type ScaleBarProps = {
  readonly min: number;
  readonly max: number;
  /** The scale has no upper bound: the last tick reads `max` followed by "+". */
  readonly openEnded: boolean;
  readonly bands: readonly ScaleBand[];
  readonly value: number;
  /** The unit, already localised: "kcal/100 g". */
  readonly unit?: string;
  /** The thresholds to print under the bar. Defaults to the band boundaries. */
  readonly ticks?: readonly number[];
  /** One sentence, written by the app, read in place of the drawing. */
  readonly accessibleLabel: string;
};

/** The bar's own geometry: the only literals allowed in this file. */
const TRACK_HEIGHT = 12;
const MARKER_WIDTH = 4;
const MARKER_OVERHANG = 2;

const styles = StyleSheet.create({
  root: { gap: spacing.xs },
  track: {
    height: TRACK_HEIGHT,
    borderRadius: radii.pill,
    overflow: "hidden",
  },
  band: { position: "absolute", top: 0, bottom: 0 },
  marker: {
    position: "absolute",
    top: -MARKER_OVERHANG,
    height: TRACK_HEIGHT + MARKER_OVERHANG * 2,
    width: MARKER_WIDTH,
    borderRadius: radii.pill,
  },
  ticks: { height: typography.size.lg },
  tick: {
    position: "absolute",
    fontFamily: typography.family.sans,
    fontSize: typography.size.xs,
  },
  value: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    fontWeight: "600",
  },
});

const percentageOf = (value: number, min: number, max: number): number => {
  if (max <= min) return 0;
  const ratio = ((value - min) / (max - min)) * 100;
  return Math.min(100, Math.max(0, ratio));
};

const defaultTicks = (
  bands: readonly ScaleBand[],
  min: number,
  max: number,
): number[] => {
  const boundaries = new Set<number>([min, max]);
  for (const band of bands) {
    boundaries.add(band.from);
    if (band.to !== null) boundaries.add(band.to);
  }
  return [...boundaries]
    .filter((tick) => tick >= min && tick <= max)
    .sort((a, b) => a - b);
};

export function ScaleBar({
  min,
  max,
  openEnded,
  bands,
  value,
  unit,
  ticks,
  accessibleLabel,
}: ScaleBarProps) {
  const theme = useTheme();
  const markerAt = percentageOf(value, min, max);
  const printedTicks = ticks ?? defaultTicks(bands, min, max);

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibleLabel}
      style={styles.root}
    >
      <View
        accessible={false}
        style={[styles.track, { backgroundColor: theme.colors.surfaceSunken }]}
      >
        {bands.map((band) => {
          const start = percentageOf(band.from, min, max);
          const end = percentageOf(band.to ?? max, min, max);
          return (
            <View
              key={`${band.from}-${band.to ?? "open"}`}
              style={[
                styles.band,
                {
                  left: `${start}%`,
                  width: `${end - start}%`,
                  backgroundColor: theme.colors.level[band.level],
                },
              ]}
            />
          );
        })}
        <View
          style={[
            styles.marker,
            {
              left: `${markerAt}%`,
              backgroundColor: theme.colors.text,
              borderWidth: theme.borderWidths.hairline,
              borderColor: theme.colors.surfaceRaised,
            },
          ]}
        />
      </View>

      <View accessible={false} style={styles.ticks}>
        {printedTicks.map((tick) => (
          <Text
            key={tick}
            style={[
              styles.tick,
              {
                left: `${percentageOf(tick, min, max)}%`,
                color: theme.colors.textMuted,
              },
            ]}
          >
            {openEnded && tick === max ? `${tick}+` : tick}
          </Text>
        ))}
      </View>

      <Text
        accessible={false}
        style={[styles.value, { color: theme.colors.text }]}
      >
        {unit === undefined ? `${value}` : `${value} ${unit}`}
      </Text>
    </View>
  );
}
