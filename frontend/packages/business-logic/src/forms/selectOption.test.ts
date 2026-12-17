import { describe, expect, it } from "vitest";
import {
  AdditiveRiskSchema,
  LifeStageSchema,
  PetIconKeySchema,
  ProductTargetSchema,
  ScoreCriterionSchema,
  SpeciesSchema,
} from "@nutrevo/contracts";
import {
  additiveRiskOf,
  criterionOf,
  lifeStageOf,
  petIconKeyOf,
  productTargetOf,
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

  it("riconosce le esigenze e i disegni degli animali", () => {
    for (const value of ProductTargetSchema.options) {
      expect(productTargetOf(value)).toBe(value);
    }
    for (const value of PetIconKeySchema.options) {
      expect(petIconKeyOf(value)).toBe(value);
    }
    expect(productTargetOf("vegano")).toBeUndefined();
    expect(petIconKeyOf("drago_1")).toBeUndefined();
    expect(petIconKeyOf(null)).toBeUndefined();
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
