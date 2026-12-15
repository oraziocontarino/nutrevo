/**
 * The explanation is allowed to read, group and order. It is not allowed to decide.
 *
 * The scale below is deliberately absurd — a negative start, a band boundary at 3.5,
 * an open end at 817 — because an implementation that quietly recomputed bands would
 * produce something tidier, and the test would see it.
 */
import { describe, expect, it } from "vitest";
import { SCORE_CRITERIA } from "@nutrevo/contracts";
import { aCriterionScore, anEvaluation, anOddScale } from "../test/fixtures.js";
import { explainScore } from "./useScoreExplanation.js";

describe("explainScore", () => {
  it("puts all seven criteria in one of the two sections, and only one", () => {
    const explanation = explainScore(anEvaluation());

    expect(explanation.positive).toHaveLength(4);
    expect(explanation.negative).toHaveLength(3);
    expect(
      [...explanation.positive, ...explanation.negative]
        .map((row) => row.criterion)
        .sort(),
    ).toEqual([...SCORE_CRITERIA].sort());
  });

  it("reads `direction` from the contract instead of guessing it", () => {
    // The same criterion, declared on the other side by the engine.
    const evaluation = anEvaluation({
      criteria: SCORE_CRITERIA.map((criterion) =>
        aCriterionScore(criterion, {
          direction: criterion === "additives" ? "positive" : "negative",
        }),
      ),
    });

    const explanation = explainScore(evaluation);

    expect(explanation.positive.map((row) => row.criterion)).toEqual([
      "additives",
    ]);
    expect(explanation.negative).toHaveLength(6);
  });

  it("hands over `level`, `measured` and `scale` exactly as the contract sent them", () => {
    const odd = aCriterionScore("energyDensity", {
      level: "moderate",
      measured: { value: 612, unit: "kcal" },
      scale: anOddScale,
    });
    const evaluation = anEvaluation({
      criteria: SCORE_CRITERIA.map((criterion) =>
        criterion === "energyDensity" ? odd : aCriterionScore(criterion),
      ),
    });

    const row = explainScore(evaluation).negative.find(
      (candidate) => candidate.criterion === "energyDensity",
    );

    expect(row?.level).toBe("moderate");
    expect(row?.measured).toEqual({ value: 612, unit: "kcal" });
    // Not a band is rebuilt, not a threshold is rounded.
    expect(row?.scale).toEqual(anOddScale);
  });

  it("keeps a criterion the label said nothing about, with its nulls", () => {
    const evaluation = anEvaluation({
      criteria: SCORE_CRITERIA.map((criterion) =>
        aCriterionScore(criterion, {
          ...(criterion === "transparency" && {
            measured: null,
            scale: null,
            labelKey: "transparency.unknown",
          }),
        }),
      ),
    });

    const row = explainScore(evaluation).positive.find(
      (candidate) => candidate.criterion === "transparency",
    );

    expect(row?.measured).toBeNull();
    expect(row?.scale).toBeNull();
  });

  it("orders each section by weight, heaviest first", () => {
    const explanation = explainScore(anEvaluation());

    expect(explanation.positive.map((row) => row.criterion)).toEqual([
      "ingredientQuality",
      "proteinSource",
      "transparency",
      "nutritionalAdequacy",
    ]);
    const weights = explanation.negative.map((row) => row.weight);
    expect([...weights].sort((left, right) => right - left)).toEqual(weights);
  });

  it("takes the total, the grade and the band from the evaluation, not from the criteria", () => {
    const explanation = explainScore(
      anEvaluation({ overallScore: 57, grade: "C", band: "mediocre" }),
    );

    expect(explanation.total).toBe(57);
    expect(explanation.grade).toBe("C");
    expect(explanation.bandKey).toBe("mediocre");
  });

  it("names as drivers the criteria that pulled the total furthest", () => {
    const evaluation = anEvaluation({
      overallScore: 70,
      criteria: SCORE_CRITERIA.map((criterion) =>
        aCriterionScore(criterion, {
          score: criterion === "ingredientQuality" ? 10 : 70,
        }),
      ),
    });

    expect(explainScore(evaluation).topDrivers[0]).toBe("ingredientQuality");
  });

  it("returns keys, never a sentence", () => {
    const explanation = explainScore(anEvaluation());

    for (const row of [...explanation.positive, ...explanation.negative]) {
      expect(row.labelKey).toMatch(/^[a-zA-Z]+\.[a-zA-Z]+$/);
    }
  });
});
