/**
 * L'età di un animale, detta in italiano: la regola (quanti anni e mesi) è del dominio,
 * qui si prova solo come si scrive.
 */
import { describe, expect, test } from "vitest";
import { petAgeLabel, petBirthLabel } from "./format.js";

describe("petAgeLabel", () => {
  test.each([
    [{ years: 6, months: 9, precision: "day" }, "6 anni e 9 mesi"],
    [{ years: 1, months: 0, precision: "day" }, "1 anno"],
    [{ years: 1, months: 1, precision: "month" }, "1 anno e 1 mese"],
    [{ years: 0, months: 5, precision: "day" }, "5 mesi"],
    [{ years: 0, months: 1, precision: "month" }, "1 mese"],
    [{ years: 0, months: 0, precision: "day" }, "Meno di un mese"],
    [{ years: 3, months: 0, precision: "year" }, "Circa 3 anni"],
    [{ years: 1, months: 0, precision: "year" }, "Circa 1 anno"],
    [{ years: 0, months: 0, precision: "year" }, "Nato quest'anno"],
  ] as const)("%j si dice «%s»", (age, expected) => {
    expect(petAgeLabel(age)).toBe(expected);
  });
});

describe("petBirthLabel", () => {
  test.each([
    ["2019-05-14", "14 maggio 2019"],
    ["2019-05", "maggio 2019"],
    ["2019", "2019"],
  ] as const)("%s si legge «%s»", (birthDate, expected) => {
    expect(petBirthLabel(birthDate)).toBe(expected);
  });
});
