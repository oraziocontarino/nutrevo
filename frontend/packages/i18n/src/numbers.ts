/**
 * Numbers and instants, said the Italian way.
 *
 * Formatting, never logic: no threshold, no grade and no level is decided here —
 * those belong to `contracts/src/domain`, and this file only prints what they
 * already decided.
 */

const decimal = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 });
const integer = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 0 });
const dateTime = new Intl.DateTimeFormat("it-IT", {
  dateStyle: "medium",
  timeStyle: "short",
});

const usdSmall = new Intl.NumberFormat("it-IT", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});
const month = new Intl.DateTimeFormat("it-IT", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/**
 * Dollars, with the fractions of a cent a search costs: «0,007 USD», «10,00 USD».
 *
 * Two decimals would print a search as «0,01» and a month of them as a round lie, so an
 * amount below one dollar keeps up to four.
 */
export function formatUsd(value: number): string {
  const text =
    value >= 1
      ? new Intl.NumberFormat("it-IT", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(value)
      : usdSmall.format(value);
  return `${text} USD`;
}

/** «2026-12» as «dicembre 2026». The counter's month is UTC, and so is this. */
export function usageMonthLabel(value: string): string {
  const [year, monthNumber] = value.split("-").map(Number);
  if (year === undefined || monthNumber === undefined) {
    return value;
  }
  return month.format(new Date(Date.UTC(year, monthNumber - 1, 1)));
}

export function formatNumber(value: number): string {
  return decimal.format(value);
}

export function formatInteger(value: number): string {
  return integer.format(value);
}

/** An ISO 8601 instant as the reader sees it. The invalid date is never printed. */
export function formatDateTime(iso: string): string {
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? iso : dateTime.format(parsed);
}

/** The weight of a criterion, as the method page prints it. */
export function formatWeight(weight: number): string {
  return `${decimal.format(weight * 100)}%`;
}
