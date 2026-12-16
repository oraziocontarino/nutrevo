/**
 * Is this thing food for a dog or a cat at all?
 *
 * The chain of `services/discovery/` builds a `NewProduct` out of whatever it managed
 * to read, and until this file existed nobody checked that what it read was pet food.
 * Step 3 — Open Pet Food Facts — is safe by construction, because a barcode without
 * the `en:cat-food` / `en:dog-food` tags never becomes a product there. Step 5 is not:
 * the extraction schema **requires** `species`, so the model has to answer `dog` even
 * on a page about biscuits, and what it answers therefore proves nothing. The case
 * that actually gets through is not the lamp — a lamp has no composition panel, so the
 * model is never called — it is human food, which has a perfect ingredient list.
 *
 * So the question is asked here, of the product and not of the page: deterministic,
 * no tokens, no network, next to the scoring engine, because «what counts as a feed»
 * is a rule of the domain and because a rule that lives here can be proved with a
 * table test.
 *
 * ## What it is allowed to look at
 *
 * Not `species`, for the reason above. What is left is what a label prints:
 *
 *  - **the composition**, through `classifyIngredient`. A recipe whose lines almost
 *    never land in a family is not a recipe: it is a list of materials;
 *  - **the analytical constituents**. Crude ash is the tell — `ceneri grezze` is a
 *    feed-label figure and no food for people prints it — and a protein figure with
 *    a fat figure beside it says at the very least that this is something edible,
 *    which is more than a lamp or a lead will ever say;
 *  - **the brand and the name**, but only through words that no human food carries.
 *
 * The composition alone could not carry it, and the reason is worth writing down:
 * `classifyIngredient` reads Italian and English, and half of Open Pet Food Facts is
 * printed in French. A gate resting on the share of recognised lines would refuse a
 * real Orijen for having its chicken spelled `viande de poulet`, which is the worst
 * failure this file can have.
 *
 * ## The threshold, and why it leans the way it does
 *
 * Two points, and the signals that carry two are the ones nothing but food has. The asymmetry is deliberate: turning
 * away a real feed is worse than letting a doubtful product through, because the
 * person turned away is holding the bag in their hand and has just been told, in
 * effect, that they are lying. A doubtful product that gets in is a bad row in a
 * catalogue; a refused feed is an insult to somebody who did nothing wrong.
 *
 * Which is why human food still passes this gate on its ingredients alone, and that
 * is accepted: the gate that stops a tin of tuna is the one in `pageText.ts`, before
 * the model is even called. This one is the last line, and a last line that is too
 * eager costs more than it saves.
 */
import {
  classifyIngredient,
  isAnimalProteinCategory,
  type IngredientCategory,
} from "./ingredients.js";

/** What each signal is worth, and the name it is reported under. */
export type PetFoodSignal =
  /** Most of the composition lands in a family the domain knows. */
  | "ingredients_recognised"
  /** Some of it does. Half a reason, never a whole one. */
  | "ingredients_partly_recognised"
  /** The recipe opens on meat, as nearly every complete feed does. */
  | "animal_protein_first"
  /** Crude ash is declared: a feed-label figure, and only a feed-label figure. */
  | "crude_ash_declared"
  /** Protein and fat are both declared: whatever this is, it is something edible. */
  | "macronutrients_declared"
  /** Four or more of the five figures of the panel are there. */
  | "constituents_panel"
  /** The composition lists vitamins or trace elements, as a complete feed must. */
  | "vitamins_declared"
  /** The brand or the name says what it is, in words human food does not use. */
  | "pet_food_wording"
  /** The brand or the name names the animal it is for. */
  | "species_wording";

/** What each signal adds. Two points carry a verdict on their own. */
export const PET_FOOD_SIGNAL_POINTS: Readonly<Record<PetFoodSignal, number>> = {
  ingredients_recognised: 2,
  ingredients_partly_recognised: 1,
  animal_protein_first: 1,
  crude_ash_declared: 2,
  macronutrients_declared: 2,
  constituents_panel: 1,
  vitamins_declared: 1,
  pet_food_wording: 2,
  species_wording: 1,
};

/** The points a product needs before it is allowed into the catalogue. */
export const PET_FOOD_EVIDENCE_THRESHOLD = 2;

/** Above this share of recognised lines the composition is a composition. */
export const RECOGNISED_SHARE_GOOD = 0.6;

/** Below this one it is not even half of one. */
export const RECOGNISED_SHARE_PARTIAL = 0.35;

/** How many of the five figures of the panel make it a full panel. */
export const CONSTITUENTS_PANEL_MINIMUM = 4;

/** How far down the composition the opening is still the opening. */
export const OPENING_INGREDIENTS = 3;

/**
 * Words that only a feed carries, matched on the brand and the name.
 *
 * Every one of them is either reserved to animal feed by the labelling rules
 * (`mangime`, `alimento completo`) or meaningless outside it (`crocchette`,
 * `kibble`). Nothing here is a species word: `cat` is inside `delicato` and `cane`
 * inside a dozen brand names, and a signal that fires on a coincidence is worse than
 * no signal.
 */
