/**
 * What stands between a text field and the contract: the weight written with a comma,
 * and the birth date that changes precision.
 *
 * Pure, and shared: the web and the phone type the same things.
 */
import { birthPrecisionOf } from "@nutrevo/contracts";

/** How the person says they know the birth. `approximate` is «more or less this old». */
export type BirthMode = "day" | "month" | "year" | "approximate";

/**
 * The number in a weight field, or `NaN` when it is not one.
 *
 * A comma is accepted as the decimal separator because that is how it is written here.
 * Nothing else is guessed: «4 kg» is not a weight, it is a field to be corrected.
 */
export function parseWeightInput(text: string): number {
  const trimmed = text.trim().replace(",", ".");
  return /^\d+(\.\d+)?$/.test(trimmed) ? Number(trimmed) : Number.NaN;
}

/** A weight as it goes into the field: with a comma. */
export function weightInputOf(weightKg: number): string {
  return String(weightKg).replace(".", ",");
}

/** The mode a stored birth date is shown in. Anything unreadable starts at the day. */
export function birthModeOf(
  birthDate: string,
): Exclude<BirthMode, "approximate"> {
  return birthPrecisionOf(birthDate) ?? "day";
}

/**
 * The text of the birth field after the person changes how exactly they know it.
 *
 * Going to less precision cuts what was written (`2019-05-14` → `2019-05`), because that
 * is still true; going to more keeps it, and the schema asks for the rest.
 */
export function birthDateInMode(birthDate: string, mode: BirthMode): string {
  if (mode === "month") {
    return birthDate.slice(0, 7);
  }
  if (mode === "year") {
    return birthDate.slice(0, 4);
  }
  return birthDate;
}

/**
 * A day as `YYYY-MM-DD`, in the time zone of whoever is looking.
 *
 * Not `toISOString`: at half past midnight in Rome it is still yesterday in Greenwich,
 * and an age counted from the wrong day is wrong on every birthday.
 */
export function localDateOf(date: Date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${String(date.getFullYear()).padStart(4, "0")}-${month}-${day}`;
}

/** The mode a menu key stands for, or `undefined` for a key that is not one of the four. */
export function birthModeFromKey(key: string | null): BirthMode | undefined {
  switch (key) {
    case "day":
    case "month":
    case "year":
    case "approximate":
      return key;
    default:
      return undefined;
  }
}
