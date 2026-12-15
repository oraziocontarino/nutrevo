/**
 * The closed lists of the contract, as the items a `Select` or a `ListBox` takes:
 * the key stays the key of the contract, the label comes from `it.ts`.
 *
 * The order is the order of the contract, so adding a value there shows up here
 * instead of being quietly left out.
 */
import {
  ADDITIVE_RISK_ORDER,
  INGREDIENT_CATEGORIES,
  LifeStageSchema,
  SCORE_CRITERIA,
  SpeciesSchema,
} from "@nutrevo/contracts";
import type { SelectItem } from "@nutrevo/design-system/web";
import { translate } from "./it";

export const SPECIES_ITEMS: readonly SelectItem[] = SpeciesSchema.options.map(
  (id) => ({ id, label: translate.species(id) }),
);

export const LIFE_STAGE_ITEMS: readonly SelectItem[] =
  LifeStageSchema.options.map((id) => ({
    id,
    label: translate.lifeStage(id),
  }));

export const ADDITIVE_RISK_ITEMS: readonly SelectItem[] =
  ADDITIVE_RISK_ORDER.map((id) => ({
    id,
    label: translate.additiveRisk(id),
  }));

export const INGREDIENT_CATEGORY_ITEMS: readonly SelectItem[] =
  INGREDIENT_CATEGORIES.map((id) => ({
    id,
    label: translate.ingredientCategory(id),
  }));

export const CRITERION_ITEMS: readonly SelectItem[] = SCORE_CRITERIA.map(
  (id) => ({ id, label: translate.criterion(id) }),
);
