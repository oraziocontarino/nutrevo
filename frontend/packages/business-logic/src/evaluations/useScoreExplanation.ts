/**
 * Why a product got the grade it got — without asking the server, and without deciding
 * anything.
 *
 * Everything a row carries is **read off the `CriterionScore` of the contract**:
 * `direction` says which half of the sheet it goes in, `level` is the colour of the
 * dot, `measured` is what was read on the product, `scale` is the banded axis the bar
 * is drawn on. Not one threshold is written here, and not one is recomputed: the
 * engine that produced them lives in `contracts/src/domain/scoring.ts`, and if this
 * module held a copy the explanation and the grade would drift apart.
 *
 * Keys, numbers and bands only. No sentence ever leaves this file: `labelKey` and
 * `bandKey` are keys the app looks up in its own dictionary.
 */
import { useMemo } from "react";
import { SCORE_CRITERIA } from "@nutrevo/contracts";
import type {
  CriterionDirection,
  CriterionLabelKey,
  CriterionLevel,
  CriterionScale,
  CriterionScore,
  Evaluation,
  Grade,
  Measurement,
  ScoreBand,
  ScoreCriterion,
} from "@nutrevo/contracts";

/** How many criteria are named as what moved the score most. */
export const TOP_DRIVER_COUNT = 3;

/** One criterion, ready to be drawn. Every field comes from the contract. */
export interface ExplanationRow {
  criterion: ScoreCriterion;
  score: number;
  weight: number;
  /** `score × weight`: what this criterion put into the total. */
  weighted: number;
  labelKey: CriterionLabelKey;
  direction: CriterionDirection;
  level: CriterionLevel;
  /** `null` when the label does not say enough to measure it. */
  measured: Measurement | null;
  /** `null` when the criterion has no axis to draw. */
  scale: CriterionScale | null;
}

export interface ScoreExplanation {
  positive: ExplanationRow[];
  negative: ExplanationRow[];
  /** The overall score, as the evaluation carries it. Not recomputed. */
  total: number;
  grade: Grade;
  bandKey: ScoreBand;
  /** What moved the total furthest from where the other criteria left it. */
  topDrivers: ScoreCriterion[];
}

/** Where each criterion sits in the contract's order, for a stable tie break. */
const CRITERION_ORDER: ReadonlyMap<ScoreCriterion, number> = new Map(
  SCORE_CRITERIA.map((criterion, index) => [criterion, index]),
);

function orderOf(criterion: ScoreCriterion): number {
  return CRITERION_ORDER.get(criterion) ?? SCORE_CRITERIA.length;
}

function rowOf(criterion: CriterionScore): ExplanationRow {
  return {
    criterion: criterion.criterion,
    score: criterion.score,
    weight: criterion.weight,
    weighted: criterion.score * criterion.weight,
    labelKey: criterion.labelKey,
    direction: criterion.direction,
    level: criterion.level,
    measured: criterion.measured,
    scale: criterion.scale,
  };
}

/** Heaviest first, and the contract's own order whenever two weigh the same. */
function byWeight(left: ExplanationRow, right: ExplanationRow): number {
  if (right.weight !== left.weight) {
    return right.weight - left.weight;
  }
  return orderOf(left.criterion) - orderOf(right.criterion);
}

/**
 * How far a criterion pulled the total away from where the others would have left it:
 * `weight × (score − total)`. The seven pulls cancel out exactly, because the total is
 * their weighted mean — so the biggest ones are the drivers, and no threshold had to
 * be invented to find them.
 */
function pullOf(row: ExplanationRow, total: number): number {
  return Math.abs(row.weight * (row.score - total));
}

/** The whole explanation of one evaluation. Pure: same evaluation, same answer. */
export function explainScore(evaluation: Evaluation): ScoreExplanation {
  const rows = evaluation.criteria.map(rowOf);

  const positive = rows
    .filter((row) => row.direction === "positive")
    .sort(byWeight);
  const negative = rows
    .filter((row) => row.direction === "negative")
    .sort(byWeight);

  const topDrivers = [...rows]
    .sort((left, right) => {
      const difference =
        pullOf(right, evaluation.overallScore) -
        pullOf(left, evaluation.overallScore);
      if (difference !== 0) {
        return difference;
      }
      return orderOf(left.criterion) - orderOf(right.criterion);
    })
    .slice(0, TOP_DRIVER_COUNT)
    .map((row) => row.criterion);

  return {
    positive,
    negative,
    total: evaluation.overallScore,
    grade: evaluation.grade,
    bandKey: evaluation.band,
    topDrivers,
  };
}

/** The same thing as a hook, recomputed only when the evaluation changes. */
export function useScoreExplanation(
  evaluation: Evaluation | undefined,
): ScoreExplanation | undefined {
  return useMemo(
    () => (evaluation === undefined ? undefined : explainScore(evaluation)),
    [evaluation],
  );
}
