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