export const PET_FOOD_NAME_TERMS: readonly string[] = [
  "mangime",
  "mangimi",
  "crocchette",
  "crocchetta",
  "kibble",
  "pet food",
  "petfood",
  "alimento completo",
  "alimento complementare",
  "complete food",
  "complementary food",
  "cibo per cani",
  "cibo per gatti",
  "dog food",
  "cat food",
];

/**
 * The animal, named on the package.
 *
 * Only here, on the brand and the name, and only on whole words. On the text of a
 * page the same list is a trap — `cat` lives inside `catalogo` and `delicato` — but
 * `Orijen Cat & Kitten` is the product saying who it is for, and refusing to read it
 * would turn away exactly the feeds whose composition is in a language the
 * classifier does not speak.
 */
export const PET_SPECIES_NAME_PATTERN =
  /\b(cane|cani|gatt[oi]|cuccioli?|gattin[oi]|dogs?|cats?|pupp(y|ies)|kittens?|canine|feline)\b/u;

/** One line of a composition, as much of it as this rule reads. */
export interface PetFoodIngredient {
  readonly name: string;
  readonly category?: IngredientCategory | undefined;
}

/**
 * What the rule is given: a product, whether it is already stored or not.
 *
 * Written structurally rather than as `Product`, because the caller that matters most
 * holds a `NewProduct` that has no identifier yet.
 */
export interface PetFoodEvidenceInput {
  readonly brand: string;
  readonly name: string;
  readonly recipe: { readonly ingredients: readonly PetFoodIngredient[] };
  readonly analyticalConstituents: {
    readonly protein?: number | undefined;
    readonly fat?: number | undefined;
    readonly fibre?: number | undefined;
    readonly ash?: number | undefined;
    readonly moisture?: number | undefined;
  };
}

/** The verdict, with everything that produced it, so a log can say why. */
export interface PetFoodEvidence {
  /** Whether this may be registered as food for a dog or a cat. */
  readonly isPetFood: boolean;
  readonly score: number;
  readonly signals: readonly PetFoodSignal[];
  /** The share of the composition that landed in a known family, 0 to 1. */
  readonly recognisedShare: number;
  /** How many of protein, fat, fibre, ash and moisture the label declares. */
  readonly declaredConstituents: number;
}

/** The family of a line: the one the caller stored, or the one the domain reads. */
function categoryOf(ingredient: PetFoodIngredient): IngredientCategory {
  return ingredient.category ?? classifyIngredient(ingredient.name);
}

/** Two decimals, so the same recipe always reports the same share. */
function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Whether this product may enter the catalogue as pet food, and on what evidence.
 *
 * Pure, and the single place the question is answered. The one caller that matters is
 * `register()` of `lookupService`: putting it there, rather than at each source, is
 * what stops a source added in six months from walking round it by accident.
 */
export function petFoodEvidence(
  product: PetFoodEvidenceInput,
): PetFoodEvidence {
  const ingredients = product.recipe.ingredients;
  const categories = ingredients.map(categoryOf);

  const recognised = categories.filter(
    (category) => category !== "unknown",
  ).length;
  const recognisedShare =
    categories.length === 0 ? 0 : round(recognised / categories.length);

  const constituents = product.analyticalConstituents;
  const declaredConstituents = [
    constituents.protein,
    constituents.fat,
    constituents.fibre,
    constituents.ash,
    constituents.moisture,
  ].filter((value) => value !== undefined).length;

  const haystack = `${product.brand} ${product.name}`.toLowerCase();

  const signals: PetFoodSignal[] = [];

  if (recognisedShare >= RECOGNISED_SHARE_GOOD) {
    signals.push("ingredients_recognised");
  } else if (recognisedShare >= RECOGNISED_SHARE_PARTIAL) {
    signals.push("ingredients_partly_recognised");
  }

  if (
    categories
      .slice(0, OPENING_INGREDIENTS)
      .some((category) => isAnimalProteinCategory(category))
  ) {
    signals.push("animal_protein_first");
  }

  if (constituents.ash !== undefined) {
    signals.push("crude_ash_declared");
  }

  // Something with a protein figure and a fat figure on it is, at the very least,
  // food. It is the signal that saves the feeds whose ingredients are printed in a
  // language `classifyIngredient` does not read — most of Open Pet Food Facts —
  // and the one thing no lamp, lead or litter tray will ever carry.
  if (constituents.protein !== undefined && constituents.fat !== undefined) {
    signals.push("macronutrients_declared");
  }

  if (declaredConstituents >= CONSTITUENTS_PANEL_MINIMUM) {
    signals.push("constituents_panel");
  }

  if (categories.includes("vitamin_mineral")) {
    signals.push("vitamins_declared");
  }

  if (PET_FOOD_NAME_TERMS.some((term) => haystack.includes(term))) {
    signals.push("pet_food_wording");
  }

  if (PET_SPECIES_NAME_PATTERN.test(haystack)) {
    signals.push("species_wording");
  }

  const score = signals.reduce(
    (total, signal) => total + PET_FOOD_SIGNAL_POINTS[signal],
    0,
  );

  return {
    isPetFood: score >= PET_FOOD_EVIDENCE_THRESHOLD,
    score,
    signals,
    recognisedShare,
    declaredConstituents,
  };
}
