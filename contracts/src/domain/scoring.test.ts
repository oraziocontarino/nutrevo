/**
 * The scoring engine, proved as a table: recipes in, scores and grade out.
 *
 * Two things matter more than any single number here. The seven weights must add up
 * to exactly 1, or the overall score means nothing; and the same recipe must give the
 * same result twice, or the backend that computes a grade and the frontend that
 * explains it would tell two different stories.
 */
import { describe, expect, it } from "vitest";
import {
  CRITERION_DIRECTIONS,
  CRITERION_LABEL_KEYS_BY_LEVEL,
  CRITERION_UNITS,
  CRITERION_WEIGHTS,
  SCORING_VERSION,
  carbohydrateFromConstituents,
  criterionScale,
  detectAdditives,
  dryMatterOf,
  energyFromConstituents,
  flagIngredients,
  levelForValue,
  scoreRecipe,
  type ScoreInput,
} from "./scoring.js";
import type { IngredientCategory } from "./ingredients.js";
import {
  SCORE_CRITERIA,
  type CriterionLevel,
  type ScoreCriterion,
} from "../schemas/evaluation.js";
import {
  AnalyticalConstituentsSchema,
  LifeStageSchema,
  ProductFormSchema,
  RecipeSchema,
  SpeciesSchema,
  type AnalyticalConstituents,
  type Ingredient,
  type Recipe,
} from "../schemas/product.js";

/* ------------------------------------------------------------------ fixtures */

function ingredient(
  name: string,
  position: number,
  category: IngredientCategory,
  isNamedSource: boolean,
  percentage?: number,
): Ingredient {
  return {
    name,
    position,
    category,
    isNamedSource,
    ...(percentage === undefined ? {} : { percentage }),
  };
}

/** A label that says a lot and is made of good things. */
const EXCELLENT_RECIPE: Recipe = {
  ingredients: [
    ingredient("Carne fresca di pollo", 1, "named_meat", true, 32),
    ingredient("Farina di pollo", 2, "meat_meal", true, 22),
    ingredient("Riso integrale", 3, "grain", false, 15),
    ingredient("Grasso di pollo", 4, "fat_oil", false, 8),
    ingredient("Polpa di barbabietola", 5, "fibre", false, 3),
    ingredient("Mela", 6, "fruit", false, 2),
    ingredient("Vitamine e minerali", 7, "vitamin_mineral", false),
    ingredient("Tocoferoli", 8, "additive_natural", false),
  ],
  declaredPercentageCoverage: 95,
};

const EXCELLENT_CONSTITUENTS: AnalyticalConstituents = {
  basis: "per_100g",
  protein: 32,
  fat: 18,
  fibre: 3,
  ash: 7,
  moisture: 12,
  energyKcalPer100g: 350,
};

/** A label that says almost nothing and is made of almost nothing. */
const POOR_RECIPE: Recipe = {
  ingredients: [
    ingredient("Mais", 1, "refined_grain", false),
    ingredient("Carni e derivati", 2, "animal_by_product", false),
    ingredient("Farina di frumento", 3, "refined_grain", false),
    ingredient("Grassi animali", 4, "fat_oil", false),
    ingredient("Zucchero", 5, "sweetener", false),
    ingredient("BHA", 6, "preservative_artificial", false),
    ingredient("Coloranti", 7, "additive_artificial", false),
  ],
  declaredPercentageCoverage: 0,
};

const POOR_CONSTITUENTS: AnalyticalConstituents = {
  basis: "per_100g",
  protein: 18,
  fat: 8,
  moisture: 10,
  energyKcalPer100g: 480,
};

const EXCELLENT_DRY_DOG: ScoreInput = {
  recipe: EXCELLENT_RECIPE,
  analyticalConstituents: EXCELLENT_CONSTITUENTS,
  species: "dog",
  form: "dry",
  lifeStage: "adult",
};

const POOR_DRY_DOG: ScoreInput = {
  recipe: POOR_RECIPE,
  analyticalConstituents: POOR_CONSTITUENTS,
  species: "dog",
  form: "dry",
  lifeStage: "adult",
};

/** A record with every criterion in it, so no key can be quietly missing. */
function emptyRecord<Value>(fill: Value): Record<ScoreCriterion, Value> {
  return {
    ingredientQuality: fill,
    proteinSource: fill,
    transparency: fill,
    nutritionalAdequacy: fill,
    carbohydrateLoad: fill,
    additives: fill,
    energyDensity: fill,
  };
}

/** The score of one criterion, by name, for a readable table. */
function scoresByCriterion(input: ScoreInput): Record<ScoreCriterion, number> {
  const scores = emptyRecord(-1);
  for (const entry of scoreRecipe(input).criteria) {
    scores[entry.criterion] = entry.score;
  }
  return scores;
}

