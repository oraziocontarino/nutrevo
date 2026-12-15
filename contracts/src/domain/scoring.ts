/**
 * The scoring engine: the whole judgement of a recipe, in one place.
 *
 * The backend calls it to compute a score, the frontend calls it again to explain one.
 * One implementation, or the explanation and the grade drift apart.
 *
 * **Pure.** No `Date.now()`, no `Math.random()`, no network, no dependency on the
 * order of `Object.keys`: the criteria are always walked in the order of
 * `SCORE_CRITERIA`. The same recipe gives the same score, here, on the server and in a
 * test.
 *
 * Every criterion is a small named function. It answers a score from 0 to 100, a list
 * of stable keys, and the **one value that was measured** on the product. The bands it
 * is drawn against are declared here too, and they are the same ones the engine uses
 * to pick the level: the client draws the bar without ever holding a threshold.
 *
 * Every value of the analytical panel is read per 100 g of food as sold.
 */
import { toGrade, toScoreBand } from "./grade.js";
import {
  classifyIngredient,
  isAnimalProteinCategory,
  isCarbohydrateCategory,
  normalizeIngredientName,
  type IngredientCategory,
} from "./ingredients.js";
import type {
  Additive,
  AdditiveCategory,
  AdditiveRisk,
} from "../schemas/additive.js";
import {
  SCORE_CRITERIA,
  type CriterionDirection,
  type CriterionLabelKey,
  type CriterionLevel,
  type CriterionScale,
  type CriterionScore,
  type FindingCode,
  type Grade,
  type IngredientFlag,
  type MeasureUnit,
  type Measurement,
  type ScaleBand,
  type ScoreBand,
  type ScoreCriterion,
} from "../schemas/evaluation.js";
import type {
  AnalyticalConstituents,
  Ingredient,
  LifeStage,
  ProductForm,
  Recipe,
  Species,
} from "../schemas/product.js";

/**
 * Version of the rules below. It is stored on every evaluation, so a score computed a
 * year ago stays readable even once the thresholds have moved.
 */
export const SCORING_VERSION = "1.0.0";

/**
 * How much each criterion counts. The seven add up to **exactly** 1.
 *
 * They are all sixteenths, on purpose: in binary floating point the sum is exactly 1,
 * so the test can assert equality without an epsilon and the overall score never
 * drifts by a hundredth.
 */
export const CRITERION_WEIGHTS: Readonly<Record<ScoreCriterion, number>> = {
  ingredientQuality: 0.25,
  proteinSource: 0.1875,
  transparency: 0.125,
  nutritionalAdequacy: 0.125,
  carbohydrateLoad: 0.125,
  additives: 0.125,
  energyDensity: 0.0625,
};

/** Which half of the product sheet each criterion is shown in. */
export const CRITERION_DIRECTIONS: Readonly<
  Record<ScoreCriterion, CriterionDirection>
> = {
  ingredientQuality: "positive",
  proteinSource: "positive",
  transparency: "positive",
  nutritionalAdequacy: "positive",
  carbohydrateLoad: "negative",
  additives: "negative",
  energyDensity: "negative",
};

/** The unit each criterion is measured in. */
export const CRITERION_UNITS: Readonly<Record<ScoreCriterion, MeasureUnit>> = {
  ingredientQuality: "none",
  proteinSource: "percent",
  transparency: "percent",
  nutritionalAdequacy: "percent",
  carbohydrateLoad: "percent",
  additives: "count",
  energyDensity: "kcal",
};

/** The short verdict of each criterion, by level, as a stable key of `CRITERION_LABEL_KEYS`. */
export const CRITERION_LABEL_KEYS_BY_LEVEL: Readonly<
  Record<
    ScoreCriterion,
    Readonly<Record<CriterionLevel | "unknown", CriterionLabelKey>>
  >
> = {
  ingredientQuality: {
    good: "ingredientQuality.good",
    moderate: "ingredientQuality.mixed",
    bad: "ingredientQuality.poor",
    unknown: "ingredientQuality.unknown",
  },
  proteinSource: {
    good: "proteinSource.named",
    moderate: "proteinSource.mixed",
    bad: "proteinSource.generic",
    unknown: "proteinSource.unknown",
  },
  transparency: {
    good: "transparency.detailed",
    moderate: "transparency.partial",
    bad: "transparency.opaque",
    unknown: "transparency.unknown",
  },
  nutritionalAdequacy: {
    good: "nutritionalAdequacy.complete",
    moderate: "nutritionalAdequacy.acceptable",
    bad: "nutritionalAdequacy.insufficient",
    unknown: "nutritionalAdequacy.unknown",
  },
  carbohydrateLoad: {
    good: "carbohydrateLoad.low",
    moderate: "carbohydrateLoad.moderate",
    bad: "carbohydrateLoad.high",
    unknown: "carbohydrateLoad.unknown",
  },
  additives: {
    good: "additives.none",
    moderate: "additives.few",
    bad: "additives.many",
    unknown: "additives.unknown",
  },
  energyDensity: {
    good: "energyDensity.balanced",
    moderate: "energyDensity.rich",
    bad: "energyDensity.tooCaloric",
    unknown: "energyDensity.unknown",
  },
};

