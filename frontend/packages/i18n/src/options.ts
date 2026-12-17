/**
 * The closed lists of the contract, as the items a `Select` or a `ListBox` takes:
 * the key stays the key of the contract, the label comes from the lexicon.
 *
 * The order is the order of the contract, so adding a value there shows up here
 * instead of being quietly left out. `OptionItem` repeats the shape of `SelectItem`
 * rather than importing it: this package knows nothing of the design system, and
 * the two are structurally the same, so the lists go straight into a `Select`.
 */
import {
  ADDITIVE_RISK_ORDER,
  INGREDIENT_CATEGORIES,
  LifeStageSchema,
  PetCoatColorSchema,
  PetIconKeySchema,
  ProductCategorySchema,
  ProductFormSchema,
  ProductTargetSchema,
  SCORE_CRITERIA,
  SpeciesSchema,
} from "@nutrevo/contracts";
import { petCoatColors, petIcons } from "./lexicon/pets.js";
import { productTargets } from "./lexicon/product.js";
import { pets } from "./text/pets.js";
import { translate } from "./translate.js";

/** One entry of a closed list: the key of the contract and its Italian label. */
export type OptionItem = {
  readonly id: string;
  readonly label: string;
  readonly isDisabled?: boolean;
};

export const SPECIES_ITEMS: readonly OptionItem[] = SpeciesSchema.options.map(
  (id) => ({ id, label: translate.species(id) }),
);

export const LIFE_STAGE_ITEMS: readonly OptionItem[] =
  LifeStageSchema.options.map((id) => ({
    id,
    label: translate.lifeStage(id),
  }));

export const PRODUCT_TARGET_ITEMS: readonly OptionItem[] =
  ProductTargetSchema.options.map((id) => ({
    id,
    label: productTargets[id],
  }));

export const PRODUCT_FORM_ITEMS: readonly OptionItem[] =
  ProductFormSchema.options.map((id) => ({
    id,
    label: translate.productForm(id),
  }));

export const PRODUCT_CATEGORY_ITEMS: readonly OptionItem[] =
  ProductCategorySchema.options.map((id) => ({
    id,
    label: translate.category(id),
  }));

export const ADDITIVE_RISK_ITEMS: readonly OptionItem[] =
  ADDITIVE_RISK_ORDER.map((id) => ({
    id,
    label: translate.additiveRisk(id),
  }));

export const INGREDIENT_CATEGORY_ITEMS: readonly OptionItem[] =
  INGREDIENT_CATEGORIES.map((id) => ({
    id,
    label: translate.ingredientCategory(id),
  }));

export const CRITERION_ITEMS: readonly OptionItem[] = SCORE_CRITERIA.map(
  (id) => ({ id, label: translate.criterion(id) }),
);

export const PET_ICON_ITEMS: readonly OptionItem[] =
  PetIconKeySchema.options.map((id) => ({ id, label: petIcons[id] }));

export const PET_COAT_COLOR_ITEMS: readonly OptionItem[] =
  PetCoatColorSchema.options.map((id) => ({ id, label: petCoatColors[id] }));

/**
 * What a person can know about a birth date, in the order of how exact it is. The keys
 * are the modes of the hook that builds the form (`BirthMode` in business-logic), which
 * this package does not import: it knows nothing above the contracts.
 */
export const BIRTH_MODE_ITEMS: readonly OptionItem[] = [
  { id: "day", label: pets.birth.day },
  { id: "month", label: pets.birth.month },
  { id: "year", label: pets.birth.year },
  { id: "approximate", label: pets.birth.approximate },
];