/** The level of one criterion, by name. */
function levelsByCriterion(
  input: ScoreInput,
): Record<ScoreCriterion, CriterionLevel | "missing"> {
  const levels = emptyRecord<CriterionLevel | "missing">("missing");
  for (const entry of scoreRecipe(input).criteria) {
    levels[entry.criterion] = entry.level;
  }
  return levels;
}

/* ------------------------------------------------------------------- weights */

describe("CRITERION_WEIGHTS", () => {
  it("adds up to exactly 1", () => {
    const total = SCORE_CRITERIA.reduce(
      (sum, criterion) => sum + CRITERION_WEIGHTS[criterion],
      0,
    );
    // Exactly, with no epsilon: the weights are sixteenths on purpose.
    expect(total).toBe(1);
  });

  it("gives every criterion a weight, a direction, a unit and its labels", () => {
    for (const criterion of SCORE_CRITERIA) {
      expect(CRITERION_WEIGHTS[criterion]).toBeGreaterThan(0);
      expect(CRITERION_WEIGHTS[criterion]).toBeLessThanOrEqual(1);
      expect(["positive", "negative"]).toContain(
        CRITERION_DIRECTIONS[criterion],
      );
      expect(CRITERION_UNITS[criterion]).toBeDefined();
      for (const level of ["good", "moderate", "bad", "unknown"] as const) {
        expect(CRITERION_LABEL_KEYS_BY_LEVEL[criterion][level]).toContain(
          `${criterion}.`,
        );
      }
    }
  });

  it("holds the seven criteria and nothing else", () => {
    expect(Object.keys(CRITERION_WEIGHTS).sort()).toEqual(
      [...SCORE_CRITERIA].sort(),
    );
    expect(SCORE_CRITERIA).toHaveLength(7);
  });
});

/* -------------------------------------------------------------------- scales */

describe("criterionScale", () => {
  const contexts = SpeciesSchema.options.flatMap((species) =>
    ProductFormSchema.options.flatMap((form) =>
      LifeStageSchema.options.map((lifeStage) => ({
        species,
        form,
        lifeStage,
      })),
    ),
  );

  it("declares a scale for every criterion, in every context", () => {
    for (const criterion of SCORE_CRITERIA) {
      for (const context of contexts) {
        expect(criterionScale(criterion, context).bands.length).toBeGreaterThan(
          0,
        );
      }
    }
  });

  it("covers its axis with bands that neither overlap nor leave a gap", () => {
    for (const criterion of SCORE_CRITERIA) {
      for (const context of contexts) {
        const scale = criterionScale(criterion, context);
        const where = `${criterion} ${context.species}/${context.form}/${context.lifeStage}`;

        expect(scale.bands[0]?.from, where).toBe(scale.min);

        scale.bands.forEach((band, index) => {
          const next = scale.bands[index + 1];
          if (next === undefined) {
            // The last band ends at the axis, or runs past it when it is open.
            expect(band.to, where).toBe(scale.openEnded ? null : scale.max);
            return;
          }
          expect(band.to, where).not.toBeNull();
          expect(band.to, where).toBe(next.from);
          expect(band.to ?? 0, where).toBeGreaterThan(band.from);
        });
      }
    }
  });

  it("puts every value of the axis in exactly one band", () => {
    for (const criterion of SCORE_CRITERIA) {
      const scale = criterionScale(criterion, {
        species: "dog",
        form: "dry",
        lifeStage: "adult",
      });

      const levels = scale.bands.map((band) => band.level);

      for (let step = 0; step < 20; step += 1) {
        // Strictly inside the axis: the closed end is the one point a half open
        // band cannot hold, and `levelForValue` is what answers for it.
        const value = scale.min + ((scale.max - scale.min) * step) / 20;
        const matching = scale.bands.filter(
          (band) => value >= band.from && (band.to === null || value < band.to),
        );
        expect(matching, `${criterion} at ${String(value)}`).toHaveLength(1);
        expect(levelForValue(scale, value)).toBe(matching[0]?.level);
      }

      // Both ends, and past the end, always get a level of this very scale.
      for (const value of [scale.min, scale.max, scale.max * 2, -1]) {
        expect(levels, `${criterion} at ${String(value)}`).toContain(
          levelForValue(scale, value),
        );
      }
    }
  });

  it("tightens the carbohydrate axis for cats, who are obligate carnivores", () => {
    const dog = criterionScale("carbohydrateLoad", {
      species: "dog",
      form: "dry",
      lifeStage: "adult",
    });
    const cat = criterionScale("carbohydrateLoad", {
      species: "cat",
      form: "dry",
      lifeStage: "adult",
    });

    expect(cat.max).toBeLessThan(dog.max);
    expect(cat.bands[1]?.from ?? 0).toBeLessThan(dog.bands[1]?.from ?? 0);
  });
});