/** What one ingredient of each family is worth, before its position is weighed in. */
export const INGREDIENT_QUALITY_POINTS: Readonly<
  Record<IngredientCategory, number>
> = {
  named_meat: 100,
  meat_meal: 72,
  animal_by_product: 22,
  grain: 52,
  refined_grain: 22,
  legume: 55,
  vegetable: 72,
  fruit: 72,
  fat_oil: 58,
  fibre: 50,
  additive_artificial: 0,
  additive_natural: 55,
  vitamin_mineral: 62,
  preservative_artificial: 0,
  sweetener: 0,
  unknown: 38,
};

/** Families that make a poor opening for a recipe. */
const WEAK_FIRST_CATEGORIES: readonly IngredientCategory[] = [
  "animal_by_product",
  "refined_grain",
  "additive_artificial",
  "preservative_artificial",
  "sweetener",
];

/** The crude protein a label is expected to declare, by animal and by form. */
export const PROTEIN_TARGETS: Readonly<
  Record<Species, Readonly<Record<ProductForm, number>>>
> = {
  dog: { dry: 25, wet: 8, raw: 14, treat: 15, supplement: 10 },
  cat: { dry: 32, wet: 10, raw: 16, treat: 18, supplement: 12 },
};

/** Below `good` the load is fine, above `poor` it is heavy; `axisMax` is where the bar ends. */
export interface LoadThresholds {
  readonly good: number;
  readonly poor: number;
  readonly axisMax: number;
}

/** How much carbohydrate each form is allowed before it weighs on the score. */
export const CARBOHYDRATE_THRESHOLDS: Readonly<
  Record<ProductForm, LoadThresholds>
> = {
  dry: { good: 30, poor: 55, axisMax: 70 },
  wet: { good: 5, poor: 15, axisMax: 25 },
  raw: { good: 5, poor: 15, axisMax: 25 },
  treat: { good: 40, poor: 65, axisMax: 80 },
  supplement: { good: 40, poor: 70, axisMax: 90 },
};

/** Cats are obligate carnivores: the same thresholds, tightened. */
export const CARNIVORE_CARBOHYDRATE_FACTOR = 0.75;

/** How many kcal in 100 g each form carries before it is called too caloric. */
export const ENERGY_THRESHOLDS: Readonly<Record<ProductForm, LoadThresholds>> =
  {
    dry: { good: 360, poor: 560, axisMax: 800 },
    wet: { good: 90, poor: 140, axisMax: 200 },
    raw: { good: 150, poor: 250, axisMax: 350 },
    treat: { good: 300, poor: 450, axisMax: 650 },
    supplement: { good: 400, poor: 700, axisMax: 1000 },
  };

/** The least protein and fat, on a dry matter basis, by animal and life stage. */
export const NUTRIENT_MINIMUMS: Readonly<
  Record<
    Species,
    Readonly<
      Record<LifeStage, { readonly protein: number; readonly fat: number }>
    >
  >
> = {
  dog: {
    puppy_kitten: { protein: 22.5, fat: 8.5 },
    adult: { protein: 18, fat: 5.5 },
    senior: { protein: 18, fat: 5.5 },
    // `all` claims every stage, so it is held to the most demanding one.
    all: { protein: 22.5, fat: 8.5 },
  },
  cat: {
    puppy_kitten: { protein: 30, fat: 9 },
    adult: { protein: 26, fat: 9 },
    senior: { protein: 26, fat: 9 },
    all: { protein: 30, fat: 9 },
  },
};

/** The dry matter assumed when the label does not declare the moisture. */
export const DEFAULT_DRY_MATTER: Readonly<Record<ProductForm, number>> = {
  dry: 92,
  wet: 20,
  raw: 35,
  treat: 90,
  supplement: 95,
};

/** Above this much ash, on a dry matter basis, the mineral load is worth a word. */
export const MAX_ASH_DRY_MATTER = 10;

/** Where a criterion sits, for the thresholds that depend on the product. */
export interface ScaleContext {
  readonly species: Species;
  readonly form: ProductForm;
  readonly lifeStage: LifeStage;
}

