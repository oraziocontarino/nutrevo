/**
 * The birth of a pet, and the age that follows from it.
 *
 * **What is stored is a fact, not an age.** An age in years written today is wrong in two
 * years and nobody comes back to fix it; a birth date does not change. When the person
 * does not know the day, the fact they do know is stored as it is — the month, or only
 * the year — and the precision is carried by the string itself: `2019-05-14`, `2019-05`
 * or `2019`. An approximate age («about three years») is turned into one of those by
 * `birthDateFromApproximateAge`, so the stored value is still a calendar fact, never
 * the guess.
 *
 * Everything here is pure: «today» is always an argument (`YYYY-MM-DD`), so web, mobile
 * and the backend compute the same age, and a test does not depend on the clock.
 */

/** How exactly the birth is known. */
export type BirthPrecision = "day" | "month" | "year";

/** The age of a pet on a given day. */
export interface PetAge {
  /** Whole years completed. */
  readonly years: number;
  /** Whole months past the last birthday, 0 to 11. Always 0 when only the year is known. */
  readonly months: number;
  /** Whole months since birth: the number every comparison is made on. */
  readonly totalMonths: number;
  readonly precision: BirthPrecision;
}

/** Why a birth date is refused. */
export type BirthDateProblem = "malformed" | "future" | "too_old";

/**
 * The oldest pet we accept. Past this a date is nearly always a typo (`1998` for
 * `2018`), and an age of forty is not worth a form that lets the typo through.
 */
export const MAX_PET_AGE_YEARS = 40;

interface Parts {
  readonly year: number;
  readonly month: number | undefined;
  readonly day: number | undefined;
}

const BIRTH_DATE_PATTERN = /^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/;

const TODAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** The parts of a calendar date, or `null` when it is not one. */
function partsOf(birthDate: string): Parts | null {
  const match = BIRTH_DATE_PATTERN.exec(birthDate);
  if (match === null) {
    return null;
  }

  const year = Number(match[1]);
  const month = match[2] === undefined ? undefined : Number(match[2]);
  const day = match[3] === undefined ? undefined : Number(match[3]);

  if (month !== undefined && (month < 1 || month > 12)) {
    return null;
  }
  if (
    month !== undefined &&
    day !== undefined &&
    (day < 1 || day > daysInMonth(year, month))
  ) {
    return null;
  }

  return { year, month, day };
}

function todayParts(today: string): {
  year: number;
  month: number;
  day: number;
} {
  const match = TODAY_PATTERN.exec(today);
  if (match === null) {
    throw new RangeError(`today must be YYYY-MM-DD, got "${today}"`);
  }

  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

function pad(value: number, width: number): string {
  return String(value).padStart(width, "0");
}

function isoOf(year: number, month: number, day: number): string {
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
}

/** The first day the birth date can stand for. */
function firstDayOf(parts: Parts): string {
  return isoOf(parts.year, parts.month ?? 1, parts.day ?? 1);
}

/** The last day the birth date can stand for. */
function lastDayOf(parts: Parts): string {
  const month = parts.month ?? 12;
  return isoOf(parts.year, month, parts.day ?? daysInMonth(parts.year, month));
}

/** How exactly the date is known, or `null` when it is not a calendar date. */
export function birthPrecisionOf(birthDate: string): BirthPrecision | null {
  const parts = partsOf(birthDate);
  if (parts === null) {
    return null;
  }
  if (parts.day !== undefined) {
    return "day";
  }
  return parts.month === undefined ? "year" : "month";
}

/** Whether every day the date can stand for is still to come. */
export function isBirthDateInFuture(birthDate: string, today: string): boolean {
  todayParts(today);
  const parts = partsOf(birthDate);
  return parts !== null && firstDayOf(parts) > today;
}

/**
 * The age on `today`, or `null` when the date is malformed or in the future.
 *
 * With the day known, a pet born on 29 February completes a year on 1 March in the
 * years that have no 29 February: the comparison of (month, day) does that by itself.
 * With the month only, the age is counted from the first of that month; with the year
 * only, it is the difference of years and carries no months.
 */
export function petAgeOn(birthDate: string, today: string): PetAge | null {
  const parts = partsOf(birthDate);
  const now = todayParts(today);
  const precision = birthPrecisionOf(birthDate);
  if (parts === null || precision === null || firstDayOf(parts) > today) {
    return null;
  }

  if (precision === "year") {
    const years = now.year - parts.year;
    return { years, months: 0, totalMonths: years * 12, precision };
  }

  const bornDay = parts.day ?? 1;
  const bornMonth = parts.month ?? 1;
  const totalMonths =
    (now.year - parts.year) * 12 +
    (now.month - bornMonth) -
    (now.day < bornDay ? 1 : 0);

  return {
    years: Math.floor(totalMonths / 12),
    months: totalMonths % 12,
    totalMonths,
    precision,
  };
}

/** The earliest birth day that is still not too old on `today`. */
function oldestAllowedDay(today: string): string {
  const now = todayParts(today);
  const year = now.year - MAX_PET_AGE_YEARS;
  // 29 February with no 29 February that year: the anniversary is 1 March.
  if (now.month === 2 && now.day === 29 && daysInMonth(year, 2) < 29) {
    return isoOf(year, 3, 1);
  }
  return isoOf(year, now.month, now.day);
}

/** What is wrong with a birth date, or `null` when nothing is. */
export function birthDateProblem(
  birthDate: string,
  today: string,
): BirthDateProblem | null {
  const parts = partsOf(birthDate);
  if (parts === null) {
    return "malformed";
  }
  if (firstDayOf(parts) > today) {
    return "future";
  }
  if (lastDayOf(parts) < oldestAllowedDay(today)) {
    return "too_old";
  }
  return null;
}

/**
 * The birth date to store for a person who only knows «about this old».
 *
 * Whole years give the year; with months it gives the month. Either way the result is
 * a calendar fact the rest of the code reads like any other birth date.
 */
export function birthDateFromApproximateAge(
  age: { readonly years: number; readonly months: number },
  today: string,
): string {
  const now = todayParts(today);

  if (age.months === 0) {
    return pad(now.year - age.years, 4);
  }

  // Months since year zero, so the subtraction borrows across years on its own.
  const index = now.year * 12 + (now.month - 1) - (age.years * 12 + age.months);
  return `${pad(Math.floor(index / 12), 4)}-${pad((index % 12) + 1, 2)}`;
}
