/**
 * The judgement of a product: the seven criteria, the overall score, the letter and
 * the reasoning.
 *
 * The score is computed by the deterministic engine of `contracts/src/domain`; the AI
 * only extracts the recipe and writes `rationale`. That is why a grade can be
 * explained, and proved by a test.
 *
 * A criterion does not only weigh, it **presents itself**: the product sheet puts it
 * under Positive or Negative, draws a coloured dot, writes a measured value with its
 * unit and, once expanded, a banded bar with the indicator at the value. Everything
 * that drawing needs travels here, so the client never recomputes a threshold.
 *
 * Nothing in this file is translated text: `labelKey`, `findings` and `descriptionKey`
 * are stable keys the interface looks up in its own dictionary.
 */
import { AdditiveSchema } from "./additive.js";
import { IdSchema, IsoDateTimeSchema, z } from "./common.js";

/** The seven criteria a product is judged on. Exactly these, always all of them. */
export const SCORE_CRITERIA = [
  "ingredientQuality",
  "proteinSource",
  "transparency",
  "nutritionalAdequacy",
  "carbohydrateLoad",
  "additives",
  "energyDensity",
] as const;

export const ScoreCriterionSchema = z
  .enum(SCORE_CRITERIA)
  .openapi("ScoreCriterion", {
    description: "One of the seven criteria a product is judged on",
    example: "ingredientQuality",
  });

export type ScoreCriterion = z.infer<typeof ScoreCriterionSchema>;

/** Which half of the product sheet the criterion is shown in. */
export const CriterionDirectionSchema = z
  .enum(["positive", "negative"])
  .openapi("CriterionDirection", {
    description:
      "`positive` is something the food brings, `negative` something to keep low. It decides the section of the sheet.",
    example: "positive",
  });

export type CriterionDirection = z.infer<typeof CriterionDirectionSchema>;

/** The colour of the dot next to the criterion. */
export const CriterionLevelSchema = z
  .enum(["good", "moderate", "bad"])
  .openapi("CriterionLevel", {
    description:
      "How the criterion came out, which is also the colour of its dot",
    example: "good",
  });

export type CriterionLevel = z.infer<typeof CriterionLevelSchema>;

/** The unit a measured value is read in. */
export const MeasureUnitSchema = z
  .enum(["percent", "gram", "kcal", "count", "ratio", "none"])
  .openapi("MeasureUnit", {
    description:
      "Unit of the measured value. `kcal` is always kcal per 100 g, like every other value of the panel.",
    example: "percent",
  });

export type MeasureUnit = z.infer<typeof MeasureUnitSchema>;

/** What was actually measured on the product, as shown next to the criterion. */
export const MeasurementSchema = z
  .object({
    value: z
      .number()
      .openapi({ description: "The measured value", example: 9 }),
    unit: MeasureUnitSchema,
  })
  .openapi("Measurement");

export type Measurement = z.infer<typeof MeasurementSchema>;

/**
 * One band of the bar, half open: `from` is inside, `to` is not.
 * `to: null` is the open band at the end, the one drawn as `800+`.
 */
export const ScaleBandSchema = z
  .object({
    from: z.number().openapi({
      description: "Where the band starts, included",
      example: 360,
    }),
    to: z.number().nullable().openapi({
      description:
        "Where the band ends, excluded. `null` is the open band at the end of the axis.",
      example: 560,
    }),
    level: CriterionLevelSchema,
  })
  .openapi("ScaleBand");

export type ScaleBand = z.infer<typeof ScaleBandSchema>;

/**
 * The axis the criterion is drawn on: the bands and the numbers written under them.
 * The bands are contiguous and cover the whole axis, with no gap and no overlap.
 */
export const CriterionScaleSchema = z
  .object({
    min: z.number().openapi({ description: "Start of the axis", example: 0 }),
    max: z.number().openapi({
      description:
        "End of the axis as it is drawn. With `openEnded` it is the `800+` mark, not a ceiling.",
      example: 800,
    }),
    openEnded: z.boolean().openapi({
      description: "Whether the last band runs past `max`",
      example: true,
    }),
    bands: z
      .array(ScaleBandSchema)
      .min(1, "A scale has at least one band")
      .openapi({ description: "The bands, in order, from `min` upwards" }),
  })
  .openapi("CriterionScale");

export type CriterionScale = z.infer<typeof CriterionScaleSchema>;

/**
 * Everything the scoring engine can say about a recipe, as stable keys.
 *
 * The list is closed on purpose: the engine cannot emit a finding the interface has no
 * translation for, and the compiler says so while the engine is being written.
 */