/** What the engine is given to judge. */
export interface ScoreInput extends ScaleContext {
  readonly recipe: Recipe;
  readonly analyticalConstituents: AnalyticalConstituents;
}

/** What the engine answers, ready to be stored on an `Evaluation`. */
export interface ScoreResult {
  readonly overallScore: number;
  readonly grade: Grade;
  readonly band: ScoreBand;
  readonly criteria: CriterionScore[];
  readonly additives: Additive[];
  readonly flags: IngredientFlag[];
  readonly scoringVersion: string;
}

/** What one criterion answers before it is weighed and dressed. */
interface CriterionOutcome {
  readonly score: number;
  readonly findings: FindingCode[];
  /** The one value read on the product, or `null` when the label does not say. */
  readonly measured: number | null;
}

/** A whole score between 0 and 100. */
function clampScore(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(100, Math.max(0, Math.round(value)));
}

/** Two decimals, so a band boundary is a tidy number and always the same one. */
function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * How much an ingredient counts, by where it sits in the composition.
 *
 * A label lists ingredients by decreasing weight, so the first one says far more about
 * the food than the twentieth: the weight is `1 / position`.
 */
function positionWeight(position: number): number {
  return 1 / Math.max(1, position);
}

/** The share of the composition, by position, taken by carbohydrate families. */
function carbohydrateIngredientShare(
  ingredients: readonly Ingredient[],
): number {
  let carbohydrate = 0;
  let total = 0;
  for (const ingredient of ingredients) {
    const weight = positionWeight(ingredient.position);
    total += weight;
    if (isCarbohydrateCategory(ingredient.category)) {
      carbohydrate += weight;
    }
  }
  return total === 0 ? 0 : carbohydrate / total;
}

/**
 * The carbohydrate of the analytical panel: the declared estimate, or what is left
 * once everything else is taken out. `null` when the label does not say enough.
 */
export function carbohydrateFromConstituents(
  constituents: AnalyticalConstituents,
): number | null {
  if (constituents.carbohydrateEstimate !== undefined) {
    return constituents.carbohydrateEstimate;
  }

  const { protein, fat, fibre, ash, moisture } = constituents;
  if (
    protein === undefined ||
    fat === undefined ||
    fibre === undefined ||
    ash === undefined ||
    moisture === undefined
  ) {
    return null;
  }

  return round2(Math.max(0, 100 - (protein + fat + fibre + ash + moisture)));
}

/** The dry matter of the food, from the moisture or from the form it takes. */
export function dryMatterOf(
  constituents: AnalyticalConstituents,
  form: ProductForm,
): number {
  const fromMoisture =
    constituents.moisture === undefined ? null : 100 - constituents.moisture;
  if (fromMoisture === null || fromMoisture <= 0) {
    return DEFAULT_DRY_MATTER[form];
  }
  return fromMoisture;
}

/**
 * The energy of 100 g, declared or estimated with the modified Atwater factors pet
 * food is read with (3.5 kcal/g of protein and of carbohydrate, 8.5 of fat).
 */
export function energyFromConstituents(
  constituents: AnalyticalConstituents,
): { readonly value: number; readonly declared: boolean } | null {
  if (constituents.energyKcalPer100g !== undefined) {
    return { value: constituents.energyKcalPer100g, declared: true };
  }

  const carbohydrate = carbohydrateFromConstituents(constituents);
  const { protein, fat } = constituents;
  if (protein === undefined || fat === undefined || carbohydrate === null) {
    return null;
  }

  return {
    value: round2(3.5 * protein + 8.5 * fat + 3.5 * carbohydrate),
    declared: false,
  };
}

/* ------------------------------------------------------------------- the bands */

/** Bands for a measure where **less is better**: good, then moderate, then open bad. */
function bandsForLoad(thresholds: LoadThresholds): ScaleBand[] {
  return [
    { from: 0, to: round2(thresholds.good), level: "good" },
    {
      from: round2(thresholds.good),
      to: round2(thresholds.poor),
      level: "moderate",
    },
    { from: round2(thresholds.poor), to: null, level: "bad" },
  ];
}

/** Bands for a measure where **more is better**: bad, then moderate, then open good. */
function bandsForTarget(target: number): ScaleBand[] {
  return [
    { from: 0, to: round2(target * 0.8), level: "bad" },
    { from: round2(target * 0.8), to: round2(target), level: "moderate" },
    { from: round2(target), to: null, level: "good" },
  ];
}

/** Bands of a closed 0-100 index where more is better. */
function bandsForIndex(moderateFrom: number, goodFrom: number): ScaleBand[] {
  return [
    { from: 0, to: moderateFrom, level: "bad" },
    { from: moderateFrom, to: goodFrom, level: "moderate" },
    { from: goodFrom, to: 100, level: "good" },
  ];
}