/* --------------------------------------------------------------- the engine */

describe("scoreRecipe", () => {
  it("gives the same recipe the same score, every time", () => {
    const first = scoreRecipe(EXCELLENT_DRY_DOG);
    const second = scoreRecipe(EXCELLENT_DRY_DOG);
    expect(second).toEqual(first);

    const poorFirst = scoreRecipe(POOR_DRY_DOG);
    const poorSecond = scoreRecipe(POOR_DRY_DOG);
    expect(poorSecond).toEqual(poorFirst);
  });

  it("answers all seven criteria, in the order of SCORE_CRITERIA", () => {
    const result = scoreRecipe(EXCELLENT_DRY_DOG);
    expect(result.criteria.map((entry) => entry.criterion)).toEqual([
      ...SCORE_CRITERIA,
    ]);
    expect(result.scoringVersion).toBe(SCORING_VERSION);
  });

  it("gives a very good food an A", () => {
    const result = scoreRecipe(EXCELLENT_DRY_DOG);
    expect(result.grade).toBe("A");
    expect(result.band).toBe("excellent");
    expect(result.overallScore).toBeGreaterThanOrEqual(85);
  });

  it("gives a very poor food an E", () => {
    const result = scoreRecipe(POOR_DRY_DOG);
    expect(result.grade).toBe("E");
    expect(result.band).toBe("bad");
    expect(result.overallScore).toBeLessThan(40);
  });

  it("scores the good food criterion by criterion", () => {
    expect(scoresByCriterion(EXCELLENT_DRY_DOG)).toEqual(EXCELLENT_SCORES);
    expect(levelsByCriterion(EXCELLENT_DRY_DOG)).toEqual(EXCELLENT_LEVELS);
  });

  it("scores the poor food criterion by criterion", () => {
    expect(scoresByCriterion(POOR_DRY_DOG)).toEqual(POOR_SCORES);
    expect(levelsByCriterion(POOR_DRY_DOG)).toEqual(POOR_LEVELS);
  });

  it("weighs the criteria into the overall score and nothing else", () => {
    const result = scoreRecipe(EXCELLENT_DRY_DOG);
    const expected = Math.round(
      result.criteria.reduce(
        (total, entry) => total + entry.score * entry.weight,
        0,
      ),
    );
    expect(result.overallScore).toBe(expected);
  });

  it("carries, for every criterion, everything the sheet draws", () => {
    for (const entry of scoreRecipe(EXCELLENT_DRY_DOG).criteria) {
      expect(entry.weight).toBe(CRITERION_WEIGHTS[entry.criterion]);
      expect(entry.direction).toBe(CRITERION_DIRECTIONS[entry.criterion]);
      expect(entry.scale).not.toBeNull();
      expect(entry.labelKey.startsWith(`${entry.criterion}.`)).toBe(true);
      expect(entry.findings.length).toBeGreaterThan(0);
      if (entry.measured !== null) {
        expect(entry.measured.unit).toBe(CRITERION_UNITS[entry.criterion]);
        expect(entry.level).toBe(
          levelForValue(
            entry.scale ?? { min: 0, max: 0, openEnded: false, bands: [] },
            entry.measured.value,
          ),
        );
      }
    }
  });

  it("says it could not measure a criterion instead of guessing", () => {
    const result = scoreRecipe({
      ...POOR_DRY_DOG,
      analyticalConstituents: { basis: "per_100g" },
    });

    const energy = result.criteria.find(
      (entry) => entry.criterion === "energyDensity",
    );
    expect(energy?.measured).toBeNull();
    expect(energy?.labelKey).toBe("energyDensity.unknown");
    expect(energy?.findings).toContain("energy_not_declared");

    const protein = result.criteria.find(
      (entry) => entry.criterion === "proteinSource",
    );
    expect(protein?.measured).toBeNull();
    expect(protein?.findings).toContain("protein_not_declared");
  });

  it("answers a recipe the schema would refuse without throwing", () => {
    const result = scoreRecipe({
      ...EXCELLENT_DRY_DOG,
      recipe: { ingredients: [], declaredPercentageCoverage: 0 },
    });
    expect(result.overallScore).toBeGreaterThanOrEqual(0);
    expect(result.criteria).toHaveLength(7);
    expect(
      result.criteria.find((entry) => entry.criterion === "ingredientQuality")
        ?.findings,
    ).toContain("recipe_empty");
  });

  it("produces an evaluation body the contract accepts", () => {
    expect(() => RecipeSchema.parse(EXCELLENT_RECIPE)).not.toThrow();
    expect(() =>
      AnalyticalConstituentsSchema.parse(EXCELLENT_CONSTITUENTS),
    ).not.toThrow();
  });
});

