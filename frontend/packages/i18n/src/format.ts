/**
 * Sentences assembled out of numbers the contract already decided.
 *
 * The accessible labels are the reason this package exists: nobody reads them with
 * their eyes, so a sentence that drifted between web and mobile would stay broken
 * for a long time. Here there is one of each.
 */
import type {
  CriterionLevel,
  Grade,
  MeasureUnit,
  ScoreBand,
  ScoreCriterion,
} from "@nutrevo/contracts";
import {
  bands,
  criterionNames,
  levels,
  unitSuffixes,
} from "./lexicon/criteria.js";
import { formatInteger, formatNumber } from "./numbers.js";
import { it } from "./it.js";

/** «32%», «419 kcal», «3». Never a threshold, only the number and its unit. */
export function formatMeasurement(value: number, unit: MeasureUnit): string {
  const suffix = unitSuffixes[unit];
  if (suffix === "") {
    return formatNumber(value);
  }
  return suffix === "%"
    ? `${formatNumber(value)}%`
    : `${formatNumber(value)} ${suffix}`;
}

/** The whole sentence a `ScoreGauge` is read out as. */
export function scoreAccessibleLabel(
  score: number,
  grade: Grade,
  band: ScoreBand,
): string {
  return `Punteggio ${formatInteger(score)} su 100, voto ${grade}, ${bands[band].toLowerCase()}`;
}

/** The sentence a `ScaleBar` is read out as: value, unit and verdict, never a colour. */
export function scaleAccessibleLabel(
  criterion: ScoreCriterion,
  valueLabel: string,
  level: CriterionLevel,
): string {
  return `${criterionNames[criterion]}: ${valueLabel}, ${levels[level]}`;
}

/** «Buona Crocchetta — Adult Chicken & Rice» */
export function productTitle(brand: string, name: string): string {
  return `${brand} — ${name}`;
}

/** «1ª posizione»: the position said in words. */
export function rankPosition(position: number): string {
  return `${formatInteger(position)}ª posizione`;
}

/** «128 prodotti valutati» */
export function productCount(count: number): string {
  return `${formatInteger(count)} ${it.rankings.productCount}`;
}
