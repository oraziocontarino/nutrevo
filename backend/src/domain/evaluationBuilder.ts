/**
 * Where a score and a sentence become an `Evaluation`.
 *
 * This file **computes nothing**. There is no weight here, no threshold, no band and
 * no letter: every one of them comes out of `scoreRecipe()` of `@nutrevo/contracts`,
 * the very function the frontend reads to explain a grade. Two implementations of the
 * same arithmetic never agree for long, so there is only one, and it is not here.
 *
 * What is here is the stitching: the engine's result, the AI's sentence, who wrote it,
 * the version of the engine, and the version of the evaluation itself.
 */
import {
  scoreRecipe,
  type AnalyticalConstituents,
  type Evaluation,
  type LifeStage,
  type ProductForm,
  type Recipe,
  type ScoreResult,
  type Species,
} from "@nutrevo/contracts";
import type { NewEvaluation } from "../repositories/index.js";

/** The part of a product the engine needs. */
export interface ScorableProduct {
  readonly species: Species;
  readonly form: ProductForm;
  readonly lifeStage: LifeStage;
  readonly recipe: Recipe;
  readonly analyticalConstituents: AnalyticalConstituents;
}

/** What an evaluation is built from. */
export interface BuildEvaluationInput {
  readonly productId: string;
  readonly product: ScorableProduct;
  /** The reasoning. It explains the score; it does not decide it. */
  readonly rationale: string;
  readonly rationaleSource: Evaluation["rationaleSource"];
  /** 1 for the first one, then one more at every approved edit. */
  readonly version?: number;
  /** The evaluation this one replaces, when it is not the first. */
  readonly supersedes?: string | undefined;
}

/** The score of a product, straight from the engine. */
export function scoreProduct(product: ScorableProduct): ScoreResult {
  return scoreRecipe({
    species: product.species,
    form: product.form,
    lifeStage: product.lifeStage,
    recipe: product.recipe,
    analyticalConstituents: product.analyticalConstituents,
  });
}

/**
 * An `Evaluation` conforming to the contract, ready to be stored.
 *
 * Every number is the engine's, copied, never adjusted: the same recipe gives the
 * same evaluation, at every run and on both sides of the wire.
 */
export function buildEvaluation(input: BuildEvaluationInput): NewEvaluation {
  const scored = scoreProduct(input.product);
  return fromScoreResult(scored, input);
}

/**
 * The same stitching, when the score is already in hand — which is the case after an
 * approved edit, where the engine has already been asked once.
 */
export function fromScoreResult(
  scored: ScoreResult,
  input: Omit<BuildEvaluationInput, "product">,
): NewEvaluation {
  return {
    productId: input.productId,
    version: input.version ?? 1,
    overallScore: scored.overallScore,
    grade: scored.grade,
    band: scored.band,
    criteria: scored.criteria,
    additives: scored.additives,
    flags: scored.flags,
    rationale: input.rationale,
    rationaleSource: input.rationaleSource,
    scoringVersion: scored.scoringVersion,
    ...(input.supersedes === undefined ? {} : { supersedes: input.supersedes }),
  };
}
