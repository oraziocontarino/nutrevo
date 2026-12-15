/**
 * RankingRow — one line of a ranking: position, product, score.
 *
 * Primitives only (no product object). Actionable when `onPress` is given: the
 * product name becomes a RAC `Button` whose hit area is stretched over the whole
 * row, so the row is one control with one accessible name, the product's.
 * The gauge's accessible phrase arrives whole as `scoreAccessibleLabel`: this
 * component never joins score, grade and band itself — that word order is wrong
 * in the next language, and the sentence is the application's to write.
 */
import { Button } from "react-aria-components";
import "./RankingRow.css";
import { ScoreGauge } from "./ScoreGauge";
import type { Grade } from "./types";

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
  return (
    <div
      className={`nv-RankingRow${onPress === undefined ? "" : " nv-RankingRow--pressable"}`}
    >
      <span className="nv-RankingRow-position">{position}</span>
      {imageUrl === undefined ? (
        <span className="nv-RankingRow-image" aria-hidden="true" />
      ) : (
        <img className="nv-RankingRow-image" src={imageUrl} alt="" />
      )}
      <div className="nv-RankingRow-text">
        {onPress === undefined ? (
          <span className="nv-RankingRow-name">{name}</span>
        ) : (
          <Button className="nv-RankingRow-action" onPress={onPress}>
            {name}
          </Button>
        )}
        <span className="nv-RankingRow-brand">{brand}</span>
      </div>
      <ScoreGauge
        size="sm"
        score={score}
        grade={grade}
        bandLabel={bandLabel}
        accessibleLabel={scoreAccessibleLabel}
      />
    </div>
  );
}
