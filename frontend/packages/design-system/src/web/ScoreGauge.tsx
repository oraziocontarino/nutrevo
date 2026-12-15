/**
 * ScoreGauge — the big score of a product sheet.
 *
 * Primitives only: a number, a letter, a word. It knows no threshold and no
 * rule; the grade and the band are decided in contracts/src/domain and arrive
 * already computed and already translated.
 *
 * The grade is never told by colour alone: the dial carries the number *and*
 * the letter, the word sits next to it, and the whole thing is one `role="img"`
 * whose `accessibleLabel` the application writes ("57 su 100, Buono").
 */
import { type CSSProperties } from "react";
import "./ScoreGauge.css";
import { type Grade, type Size } from "./types";

/** The dial is drawn from this custom property; nothing else reads it. */
type GaugeStyle = CSSProperties & { readonly "--nv-gauge-fill": string };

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

const clampPercentage = (score: number): number =>
  Math.min(100, Math.max(0, score));

export function ScoreGauge({
  score,
  grade,
  bandLabel,
  accessibleLabel,
  size = "md",
}: ScoreGaugeProps) {
  const style: GaugeStyle = { "--nv-gauge-fill": `${clampPercentage(score)}%` };

  return (
    <div
      className={`nv-ScoreGauge nv-ScoreGauge--${size}`}
      data-grade={grade}
      role="img"
      aria-label={accessibleLabel}
    >
      <div className="nv-ScoreGauge-dial" style={style} aria-hidden="true">
        <span className="nv-ScoreGauge-score">{score}</span>
        <span className="nv-ScoreGauge-grade">{grade}</span>
      </div>
      <span className="nv-ScoreGauge-band" aria-hidden="true">
        {bandLabel}
      </span>
    </div>
  );
}