export const FINDING_CODES = [
  // ingredientQuality
  "recipe_empty",
  "first_ingredient_named_meat",
  "first_ingredient_low_quality",
  "no_named_meat",
  "ingredient_quality_high",
  "ingredient_quality_moderate",
  "ingredient_quality_low",
  // proteinSource
  "animal_protein_first",
  "named_animal_source",
  "multiple_named_animal_sources",
  "unnamed_animal_by_product",
  "no_animal_protein",
  "protein_above_target",
  "protein_near_target",
  "protein_below_target",
  "protein_not_declared",
  // carbohydrateLoad
  "carbohydrate_low",
  "carbohydrate_moderate",
  "carbohydrate_high",
  "carbohydrate_estimated_from_ingredients",
  "carbohydrate_not_declared",
  "refined_grain_in_top_three",
  "carbohydrate_source_first",
  // additives
  "no_artificial_additives",
  "artificial_additive_present",
  "artificial_preservative_present",
  "added_sweetener_present",
  // transparency
  "percentages_fully_declared",
  "percentages_partially_declared",
  "percentages_not_declared",
  "analytical_constituents_complete",
  "analytical_constituents_incomplete",
  "animal_sources_named",
  // nutritionalAdequacy
  "protein_meets_requirement",
  "protein_generous",
  "protein_below_requirement",
  "fat_meets_requirement",
  "fat_generous",
  "fat_below_requirement",
  "fat_not_declared",
  "vitamin_mineral_premix_present",
  "high_ash",
  // energyDensity
  "energy_declared",
  "energy_estimated_from_macronutrients",
  "energy_not_declared",
  "energy_balanced",
  "energy_rich",
  "energy_too_high",
] as const;

export const FindingCodeSchema = z.enum(FINDING_CODES).openapi("FindingCode", {
  description:
    "Stable key of something the engine found. The interface translates it; the API never sends translated text.",
  example: "first_ingredient_named_meat",
});

export type FindingCode = z.infer<typeof FindingCodeSchema>;

/** The short verdict written next to a criterion, as a stable key. */
export const CRITERION_LABEL_KEYS = [
  "ingredientQuality.good",
  "ingredientQuality.mixed",
  "ingredientQuality.poor",
  "ingredientQuality.unknown",
  "proteinSource.named",
  "proteinSource.mixed",
  "proteinSource.generic",
  "proteinSource.unknown",
  "transparency.detailed",
  "transparency.partial",
  "transparency.opaque",
  "transparency.unknown",
  "nutritionalAdequacy.complete",
  "nutritionalAdequacy.acceptable",
  "nutritionalAdequacy.insufficient",
  "nutritionalAdequacy.unknown",
  "carbohydrateLoad.low",
  "carbohydrateLoad.moderate",
  "carbohydrateLoad.high",
  "carbohydrateLoad.unknown",
  "additives.none",
  "additives.few",
  "additives.many",
  "additives.unknown",
  "energyDensity.balanced",
  "energyDensity.rich",
  "energyDensity.tooCaloric",
  "energyDensity.unknown",
] as const;

export const CriterionLabelKeySchema = z
  .enum(CRITERION_LABEL_KEYS)
  .openapi("CriterionLabelKey", {
    description:
      "Stable key of the short verdict, such as «Buono» or «Troppo calorico». A key, never the sentence.",
    example: "energyDensity.tooCaloric",
  });

export type CriterionLabelKey = z.infer<typeof CriterionLabelKeySchema>;

/** What one criterion gave, and everything needed to draw it. */
export const CriterionScoreSchema = z
  .object({
    criterion: ScoreCriterionSchema,
    direction: CriterionDirectionSchema,
    level: CriterionLevelSchema,
    score: z.number().min(0).max(100).openapi({
      description: "Score of this criterion alone, from 0 to 100",
      example: 78,
    }),
    weight: z.number().min(0).max(1).openapi({
      description:
        "How much the criterion counts in the overall score. The seven weights add up to 1.",
      example: 0.25,
    }),
    measured: MeasurementSchema.nullable().openapi({
      description:
        "What was read on the product. `null` when the label does not say enough to measure it.",
    }),
    scale: CriterionScaleSchema.nullable().openapi({
      description:
        "The axis to draw the value on, with its bands. `null` when the criterion has no axis.",
    }),
    labelKey: CriterionLabelKeySchema,
    findings: z.array(FindingCodeSchema).openapi({
      description: "Why the criterion got this score, as stable keys",
    }),
  })
  .openapi("CriterionScore");

export type CriterionScore = z.infer<typeof CriterionScoreSchema>;

/* ----------------------------------------------------------------------- flags */

/** How loud a flag is. */
export const FlagSeveritySchema = z
  .enum(["info", "caution", "warning"])
  .openapi("FlagSeverity", {
    description: "How loud the flag is",
    example: "caution",
  });

