import { describe, expect, it } from "vitest";
import {
  AdditiveRiskSchema,
  LifeStageSchema,
  ScoreCriterionSchema,
  SpeciesSchema,
} from "@nutrevo/contracts";
import {
  additiveRiskOf,
  criterionOf,
  lifeStageOf,
  speciesOf,
} from "./selectOption.js";

describe("selectOption", () => {
  it("riconosce ogni valore del contratto", () => {
    for (const value of ScoreCriterionSchema.options) {
      expect(criterionOf(value)).toBe(value);
    }
    for (const value of SpeciesSchema.options) {
      expect(speciesOf(value)).toBe(value);
    }
    for (const value of LifeStageSchema.options) {
      expect(lifeStageOf(value)).toBe(value);
    }
    for (const value of AdditiveRiskSchema.options) {
      expect(additiveRiskOf(value)).toBe(value);
    }
  });

  it("scarta ciò che il contratto non conosce", () => {
    expect(criterionOf("inventato")).toBeNull();
    expect(speciesOf("criceto")).toBeUndefined();
    expect(lifeStageOf("")).toBeUndefined();
    expect(additiveRiskOf("altissimo")).toBeUndefined();
  });

  it("tratta il «niente scelto» del Select come niente", () => {
    expect(criterionOf(null)).toBeNull();
    expect(speciesOf(null)).toBeUndefined();
    expect(lifeStageOf(null)).toBeUndefined();
    expect(additiveRiskOf(null)).toBeUndefined();
  });
});
