import { describe, expect, it } from "vitest";
import {
  ANALYTICAL_CONSTITUENT_ORDER,
  ANALYTICAL_CONSTITUENT_UNITS,
  analyticalConstituentRows,
} from "./analyticalConstituents.js";

describe("analyticalConstituentRows", () => {
  it("prints every measured line of the contract, once, in the order of the label", () => {
    expect(ANALYTICAL_CONSTITUENT_ORDER).toEqual([
      "protein",
      "fat",
      "fibre",
      "ash",
      "moisture",
      "carbohydrateEstimate",
      "energyKcalPer100g",
    ]);
    // A line added to the contract has to be given a place, not only a unit.
    expect([...ANALYTICAL_CONSTITUENT_ORDER].sort()).toEqual(
      Object.keys(ANALYTICAL_CONSTITUENT_UNITS).sort(),
    );
  });

  it("reads the energy in kcal and everything else in percent", () => {
    const rows = analyticalConstituentRows({
      basis: "per_100g",
      protein: 32,
      fat: 16,
      energyKcalPer100g: 372,
    });

    expect(rows).toEqual([
      { key: "protein", value: 32, unit: "percent" },
      { key: "fat", value: 16, unit: "percent" },
      { key: "fibre", value: null, unit: "percent" },
      { key: "ash", value: null, unit: "percent" },
      { key: "moisture", value: null, unit: "percent" },
      { key: "carbohydrateEstimate", value: null, unit: "percent" },
      { key: "energyKcalPer100g", value: 372, unit: "kcal" },
    ]);
  });

  it("keeps a declared zero, which is not an undeclared value", () => {
    const rows = analyticalConstituentRows({ basis: "per_100g", fibre: 0 });

    expect(rows.find((row) => row.key === "fibre")?.value).toBe(0);
  });
});
