/**
 * The builder stitches; it does not compute. These tests exist to catch the day
 * somebody adds a number to it.
 */
import { describe, expect, it } from "vitest";
import { EvaluationSchema, scoreRecipe } from "@nutrevo/contracts";
import { buildEvaluation, scoreProduct } from "./evaluationBuilder.js";
import { aStoredProduct } from "../test/factories.js";

const PRODUCT = aStoredProduct();

describe("buildEvaluation", () => {
  it("copies the engine's numbers, every one of them", () => {
    const expected = scoreRecipe({
      species: PRODUCT.species,
      form: PRODUCT.form,
      lifeStage: PRODUCT.lifeStage,
      recipe: PRODUCT.recipe,
      analyticalConstituents: PRODUCT.analyticalConstituents,
    });

    const built = buildEvaluation({
      productId: PRODUCT.id,
      product: PRODUCT,
      rationale: "Pollo fresco in prima posizione.",
      rationaleSource: "ai",
    });

    expect(built.overallScore).toBe(expected.overallScore);
    expect(built.grade).toBe(expected.grade);
    expect(built.band).toBe(expected.band);
    expect(built.criteria).toStrictEqual(expected.criteria);
    expect(built.additives).toStrictEqual(expected.additives);
    expect(built.flags).toStrictEqual(expected.flags);
    expect(built.scoringVersion).toBe(expected.scoringVersion);
  });

  it("produces an Evaluation the contract accepts", () => {
    const built = buildEvaluation({
      productId: PRODUCT.id,
      product: PRODUCT,
      rationale: "Pollo fresco in prima posizione.",
      rationaleSource: "ai",
    });

    const parsed = EvaluationSchema.parse({
      ...built,
      id: "6710f2b1c8a4e2b9d1f0a3c9",
      createdAt: "2026-03-14T08:00:00.000Z",
    });

    expect(parsed.criteria).toHaveLength(7);
    expect(parsed.version).toBe(1);
  });

  it("is the first version unless it is told otherwise", () => {
    const next = buildEvaluation({
      productId: PRODUCT.id,
      product: PRODUCT,
      rationale: "Riscritta da un revisore.",
      rationaleSource: "human",
      version: 2,
      supersedes: "6710f2b1c8a4e2b9d1f0a3c9",
    });

    expect(next.version).toBe(2);
    expect(next.supersedes).toBe("6710f2b1c8a4e2b9d1f0a3c9");
    expect(next.rationaleSource).toBe("human");
  });

  it("gives the same evaluation for the same recipe, twice", () => {
    // The promise the whole design rests on: no clock, no randomness, no order of
    // `Object.keys` inside the path from a recipe to a grade.
    const first = buildEvaluation({
      productId: PRODUCT.id,
      product: PRODUCT,
      rationale: "Una frase.",
      rationaleSource: "ai",
    });
    const second = buildEvaluation({
      productId: PRODUCT.id,
      product: PRODUCT,
      rationale: "Una frase.",
      rationaleSource: "ai",
    });

    expect(first).toStrictEqual(second);
  });

  it("carries no sentence into the numbers: the rationale is the only thing it adds", () => {
    const withOne = buildEvaluation({
      productId: PRODUCT.id,
      product: PRODUCT,
      rationale: "Una frase.",
      rationaleSource: "ai",
    });
    const withAnother = buildEvaluation({
      productId: PRODUCT.id,
      product: PRODUCT,
      rationale: "Tutt'altra frase, molto più lunga e diversa.",
      rationaleSource: "human",
    });

    expect(withAnother.overallScore).toBe(withOne.overallScore);
    expect(withAnother.criteria).toStrictEqual(withOne.criteria);
  });
});

describe("scoreProduct", () => {
  it("is `scoreRecipe` and nothing else", () => {
    expect(scoreProduct(PRODUCT)).toStrictEqual(
      scoreRecipe({
        species: PRODUCT.species,
        form: PRODUCT.form,
        lifeStage: PRODUCT.lifeStage,
        recipe: PRODUCT.recipe,
        analyticalConstituents: PRODUCT.analyticalConstituents,
      }),
    );
  });
});
