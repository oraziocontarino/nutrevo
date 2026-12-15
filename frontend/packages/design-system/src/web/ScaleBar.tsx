/**
 * ScaleBar — the banded bar with the marker, under an expanded criterion.
 *
 * It knows no criterion. It receives numbers: the extremes of the scale, the
 * bands with their level, the measured value, the thresholds to print. Where a
 * band ends in `null` the scale is open ended and the right end reads `820+`.
 *
 * A bar cannot be read by a screen reader, so the whole thing is one
 * `role="img"` and the application supplies `accessibleLabel`, a complete
 * sentence: value, unit, level and thresholds. The visible part always shows
 * the measured value in words too — never colour alone.
 */
import "./ScaleBar.css";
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
  const markerAt = percentageOf(value, min, max);
  const printedTicks = ticks ?? defaultTicks(bands, min, max);

  return (
    <div className="nv-ScaleBar" role="img" aria-label={accessibleLabel}>
      <div className="nv-ScaleBar-track" aria-hidden="true">
        {bands.map((band) => {
          const start = percentageOf(band.from, min, max);
          const end = percentageOf(band.to ?? max, min, max);
          return (
            <span
              key={`${band.from}-${band.to ?? "open"}`}
              className="nv-ScaleBar-band"
              data-level={band.level}
              style={{ left: `${start}%`, width: `${end - start}%` }}
            />
          );
        })}
        <span className="nv-ScaleBar-marker" style={{ left: `${markerAt}%` }} />
      </div>

      <div className="nv-ScaleBar-ticks" aria-hidden="true">
        {printedTicks.map((tick) => (
          <span
            key={tick}
            className="nv-ScaleBar-tick"
            style={{ left: `${percentageOf(tick, min, max)}%` }}
          >
            {openEnded && tick === max ? `${tick}+` : tick}
          </span>
        ))}
      </div>

      <p className="nv-ScaleBar-value" aria-hidden="true">
        {unit === undefined ? value : `${value} ${unit}`}
      </p>
    </div>
  );
}
