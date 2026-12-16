/**
 * ScoreDelta — the grade a product has now, and the grade an edit would give it.
 *
 * Two `ScoreGauge`s with an arrow between them, and nothing else: it knows no
 * threshold, computes no difference and decides nothing. Whether the two sides
 * differ is `isChanged`, worked out by the caller — in the app that is
 * `previewProductScore`, which runs the engine of the contracts — because a
 * component that compared two numbers itself would be a second rule about when a
 * judgement has changed.
 *
 * The direction is never told by colour alone: each side carries its own caption
 * («Adesso», «Dopo la correzione»), the whole thing has one `accessibleLabel`
 * written by the app, and when nothing moves the `unchangedLabel` says so in
 * words rather than leaving two identical dials to be compared by eye.
 *
 * Platform note: the mobile twin is the same props with the two gauges stacked,
 * because side by side two dials do not fit a phone.
 */
import { ScoreGauge } from "./ScoreGauge";
import "./ScoreDelta.css";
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

function Side({ side }: { readonly side: ScoreDeltaSide }) {
  return (
    <div className="nv-ScoreDelta-side">
      <ScoreGauge
        score={side.score}
        grade={side.grade}
        bandLabel={side.bandLabel}
        accessibleLabel={side.accessibleLabel}
        size="md"
      />
      <span className="nv-ScoreDelta-caption">{side.caption}</span>
    </div>
  );
}

export function ScoreDelta({
  before,
  after,
  isChanged,
  unchangedLabel,
  accessibleLabel,
}: ScoreDeltaProps) {
  return (
    <div
      className="nv-ScoreDelta"
      data-changed={isChanged ? "true" : "false"}
      role="group"
      aria-label={accessibleLabel}
    >
      <div className="nv-ScoreDelta-pair">
        <Side side={before} />
        {/* Decoration: the whole comparison is already named above. */}
        <span className="nv-ScoreDelta-arrow" aria-hidden="true">
          →
        </span>
        <Side side={after} />
      </div>
      {isChanged ? null : (
        <p className="nv-ScoreDelta-unchanged">{unchangedLabel}</p>
      )}
    </div>
  );
}