/** The carbohydrate thresholds of a product, tightened for cats. */
export function carbohydrateThresholdsFor(
  context: ScaleContext,
): LoadThresholds {
  const base = CARBOHYDRATE_THRESHOLDS[context.form];
  const factor = context.species === "cat" ? CARNIVORE_CARBOHYDRATE_FACTOR : 1;
  return {
    good: round2(base.good * factor),
    poor: round2(base.poor * factor),
    axisMax: round2(base.axisMax * factor),
  };
}

/**
 * The axis a criterion is drawn on. Every criterion has one, and it is the same one
 * the engine reads the level from.
 */
export function criterionScale(
  criterion: ScoreCriterion,
  context: ScaleContext,
): CriterionScale {
  switch (criterion) {
    case "ingredientQuality":
      return {
        min: 0,
        max: 100,
        openEnded: false,
        bands: bandsForIndex(45, 70),
      };
    case "transparency":
      return {
        min: 0,
        max: 100,
        openEnded: false,
        bands: bandsForIndex(40, 75),
      };
    case "proteinSource": {
      const target = PROTEIN_TARGETS[context.species][context.form];
      return {
        min: 0,
        max: round2(target * 2),
        openEnded: true,
        bands: bandsForTarget(target),
      };
    }
    case "nutritionalAdequacy": {
      const minimum =
        NUTRIENT_MINIMUMS[context.species][context.lifeStage].protein;
      return {
        min: 0,
        max: round2(minimum * 2),
        openEnded: true,
        bands: [
          { from: 0, to: round2(minimum), level: "bad" },
          {
            from: round2(minimum),
            to: round2(minimum * 1.3),
            level: "moderate",
          },
          { from: round2(minimum * 1.3), to: null, level: "good" },
        ],
      };
    }
    case "carbohydrateLoad": {
      const thresholds = carbohydrateThresholdsFor(context);
      return {
        min: 0,
        max: thresholds.axisMax,
        openEnded: true,
        bands: bandsForLoad(thresholds),
      };
    }
    case "energyDensity": {
      const thresholds = ENERGY_THRESHOLDS[context.form];
      return {
        min: 0,
        max: thresholds.axisMax,
        openEnded: true,
        bands: bandsForLoad(thresholds),
      };
    }
    case "additives":
      return {
        min: 0,
        max: 5,
        openEnded: true,
        bands: [
          { from: 0, to: 1, level: "good" },
          { from: 1, to: 3, level: "moderate" },
          { from: 3, to: null, level: "bad" },
        ],
      };
  }
}

/** The band a value falls in, and so the colour of the dot. */
export function levelForValue(
  scale: CriterionScale,
  value: number,
): CriterionLevel {
  for (const band of scale.bands) {
    if (value >= band.from && (band.to === null || value < band.to)) {
      return band.level;
    }
  }

  // Below the first band or past a closed last one: take the nearest end.
  const first = scale.bands[0];
  const last = scale.bands[scale.bands.length - 1];
  if (first !== undefined && value < first.from) {
    return first.level;
  }
  return last?.level ?? first?.level ?? "moderate";
}

/**
 * The level of a criterion read off its score alone.
 *
 * The engine uses it when nothing could be measured. It is also what a criterion
 * whose score a human has overridden falls back to: the reviewer replaced the
 * engine's verdict, so the verdict follows the number they wrote, and the threshold
 * stays here rather than being copied into whoever applies the correction.
 */
export function levelForScore(score: number): CriterionLevel {
  if (score >= 70) {
    return "good";
  }
  return score >= 40 ? "moderate" : "bad";
}

/* -------------------------------------------------------- the seven criteria */

/** What the composition is made of, weighed by position. */
function scoreIngredientQuality(input: ScoreInput): CriterionOutcome {
  const { ingredients } = input.recipe;
  const findings: FindingCode[] = [];

  const first = ingredients[0];
  if (first === undefined) {
    return { score: 0, findings: ["recipe_empty"], measured: 0 };
  }

  let weighted = 0;
  let total = 0;
  for (const ingredient of ingredients) {
    const weight = positionWeight(ingredient.position);
    weighted += INGREDIENT_QUALITY_POINTS[ingredient.category] * weight;
    total += weight;
  }

  let score = total === 0 ? 0 : weighted / total;

  if (first.category === "named_meat") {
    score += 8;
    findings.push("first_ingredient_named_meat");
  } else if (WEAK_FIRST_CATEGORIES.includes(first.category)) {
    score -= 10;
    findings.push("first_ingredient_low_quality");
  }

  if (!ingredients.some((ingredient) => ingredient.category === "named_meat")) {
    findings.push("no_named_meat");
  }

  const bounded = clampScore(score);
  findings.push(
    bounded >= 70
      ? "ingredient_quality_high"
      : bounded >= 45
        ? "ingredient_quality_moderate"
        : "ingredient_quality_low",
  );

  // The measured value *is* the quality index: the bar and the score never disagree.
  return { score: bounded, findings, measured: bounded };
}

