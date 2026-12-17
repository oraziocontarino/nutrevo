/**
 * L'età di un animale, provata come una regola di dominio: la data di nascita è un
 * fatto, l'età si calcola, e i casi scomodi (29 febbraio, oggi, il futuro) hanno ciascuno
 * il suo verdetto.
 *
 * `today` è sempre passato dal chiamante: la funzione è pura, e un test che dipendesse
 * dall'orologio sarebbe rosso a una data e verde a un'altra.
 */
import { describe, expect, it } from "vitest";
import {
  birthDateFromApproximateAge,
  birthDateProblem,
  birthPrecisionOf,
  isBirthDateInFuture,
  MAX_PET_AGE_YEARS,
  petAgeOn,
} from "./pet.js";

describe("birthPrecisionOf", () => {
  it.each([
    ["2019-05-14", "day"],
    ["2019-05", "month"],
    ["2019", "year"],
  ] as const)("%s è una data al %s", (birthDate, precision) => {
    expect(birthPrecisionOf(birthDate)).toBe(precision);
  });

  it.each([
    "",
    "abc",
    "2019-5-1",
    "2019-13",
    "2019-00",
    "2019-02-30",
    "2021-02-29",
    "19-05-14",
    "2019-05-14T10:00:00Z",
  ])("%s non è una data di calendario", (birthDate) => {
    expect(birthPrecisionOf(birthDate)).toBeNull();
  });

  it("accetta il 29 febbraio di un anno bisestile", () => {
    expect(birthPrecisionOf("2020-02-29")).toBe("day");
  });
});

describe("petAgeOn", () => {
  it("conta gli anni compiuti e i mesi che avanzano", () => {
    expect(petAgeOn("2020-03-15", "2026-12-17")).toEqual({
      years: 6,
      months: 9,
      totalMonths: 81,
      precision: "day",
    });
  });

  it("il giorno del compleanno l'anno è già compiuto, il giorno prima no", () => {
    expect(petAgeOn("2020-03-15", "2026-03-15")?.years).toBe(6);
    expect(petAgeOn("2020-03-15", "2026-03-14")).toMatchObject({
      years: 5,
      months: 11,
    });
  });

  it("oggi è l'età zero", () => {
    expect(petAgeOn("2026-12-17", "2026-12-17")).toEqual({
      years: 0,
      months: 0,
      totalMonths: 0,
      precision: "day",
    });
  });

  it("chi è nato il 29 febbraio compie gli anni il 1 marzo negli anni non bisestili", () => {
    expect(petAgeOn("2020-02-29", "2021-02-28")).toMatchObject({
      years: 0,
      months: 11,
    });
    expect(petAgeOn("2020-02-29", "2021-03-01")).toMatchObject({
      years: 1,
      months: 0,
    });
    expect(petAgeOn("2020-02-29", "2024-02-29")?.years).toBe(4);
    expect(petAgeOn("2020-02-29", "2023-03-01")?.years).toBe(3);
  });

  it("con il solo mese conta dal primo del mese", () => {
    expect(petAgeOn("2025-12", "2026-12-17")).toEqual({
      years: 1,
      months: 0,
      totalMonths: 12,
      precision: "month",
    });
    expect(petAgeOn("2026-12", "2026-12-17")?.totalMonths).toBe(0);
  });

  it("con il solo anno dà gli anni di calendario e nessun mese", () => {
    expect(petAgeOn("2020", "2026-12-17")).toEqual({
      years: 6,
      months: 0,
      totalMonths: 72,
      precision: "year",
    });
    expect(petAgeOn("2026", "2026-01-01")?.years).toBe(0);
  });

  it("una data futura non ha età", () => {
    expect(petAgeOn("2026-12-18", "2026-12-17")).toBeNull();
    expect(petAgeOn("2027", "2026-12-17")).toBeNull();
  });

  it("una data malformata non ha età", () => {
    expect(petAgeOn("2021-02-29", "2026-12-17")).toBeNull();
  });
});

describe("isBirthDateInFuture", () => {
  it.each([
    ["2026-12-18", true],
    ["2026-12-17", false],
    ["2026-12", false],
    ["2027-01", true],
    ["2026", false],
    ["2027", true],
  ] as const)("%s rispetto al 2026-12-17: %s", (birthDate, expected) => {
    expect(isBirthDateInFuture(birthDate, "2026-12-17")).toBe(expected);
  });
});

describe("birthDateProblem", () => {
  const today = "2026-12-17";

  it("non trova nulla da ridire su una data buona", () => {
    expect(birthDateProblem("2019-05-14", today)).toBeNull();
    expect(birthDateProblem("2019", today)).toBeNull();
  });

  it("rifiuta ciò che non è una data", () => {
    expect(birthDateProblem("2021-02-29", today)).toBe("malformed");
  });

  it("rifiuta il futuro", () => {
    expect(birthDateProblem("2026-12-18", today)).toBe("future");
    expect(birthDateProblem("2027", today)).toBe("future");
  });

  it("rifiuta chi avrebbe più di quarant'anni, che è quasi sempre un refuso", () => {
    expect(MAX_PET_AGE_YEARS).toBe(40);
    expect(birthDateProblem("1986-12-17", today)).toBeNull();
    expect(birthDateProblem("1986-12-16", today)).toBe("too_old");
    expect(birthDateProblem("1980", today)).toBe("too_old");
  });
});

describe("birthDateFromApproximateAge", () => {
  const today = "2026-12-17";

  it("dà il solo anno quando l'età è in anni interi", () => {
    expect(birthDateFromApproximateAge({ years: 3, months: 0 }, today)).toBe(
      "2023",
    );
  });

  it("dà il mese quando ci sono mesi", () => {
    expect(birthDateFromApproximateAge({ years: 0, months: 5 }, today)).toBe(
      "2026-07",
    );
    expect(birthDateFromApproximateAge({ years: 1, months: 2 }, today)).toBe(
      "2025-10",
    );
    expect(
      birthDateFromApproximateAge({ years: 0, months: 11 }, "2026-03-17"),
    ).toBe("2025-04");
  });

  it("ciò che produce è una data accettata", () => {
    const born = birthDateFromApproximateAge({ years: 0, months: 0 }, today);
    expect(birthDateProblem(born, today)).toBeNull();
  });
});
