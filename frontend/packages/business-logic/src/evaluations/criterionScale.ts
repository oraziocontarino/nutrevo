/**
 * The banded axis of a criterion, as primitives.
 *
 * A criterion is drawn on a bar only when the label said enough to measure it and the
 * contract gave it an axis; when either is missing there is no bar, and that is a
 * decision, not a formatting detail. Web and mobile make it identically, so it is
 * made once here.
 *
 * Numbers only: the sentence read out next to the bar, and the symbol of the unit,
 * are built by each app from its own dictionary.
 */
import type { CriterionScale } from "@nutrevo/contracts";
import type { ExplanationRow } from "./useScoreExplanation.js";

/** Exactly what a `ScaleBar` is drawn from. Read off the contract, never recomputed. */
export interface CriterionScaleView {
  readonly min: number;
  readonly max: number;
  readonly openEnded: boolean;
  readonly bands: CriterionScale["bands"];
  readonly value: number;
}

/** The axis of a row, or nothing when there is nothing to draw one from. */
export function criterionScaleOf(
  row: ExplanationRow,
): CriterionScaleView | undefined {
  if (row.scale === null || row.measured === null) {
    return undefined;
  }
  return {
    min: row.scale.min,
    max: row.scale.max,
    openEnded: row.scale.openEnded,
    bands: row.scale.bands,
    value: row.measured.value,
  };
}