export type FlagSeverity = z.infer<typeof FlagSeveritySchema>;

/**
 * Everything the engine can flag on a single ingredient.
 *
 * Additives are **not** here: they are `Additive` entities with a card of their own.
 * A flag is what is worth saying about an ingredient that is not an additive.
 */
export const INGREDIENT_FLAG_CODES = [
  "unnamed_animal_by_product",
  "unnamed_animal_source",
  "refined_grain",
  "unrecognised_ingredient",
] as const;

export const IngredientFlagCodeSchema = z
  .enum(INGREDIENT_FLAG_CODES)
  .openapi("IngredientFlagCode", {
    description: "Stable key of what was flagged, translated by the interface",
    example: "unnamed_animal_by_product",
  });

export type IngredientFlagCode = z.infer<typeof IngredientFlagCodeSchema>;

/** Something worth pointing out about one ingredient. */
export const IngredientFlagSchema = z
  .object({
    ingredientName: z.string().min(1).openapi({
      description: "The ingredient, with the label it carries in the recipe",
      example: "Carni e derivati",
    }),
    severity: FlagSeveritySchema,
    code: IngredientFlagCodeSchema,
  })
  .openapi("IngredientFlag");

export type IngredientFlag = z.infer<typeof IngredientFlagSchema>;

/** The letter an overall score becomes. */
export const GRADE_LETTERS = ["A", "B", "C", "D", "E"] as const;

export const GradeSchema = z.enum(GRADE_LETTERS).openapi("Grade", {
  description: "The letter of the overall score, A is the best and E the worst",
  example: "B",
});

export type Grade = z.infer<typeof GradeSchema>;

/**
 * The overall score said in words, as a stable key: the sheet writes «57/100 Buono»,
 * not «57/100 C». The bands are the very same cuts as the letters.
 */
export const SCORE_BANDS = [
  "excellent",
  "good",
  "mediocre",
  "poor",
  "bad",
] as const;

export const ScoreBandSchema = z.enum(SCORE_BANDS).openapi("ScoreBand", {
  description:
    "The overall score in words, as a stable key the interface translates",
  example: "good",
});

export type ScoreBand = z.infer<typeof ScoreBandSchema>;

/**
 * The evaluation of a product.
 *
 * Evaluations are versioned and never rewritten: an approved review edit creates the
 * next version, which points back with `supersedes`, while the old one stays and gains
 * `supersededBy`.
 */
export const EvaluationSchema = z
  .object({
    id: IdSchema,
    productId: IdSchema.openapi({ description: "The product this judges" }),
    version: z.number().int().min(1).openapi({
      description:
        "1 for the first evaluation, then one more at every approved edit",
      example: 1,
    }),
    overallScore: z.number().min(0).max(100).openapi({
      description: "The weighted average of the seven criteria, from 0 to 100",
      example: 74,
    }),
    grade: GradeSchema,
    band: ScoreBandSchema,
    criteria: z
      .array(CriterionScoreSchema)
      .length(
        SCORE_CRITERIA.length,
        "An evaluation carries all seven criteria, always",
      )
      .openapi({ description: "All seven criteria, never a subset" }),
    additives: z.array(AdditiveSchema).openapi({
      description: "The additives found in the recipe, each with its own card",
    }),
    flags: z.array(IngredientFlagSchema).openapi({
      description:
        "What is worth pointing out about the ingredients that are not additives",
    }),
    rationale: z.string().min(1).openapi({
      description:
        "The reasoning in plain words. Written by the AI, by a human after an approved edit, or stated by the engine itself when no AI answered. It explains the score, it does not decide it.",
    }),
    rationaleSource: z.enum(["ai", "human", "engine"]).openapi({
      description:
        "Who wrote the reasoning: the AI, a person, or the scoring engine itself — `engine` means the grade was computed and nobody wrote a sentence about it",
      example: "ai",
    }),
    scoringVersion: z.string().min(1).openapi({
      description:
        "Version of the scoring engine that produced this, so old scores stay readable",
      example: "1.0.0",
    }),
    createdAt: IsoDateTimeSchema,
    supersedes: IdSchema.optional().openapi({
      description: "The evaluation this one replaces, when it is not the first",
    }),
    supersededBy: IdSchema.optional().openapi({
      description:
        "The evaluation that replaced this one, when it is no longer current",
    }),
  })
  .openapi("Evaluation");

export type Evaluation = z.infer<typeof EvaluationSchema>;

/** The evaluation named in the path. */
export const EvaluationPathParamsSchema = z
  .object({ evaluationId: IdSchema })
  .openapi("EvaluationPathParams");

export type EvaluationPathParams = z.infer<typeof EvaluationPathParamsSchema>;