/** Where the protein comes from, and whether there is enough of it. */
function scoreProteinSource(input: ScoreInput): CriterionOutcome {
  const { ingredients } = input.recipe;
  const findings: FindingCode[] = [];
  let score = 20;

  const first = ingredients[0];
  if (
    first !== undefined &&
    (first.category === "named_meat" || first.category === "meat_meal")
  ) {
    score += 30;
    findings.push("animal_protein_first");
    if (first.isNamedSource) {
      score += 20;
      findings.push("named_animal_source");
    }
  }

  const animal = ingredients.filter((ingredient) =>
    isAnimalProteinCategory(ingredient.category),
  );
  const named = animal.filter(
    (ingredient) =>
      ingredient.isNamedSource && ingredient.category !== "animal_by_product",
  );

  if (animal.length === 0) {
    findings.push("no_animal_protein");
  }
  if (named.length === 0) {
    score -= 15;
  } else if (named.length >= 2) {
    score += 10;
    findings.push("multiple_named_animal_sources");
  }
  if (
    animal.some((ingredient) => ingredient.category === "animal_by_product")
  ) {
    score -= 25;
    findings.push("unnamed_animal_by_product");
  }

  const target = PROTEIN_TARGETS[input.species][input.form];
  const { protein } = input.analyticalConstituents;
  if (protein === undefined) {
    findings.push("protein_not_declared");
  } else if (protein >= target) {
    score += 15;
    findings.push("protein_above_target");
  } else if (protein >= target * 0.8) {
    score += 7;
    findings.push("protein_near_target");
  } else {
    score -= 10;
    findings.push("protein_below_target");
  }

  return { score: clampScore(score), findings, measured: protein ?? null };
}

/** How much the label actually says, instead of leaving it to be guessed. */
function scoreTransparency(input: ScoreInput): CriterionOutcome {
  const findings: FindingCode[] = [];
  const coverage = Math.min(
    100,
    Math.max(0, input.recipe.declaredPercentageCoverage),
  );

  let score = (coverage / 100) * 55;
  if (coverage >= 90) {
    findings.push("percentages_fully_declared");
  } else if (coverage > 0) {
    findings.push("percentages_partially_declared");
  } else {
    findings.push("percentages_not_declared");
  }

  const { protein, fat, fibre, ash, moisture } = input.analyticalConstituents;
  const declared = [protein, fat, fibre, ash, moisture].filter(
    (value) => value !== undefined,
  ).length;
  score += declared * 6;
  findings.push(
    declared === 5
      ? "analytical_constituents_complete"
      : "analytical_constituents_incomplete",
  );

  const animal = input.recipe.ingredients.filter((ingredient) =>
    isAnimalProteinCategory(ingredient.category),
  );
  if (animal.every((ingredient) => ingredient.isNamedSource)) {
    score += 15;
    if (animal.length > 0) {
      findings.push("animal_sources_named");
    }
  }

  return { score: clampScore(score), findings, measured: coverage };
}

/** Whether the food carries what the animal needs at this stage of its life. */
function scoreNutritionalAdequacy(input: ScoreInput): CriterionOutcome {
  const findings: FindingCode[] = [];
  const constituents = input.analyticalConstituents;
  const dryMatter = dryMatterOf(constituents, input.form);
  const minimums = NUTRIENT_MINIMUMS[input.species][input.lifeStage];

  let score = 15;
  let proteinDryMatter: number | null = null;

  if (constituents.protein === undefined) {
    findings.push("protein_not_declared");
  } else {
    proteinDryMatter = round2((constituents.protein / dryMatter) * 100);
    if (proteinDryMatter >= minimums.protein) {
      score += 35;
      findings.push("protein_meets_requirement");
      if (proteinDryMatter >= minimums.protein * 1.3) {
        score += 15;
        findings.push("protein_generous");
      }
    } else {
      findings.push("protein_below_requirement");
    }
  }

  if (constituents.fat === undefined) {
    findings.push("fat_not_declared");
  } else {
    const fatDryMatter = (constituents.fat / dryMatter) * 100;
    if (fatDryMatter >= minimums.fat) {
      score += 20;
      findings.push("fat_meets_requirement");
      if (fatDryMatter >= minimums.fat * 1.3) {
        score += 5;
        findings.push("fat_generous");
      }
    } else {
      findings.push("fat_below_requirement");
    }
  }

  if (
    input.recipe.ingredients.some(
      (ingredient) => ingredient.category === "vitamin_mineral",
    )
  ) {
    score += 10;
    findings.push("vitamin_mineral_premix_present");
  }

  if (
    constituents.ash !== undefined &&
    (constituents.ash / dryMatter) * 100 > MAX_ASH_DRY_MATTER
  ) {
    score -= 10;
    findings.push("high_ash");
  }

  return { score: clampScore(score), findings, measured: proteinDryMatter };
}

