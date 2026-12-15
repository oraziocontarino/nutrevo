/**
 * From the key a `Select` hands back to the value the contract declares.
 *
 * A `Select` speaks `string | null`, a contract speaks a closed list, and every
 * screen that binds one to the other needs the same four lines. They are here and
 * not in `@nutrevo/i18n` because they never look at a word: they convert a value,
 * and the Italian of that value is somebody else's business.
 *
 * `criterionOf` gives back `null` and the other three `undefined`, which is not an
 * oversight: the criterion is a required field of the review-edit form, where
 * `null` means «not chosen yet», while the three dietary preferences are optional
 * and `undefined` means «no preference» in the contract.
 */
import {
  AdditiveRiskSchema,
  LifeStageSchema,
  ScoreCriterionSchema,
  SpeciesSchema,
  type AdditiveRisk,
  type LifeStage,
  type ScoreCriterion,
  type Species,
} from "@nutrevo/contracts";

export function criterionOf(value: string | null): ScoreCriterion | null {
  const parsed = ScoreCriterionSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function speciesOf(value: string | null): Species | undefined {
  const parsed = SpeciesSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

export function lifeStageOf(value: string | null): LifeStage | undefined {
  const parsed = LifeStageSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

export function additiveRiskOf(value: string | null): AdditiveRisk | undefined {
  const parsed = AdditiveRiskSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}
