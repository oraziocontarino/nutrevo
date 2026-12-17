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

/** What `petAgeOn` answers, as far as the sentence needs it. */
export interface PetAgeParts {
  readonly years: number;
  readonly months: number;
  readonly precision: "day" | "month" | "year";
}

function yearsOf(years: number): string {
  return years === 1 ? "1 anno" : `${formatInteger(years)} anni`;
}

function monthsOf(months: number): string {
  return months === 1 ? "1 mese" : `${formatInteger(months)} mesi`;
}

/**
 * «6 anni e 9 mesi», «5 mesi», «Circa 3 anni».
 *
 * With only the year known the age is a difference of calendar years, so it is said as
 * an approximation: pretending to count months from a date nobody wrote would be telling
 * the reader something that did not happen.
 */
export function petAgeLabel(age: PetAgeParts): string {
  if (age.precision === "year") {
    return age.years === 0 ? "Nato quest'anno" : `Circa ${yearsOf(age.years)}`;
  }
  if (age.years === 0) {
    return age.months === 0 ? "Meno di un mese" : monthsOf(age.months);
  }
  return age.months === 0
    ? yearsOf(age.years)
    : `${yearsOf(age.years)} e ${monthsOf(age.months)}`;
}

const birthDay = new Intl.DateTimeFormat("it-IT", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const birthMonth = new Intl.DateTimeFormat("it-IT", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** A birth date as it was written, with the precision it has: «14 maggio 2019», «maggio 2019», «2019». */
export function petBirthLabel(birthDate: string): string {
  const [year, month, day] = birthDate.split("-");
  if (year === undefined || month === undefined) {
    return birthDate;
  }
  const at = new Date(
    Date.UTC(Number(year), Number(month) - 1, Number(day ?? "1")),
  );
  return day === undefined ? birthMonth.format(at) : birthDay.format(at);
}
