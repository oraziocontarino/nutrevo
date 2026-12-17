/**
 * Le due piccole regole pure che stanno fra ciò che si scrive in un campo e ciò che il
 * contratto accetta: il peso con la virgola, e la data di nascita che cambia precisione.
 */
import { describe, expect, it } from "vitest";
import {
  birthDateInMode,
  birthModeFromKey,
  birthModeOf,
  localDateOf,
  parseWeightInput,
  weightInputOf,
} from "./petInput.js";

describe("parseWeightInput", () => {
  it.each([
    ["4.2", 4.2],
    ["4,2", 4.2],
    [" 12 ", 12],
    ["0,5", 0.5],
  ] as const)("«%s» è %s", (text, expected) => {
    expect(parseWeightInput(text)).toBe(expected);
  });

  it.each(["", "  ", "abc", "4,2,1", "4 kg"])("«%s» non è un peso", (text) => {
    expect(parseWeightInput(text)).toBeNaN();
  });
});

describe("weightInputOf", () => {
  it("scrive il peso come lo scrive chi lo legge: con la virgola", () => {
    expect(weightInputOf(4.2)).toBe("4,2");
    expect(weightInputOf(12)).toBe("12");
  });
});

describe("birthDateInMode", () => {
  it("passando a una precisione minore taglia la data", () => {
    expect(birthDateInMode("2019-05-14", "month")).toBe("2019-05");
    expect(birthDateInMode("2019-05-14", "year")).toBe("2019");
    expect(birthDateInMode("2019-05", "year")).toBe("2019");
  });

  it("passando a una precisione maggiore la lascia com'è, e la validazione chiede il resto", () => {
    expect(birthDateInMode("2019", "day")).toBe("2019");
    expect(birthDateInMode("2019-05", "day")).toBe("2019-05");
  });

  it("l'età approssimativa non ha una data finché non la si dà", () => {
    expect(birthDateInMode("2019-05-14", "approximate")).toBe("2019-05-14");
  });
});

describe("birthModeOf", () => {
  it.each([
    ["2019-05-14", "day"],
    ["2019-05", "month"],
    ["2019", "year"],
    ["", "day"],
    ["boh", "day"],
  ] as const)("%s si presenta in modo %s", (birthDate, mode) => {
    expect(birthModeOf(birthDate)).toBe(mode);
  });
});

describe("localDateOf", () => {
  it("è il giorno di chi guarda, non quello di Greenwich", () => {
    // Le 00:30 del 18 dicembre in Italia sono le 23:30 del 17 a Greenwich.
    expect(localDateOf(new Date(2026, 11, 18, 0, 30))).toBe("2026-12-18");
    expect(localDateOf(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});

describe("birthModeFromKey", () => {
  it.each(["day", "month", "year", "approximate"] as const)(
    "«%s» è una scelta del menù",
    (key) => {
      expect(birthModeFromKey(key)).toBe(key);
    },
  );

  it("niente e ciò che non è una scelta non sono una scelta", () => {
    expect(birthModeFromKey(null)).toBeUndefined();
    expect(birthModeFromKey("week")).toBeUndefined();
  });
});
