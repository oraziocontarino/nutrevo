/**
 * The words of a product: animal, form, life stage, category, and the taxonomy
 * of the ingredients with the flags it raises.
 */
import type {
  FlagSeverity,
  IngredientCategory,
  IngredientFlagCode,
  LifeStage,
  ProductCategory,
  ProductForm,
  ProductTarget,
  Species,
} from "@nutrevo/contracts";

export const species: Readonly<Record<Species, string>> = {
  dog: "Cane",
  cat: "Gatto",
};

export const productForms: Readonly<Record<ProductForm, string>> = {
  dry: "Secco",
  wet: "Umido",
  raw: "Crudo",
  treat: "Snack",
  supplement: "Integratore",
};

export const lifeStages: Readonly<Record<LifeStage, string>> = {
  puppy_kitten: "Cucciolo",
  adult: "Adulto",
  senior: "Anziano",
  all: "Tutte le età",
};

/** Short filter labels: what the product is made for. */
export const productTargets: Readonly<Record<ProductTarget, string>> = {
  neutered: "Sterilizzato",
  weight_control: "Controllo del peso",
  sensitive_digestion: "Digestione sensibile",
  hairball: "Boli di pelo",
  indoor: "Vive in casa",
  hypoallergenic: "Ipoallergenico",
  joint_support: "Articolazioni",
};

export const categories: Readonly<Record<ProductCategory, string>> = {
  dry_complete: "Secco completo",
  wet_complete: "Umido completo",
  raw: "Crudo",
  treats: "Snack",
  supplements: "Integratori",
  complementary: "Complementare",
};

export const ingredientCategories: Readonly<
  Record<IngredientCategory, string>
> = {
  named_meat: "Carne dichiarata",
  meat_meal: "Farina di carne",
  animal_by_product: "Sottoprodotto animale",
  grain: "Cereali",
  refined_grain: "Cereali raffinati",
  legume: "Legumi",
  vegetable: "Verdura",
  fruit: "Frutta",
  fat_oil: "Grassi e oli",
  fibre: "Fibre",
  additive_artificial: "Additivi artificiali",
  additive_natural: "Additivi naturali",
  vitamin_mineral: "Vitamine e minerali",
  preservative_artificial: "Conservanti artificiali",
  sweetener: "Dolcificanti",
  unknown: "Non riconosciuto",
};

export const ingredientFlags: Readonly<Record<IngredientFlagCode, string>> = {
  unnamed_animal_by_product: "Sottoprodotto animale non dichiarato",
  unnamed_animal_source: "Fonte animale non dichiarata",
  refined_grain: "Cereale raffinato",
  unrecognised_ingredient: "Ingrediente non riconosciuto",
};

/** How loud a flag is, turned into the three marks `IngredientList` draws. */
export const flagMarks: Readonly<
  Record<FlagSeverity, "positive" | "neutral" | "warning">
> = {
  info: "neutral",
  caution: "warning",
  warning: "warning",
};