/** How much carbohydrate the food carries, against what its form allows. */
function scoreCarbohydrateLoad(input: ScoreInput): CriterionOutcome {
  const findings: FindingCode[] = [];
  const thresholds = carbohydrateThresholdsFor(input);
  const carbohydrate = carbohydrateFromConstituents(
    input.analyticalConstituents,
  );

  let score: number;
  if (carbohydrate === null) {
    findings.push("carbohydrate_not_declared");
    findings.push("carbohydrate_estimated_from_ingredients");
    score = 100 - 120 * carbohydrateIngredientShare(input.recipe.ingredients);
  } else if (carbohydrate <= thresholds.good) {
    score = 100;
  } else if (carbohydrate >= thresholds.poor) {
    score = 15;
  } else {
    score =
      100 -
      ((carbohydrate - thresholds.good) / (thresholds.poor - thresholds.good)) *
        85;
  }

  const { ingredients } = input.recipe;
  if (
    ingredients.some(
      (ingredient) =>
        ingredient.position <= 3 && ingredient.category === "refined_grain",
    )
  ) {
    score -= 15;
    findings.push("refined_grain_in_top_three");
  }

  const first = ingredients[0];
  if (first !== undefined && isCarbohydrateCategory(first.category)) {
    score -= 10;
    findings.push("carbohydrate_source_first");
  }

  const bounded = clampScore(score);
  findings.push(
    bounded >= 70
      ? "carbohydrate_low"
      : bounded >= 40
        ? "carbohydrate_moderate"
        : "carbohydrate_high",
  );

  return { score: bounded, findings, measured: carbohydrate };
}

/** What the risk of an additive takes off the score. */
const ADDITIVE_RISK_PENALTY: Readonly<Record<AdditiveRisk, number>> = {
  none: 0,
  limited: 5,
  moderate: 20,
  high: 30,
};

/** What was added that the animal does not need. */
function scoreAdditives(input: ScoreInput): CriterionOutcome {
  const findings: FindingCode[] = [];
  const additives = detectAdditives(input.recipe);

  const byCategory = (category: IngredientCategory): boolean =>
    input.recipe.ingredients.some(
      (ingredient) => ingredient.category === category,
    );

  if (byCategory("additive_artificial")) {
    findings.push("artificial_additive_present");
  }
  if (byCategory("preservative_artificial")) {
    findings.push("artificial_preservative_present");
  }
  if (byCategory("sweetener")) {
    findings.push("added_sweetener_present");
  }
  if (findings.length === 0) {
    findings.push("no_artificial_additives");
  }

  const score = additives.reduce(
    (total, additive) => total - ADDITIVE_RISK_PENALTY[additive.risk],
    100,
  );

  // What is counted is what is worth counting: the additives that carry a real risk.
  const worrying = additives.filter(
    (additive) => additive.risk === "moderate" || additive.risk === "high",
  ).length;

  return { score: clampScore(score), findings, measured: worrying };
}

/** How many calories 100 g of this food carries. */
function scoreEnergyDensity(input: ScoreInput): CriterionOutcome {
  const findings: FindingCode[] = [];
  const thresholds = ENERGY_THRESHOLDS[input.form];
  const energy = energyFromConstituents(input.analyticalConstituents);

  if (energy === null) {
    findings.push("energy_not_declared");
    return { score: 50, findings, measured: null };
  }

  findings.push(
    energy.declared
      ? "energy_declared"
      : "energy_estimated_from_macronutrients",
  );

  let score: number;
  if (energy.value <= thresholds.good) {
    score = 100;
  } else if (energy.value >= thresholds.poor) {
    score = 15;
  } else {
    score =
      100 -
      ((energy.value - thresholds.good) / (thresholds.poor - thresholds.good)) *
        85;
  }

  const bounded = clampScore(score);
  findings.push(
    bounded >= 70
      ? "energy_balanced"
      : bounded >= 40
        ? "energy_rich"
        : "energy_too_high",
  );

  return { score: bounded, findings, measured: energy.value };
}

/** The seven criteria, each behind its own name. */
const CRITERION_SCORERS: Readonly<
  Record<ScoreCriterion, (input: ScoreInput) => CriterionOutcome>