/** What the good food scores, criterion by criterion. */
const EXCELLENT_SCORES: Record<ScoreCriterion, number> = {
  ingredientQuality: 84,
  proteinSource: 95,
  transparency: 97,
  nutritionalAdequacy: 100,
  carbohydrateLoad: 100,
  additives: 100,
  energyDensity: 100,
};

const EXCELLENT_LEVELS: Record<ScoreCriterion, CriterionLevel> = {
  ingredientQuality: "good",
  proteinSource: "good",
  transparency: "good",
  nutritionalAdequacy: "good",
  carbohydrateLoad: "good",
  additives: "good",
  energyDensity: "good",
};

/** What the poor food scores, criterion by criterion. */
const POOR_SCORES: Record<ScoreCriterion, number> = {
  ingredientQuality: 11,
  proteinSource: 0,
  transparency: 18,
  nutritionalAdequacy: 75,
  carbohydrateLoad: 13,
  additives: 30,
  energyDensity: 49,
};

const POOR_LEVELS: Record<ScoreCriterion, CriterionLevel> = {
  ingredientQuality: "bad",
  proteinSource: "bad",
  transparency: "bad",
  nutritionalAdequacy: "moderate",
  carbohydrateLoad: "bad",
  additives: "bad",
  energyDensity: "moderate",
};

/* ------------------------------------------------- the panel and the additives */

describe("the analytical panel", () => {
  it("takes the carbohydrate by difference when it is not declared", () => {
    expect(carbohydrateFromConstituents(EXCELLENT_CONSTITUENTS)).toBe(28);
    expect(
      carbohydrateFromConstituents({ basis: "per_100g", protein: 30 }),
    ).toBeNull();
  });

  it("prefers a declared carbohydrate to its own arithmetic", () => {
    expect(
      carbohydrateFromConstituents({
        ...EXCELLENT_CONSTITUENTS,
        carbohydrateEstimate: 12,
      }),
    ).toBe(12);
  });

  it("reads the dry matter from the moisture, or from the form", () => {
    expect(dryMatterOf({ basis: "per_100g", moisture: 8 }, "dry")).toBe(92);
    expect(dryMatterOf({ basis: "per_100g" }, "wet")).toBe(20);
  });

  it("estimates the energy from the macronutrients when the label is silent", () => {
    const estimated = energyFromConstituents({
      basis: "per_100g",
      protein: 32,
      fat: 18,
      fibre: 3,
      ash: 7,
      moisture: 12,
    });
    expect(estimated?.declared).toBe(false);
    expect(estimated?.value).toBe(3.5 * 32 + 8.5 * 18 + 3.5 * 28);

    expect(energyFromConstituents(EXCELLENT_CONSTITUENTS)).toEqual({
      value: 350,
      declared: true,
    });
    expect(energyFromConstituents({ basis: "per_100g" })).toBeNull();
  });
});

describe("detectAdditives", () => {
  it("gives every added substance a card, in the order of the label", () => {
    expect(detectAdditives(POOR_RECIPE)).toEqual([
      {
        code: "zucchero",
        name: "Zucchero",
        category: "sweetener",
        risk: "moderate",
        descriptionKey: "additive.zucchero",
      },
      {
        code: "bha",
        name: "BHA",
        category: "preservative",
        risk: "high",
        descriptionKey: "additive.bha",
      },
      {
        code: "coloranti",
        name: "Coloranti",
        category: "colour",
        risk: "moderate",
        descriptionKey: "additive.coloranti",
      },
    ]);
  });

  it("does not hold a natural antioxidant against the food", () => {
    const additives = detectAdditives(EXCELLENT_RECIPE);
    expect(additives).toHaveLength(1);
    expect(additives[0]?.category).toBe("antioxidant");
    expect(additives[0]?.risk).toBe("none");
  });

  it("reads the E number of a label when it carries one", () => {
    const additives = detectAdditives({
      ingredients: [
        ingredient(
          "Butilidrossianisolo (E320)",
          1,
          "preservative_artificial",
          false,
        ),
      ],
      declaredPercentageCoverage: 0,
    });
    expect(additives[0]?.code).toBe("e320");
    expect(additives[0]?.descriptionKey).toBe("additive.e320");
  });
});

describe("flagIngredients", () => {
  it("flags what is not an additive, and leaves the additives to their cards", () => {
    expect(flagIngredients(POOR_RECIPE)).toEqual([
      {
        ingredientName: "Mais",
        severity: "info",
        code: "refined_grain",
      },
      {
        ingredientName: "Carni e derivati",
        severity: "caution",
        code: "unnamed_animal_by_product",
      },
      {
        ingredientName: "Farina di frumento",
        severity: "info",
        code: "refined_grain",
      },
    ]);
  });

  it("says nothing about a recipe that has nothing to say", () => {
    expect(flagIngredients(EXCELLENT_RECIPE)).toEqual([]);
  });
});
