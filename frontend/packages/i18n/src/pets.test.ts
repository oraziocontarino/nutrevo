/**
 * L'età di un animale, detta in italiano: la regola (quanti anni e mesi) è del dominio,
 * qui si prova solo come si scrive.
 */
import { describe, expect, test } from "vitest";
import { petAgeLabel, petBirthLabel } from "./format.js";
import { it as words } from "./it.js";
import { BIRTH_MODE_ITEMS } from "./options.js";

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

describe("la data di nascita nel modulo dell'animale", () => {
  test("il campo si intitola «Data di nascita» e la scelta viene dopo il titolo, non prima", () => {
    expect(words.pets.birth.legend).toBe("Data di nascita");
    // La domanda «Come preferisci dirlo?» arrivava prima di dire di che cosa si parlava.
    expect(JSON.stringify(words.pets.birth)).not.toMatch(/preferisci/i);
  });

  test("il menù dice che cosa si sa, nell'ordine dal più preciso al meno", () => {
    expect(BIRTH_MODE_ITEMS.map((item) => item.id)).toEqual([
      "day",
      "month",
      "year",
      "approximate",
    ]);
    expect(BIRTH_MODE_ITEMS.map((item) => item.label)).toEqual([
      "La data esatta",
      "Il mese e l'anno",
      "Solo l'anno",
      "Più o meno quanti anni ha",
    ]);
  });

  test("il secondo campo ha un nome anche quando è ancora chiuso", () => {
    expect(words.pets.birth.lockedLabel).toBeTruthy();
    expect(words.pets.birth.lockedDescription).toBeTruthy();
  });
});