> = {
  ingredientQuality: scoreIngredientQuality,
  proteinSource: scoreProteinSource,
  transparency: scoreTransparency,
  nutritionalAdequacy: scoreNutritionalAdequacy,
  carbohydrateLoad: scoreCarbohydrateLoad,
  additives: scoreAdditives,
  energyDensity: scoreEnergyDensity,
};

/* ------------------------------------------------------------------ additives */

/** The families of the taxonomy that become an additive card. */
const ADDITIVE_SOURCE_CATEGORIES: readonly IngredientCategory[] = [
  "additive_artificial",
  "additive_natural",
  "preservative_artificial",
  "sweetener",
];

interface AdditiveTerm {
  readonly term: string;
  readonly category: AdditiveCategory;
}

/** What the label calls an additive, and what that makes it. */
const ADDITIVE_TERMS: readonly AdditiveTerm[] = [
  { term: "colorante", category: "colour" },
  { term: "coloranti", category: "colour" },
  { term: "biossido di titanio", category: "colour" },
  { term: "titanium dioxide", category: "colour" },
  { term: "colour", category: "colour" },
  { term: "color", category: "colour" },
  { term: "colourants", category: "colour" },
  { term: "colorants", category: "colour" },
  { term: "aroma", category: "flavour" },
  { term: "aromi", category: "flavour" },
  { term: "sapore", category: "flavour" },
  { term: "flavour", category: "flavour" },
  { term: "flavor", category: "flavour" },
  { term: "flavours", category: "flavour" },
  { term: "flavors", category: "flavour" },
  { term: "esaltatore di sapidita", category: "flavour" },
  { term: "conservante", category: "preservative" },
  { term: "conservanti", category: "preservative" },
  { term: "preservative", category: "preservative" },
  { term: "preservatives", category: "preservative" },
  { term: "bha", category: "preservative" },
  { term: "bht", category: "preservative" },
  { term: "etossichina", category: "preservative" },
  { term: "etossichino", category: "preservative" },
  { term: "ethoxyquin", category: "preservative" },
  { term: "gallato", category: "preservative" },
  { term: "propyl gallate", category: "preservative" },
  { term: "metabisolfito", category: "preservative" },
  { term: "metabisulphite", category: "preservative" },
  { term: "sorbato", category: "preservative" },
  { term: "benzoato", category: "preservative" },
  { term: "tocoferolo", category: "antioxidant" },
  { term: "tocoferoli", category: "antioxidant" },
  { term: "tocopherols", category: "antioxidant" },
  { term: "rosmarino", category: "antioxidant" },
  { term: "rosemary", category: "antioxidant" },
  { term: "antiossidante", category: "antioxidant" },
  { term: "antiossidanti", category: "antioxidant" },
  { term: "antioxidant", category: "antioxidant" },
  { term: "antioxidants", category: "antioxidant" },
  { term: "acido ascorbico", category: "antioxidant" },
  { term: "ascorbic acid", category: "antioxidant" },
  { term: "lecitina", category: "emulsifier" },
  { term: "lecithin", category: "emulsifier" },
  { term: "emulsionante", category: "emulsifier" },
  { term: "emulsifier", category: "emulsifier" },
  { term: "gomma", category: "thickener" },
  { term: "gum", category: "thickener" },
  { term: "carragenina", category: "thickener" },
  { term: "carrageenan", category: "thickener" },
  { term: "addensante", category: "thickener" },
  { term: "thickener", category: "thickener" },
  { term: "pectina", category: "thickener" },
  { term: "pectin", category: "thickener" },
  { term: "xantano", category: "thickener" },
  { term: "xanthan", category: "thickener" },
];

/** The additive terms, longest first, so a specific label beats a generic one. */
const ADDITIVE_TERM_INDEX: readonly AdditiveTerm[] = [...ADDITIVE_TERMS]
  .map((entry) => ({
    term: normalizeIngredientName(entry.term),
    category: entry.category,
  }))
  .sort((left, right) => {
    if (left.term.length !== right.term.length) {
      return right.term.length - left.term.length;
    }
    if (left.term === right.term) {
      return 0;
    }
    return left.term < right.term ? -1 : 1;
  });

/** What the additive is there for, read off its label. */
export function additiveCategoryOf(
  name: string,
  ingredientCategory: IngredientCategory,
): AdditiveCategory {
  const haystack = ` ${normalizeIngredientName(name)} `;
  for (const entry of ADDITIVE_TERM_INDEX) {
    if (haystack.includes(` ${entry.term} `)) {
      return entry.category;
    }
  }

  switch (ingredientCategory) {
    case "preservative_artificial":
      return "preservative";
    case "sweetener":
      return "sweetener";
    default:
      return "other";
  }
}

/** How risky it is held to be, by what it is and whether it was synthesised. */
export function additiveRiskOf(
  category: AdditiveCategory,
  artificial: boolean,
): AdditiveRisk {
  if (!artificial) {
    return category === "preservative" || category === "colour"
      ? "limited"
      : "none";
  }

  switch (category) {
    case "preservative":
      return "high";
    case "colour":
    case "sweetener":
    case "other":
      return "moderate";
    case "antioxidant":
      return "moderate";
    case "flavour":
    case "emulsifier":
    case "thickener":
      return "limited";
  }
}

/** The E number written on the label, when there is one. */
function eNumberOf(normalized: string): string | null {
  const match = / e ?([0-9]{3,4}[a-z]?) /.exec(` ${normalized} `);
  const digits = match?.[1];
  return digits === undefined ? null : `e${digits}`;
}

/**
 * The additives of a recipe, in the order of the label, each with the card the user
 * opens on it. Deterministic: the same recipe always gives the same cards.
 */
export function detectAdditives(recipe: Recipe): Additive[] {
  const additives: Additive[] = [];
  const seen = new Set<string>();

  for (const ingredient of recipe.ingredients) {
    if (!ADDITIVE_SOURCE_CATEGORIES.includes(ingredient.category)) {
      continue;
    }

    const normalized = normalizeIngredientName(ingredient.name);
    const category = additiveCategoryOf(ingredient.name, ingredient.category);
    const artificial = ingredient.category !== "additive_natural";
    const code = eNumberOf(normalized) ?? normalized.replace(/ /g, "_");

    if (code.length === 0 || seen.has(code)) {
      continue;
    }
    seen.add(code);

    additives.push({
      code,
      name: ingredient.name,
      category,
      risk: additiveRiskOf(category, artificial),
      descriptionKey: `additive.${code}`,
    });
  }

  return additives;
}

/**
 * What is worth pointing out about the ingredients that are **not** additives, in the
 * order of the label. Additives have a card of their own.
 */
export function flagIngredients(recipe: Recipe): IngredientFlag[] {
  const flags: IngredientFlag[] = [];

  for (const ingredient of recipe.ingredients) {
    switch (ingredient.category) {
      case "animal_by_product":
        flags.push({
          ingredientName: ingredient.name,
          severity: "caution",
          code: "unnamed_animal_by_product",
        });
        break;
      case "refined_grain":
        flags.push({
          ingredientName: ingredient.name,
          severity: "info",
          code: "refined_grain",
        });
        break;
      case "unknown":
        flags.push({
          ingredientName: ingredient.name,
          severity: "info",
          code: "unrecognised_ingredient",
        });
        break;
      default:
        if (
          isAnimalProteinCategory(ingredient.category) &&
          !ingredient.isNamedSource
        ) {
          flags.push({
            ingredientName: ingredient.name,
            severity: "caution",
            code: "unnamed_animal_source",
          });
        }
        break;
    }
  }

  return flags;
}

/**
 * The whole judgement of a recipe: the seven criteria dressed for the sheet, the
 * weighted overall score, the letter, the word, the additives and the flags.
 */
export function scoreRecipe(input: ScoreInput): ScoreResult {
  const criteria: CriterionScore[] = SCORE_CRITERIA.map((criterion) => {
    const outcome = CRITERION_SCORERS[criterion](input);
    const score = clampScore(outcome.score);
    const scale = criterionScale(criterion, input);

    const measured: Measurement | null =
      outcome.measured === null
        ? null
        : { value: outcome.measured, unit: CRITERION_UNITS[criterion] };

    const level =
      measured === null
        ? levelForScore(score)
        : levelForValue(scale, measured.value);

    return {
      criterion,
      direction: CRITERION_DIRECTIONS[criterion],
      level,
      score,
      weight: CRITERION_WEIGHTS[criterion],
      measured,
      scale,
      labelKey:
        CRITERION_LABEL_KEYS_BY_LEVEL[criterion][
          measured === null ? "unknown" : level
        ],
      findings: outcome.findings,
    };
  });

  const overallScore = clampScore(
    criteria.reduce((total, entry) => total + entry.score * entry.weight, 0),
  );

  return {
    overallScore,
    grade: toGrade(overallScore),
    band: toScoreBand(overallScore),
    criteria,
    additives: detectAdditives(input.recipe),
    flags: flagIngredients(input.recipe),
    scoringVersion: SCORING_VERSION,
  };
}

/**
 * The family a free label belongs to, re-exported so a caller that only holds a string
 * can classify it before building a `Recipe`.
 */
export { classifyIngredient };
