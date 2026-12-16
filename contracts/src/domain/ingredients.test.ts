/**
 * The taxonomy, proved on real labels: pet food packages are routinely bilingual, so
 * every term is checked in Italian and in English.
 */
import { describe, expect, it } from "vitest";
import {
  INGREDIENT_CATEGORIES,
  classifyIngredient,
  isAnimalProteinCategory,
  isCarbohydrateCategory,
  isIngredientCategory,
  isNamedSourceCategory,
  normalizeIngredientName,
  type IngredientCategory,
} from "./ingredients.js";

/** Real labels, Italian and English, with the family each belongs to. */
const LABELS: readonly (readonly [string, IngredientCategory])[] = [
  // named meat and fish
  ["Carne fresca di pollo", "named_meat"],
  ["Fresh chicken", "named_meat"],
  ["Salmone", "named_meat"],
  ["Deboned salmon", "named_meat"],
  ["Tacchino disossato", "named_meat"],
  ["Turkey", "named_meat"],
  ["Uova intere", "named_meat"],
  ["Whole eggs", "named_meat"],
  // meals
  ["Farina di pollo", "meat_meal"],
  ["Chicken meal", "meat_meal"],
  ["Farina di pesce", "meat_meal"],
  ["Dehydrated poultry protein", "meat_meal"],
  // by-products
  ["Carni e derivati", "animal_by_product"],
  ["Meat and animal derivatives", "animal_by_product"],
  ["Sottoprodotti di origine animale", "animal_by_product"],
  ["Poultry by-product meal", "animal_by_product"],
  // grains
  ["Riso integrale", "grain"],
  ["Brown rice", "grain"],
  ["Avena", "grain"],
  ["Oats", "grain"],
  // refined grains
  ["Mais", "refined_grain"],
  ["Corn", "refined_grain"],
  ["Glutine di frumento", "refined_grain"],
  ["Wheat gluten", "refined_grain"],
  ["Riso", "refined_grain"],
  ["Brewers rice", "refined_grain"],
  // legumes
  ["Piselli", "legume"],
  ["Peas", "legume"],
  ["Proteine di piselli", "legume"],
  ["Pea protein", "legume"],
  // vegetables and fruit
  ["Carote", "vegetable"],
  ["Carrots", "vegetable"],
  ["Patata dolce", "vegetable"],
  ["Sweet potato", "vegetable"],
  ["Mela", "fruit"],
  ["Apple", "fruit"],
  ["Mirtilli", "fruit"],
  ["Cranberries", "fruit"],
  // fats
  ["Olio di salmone", "fat_oil"],
  ["Salmon oil", "fat_oil"],
  ["Grasso di pollo", "fat_oil"],
  ["Chicken fat", "fat_oil"],
  // fibre
  ["Polpa di barbabietola", "fibre"],
  ["Beet pulp", "fibre"],
  ["Radice di cicoria", "fibre"],
  ["Chicory root", "fibre"],
  // additives
  ["Coloranti", "additive_artificial"],
  ["Artificial colours", "additive_artificial"],
  ["Estratto di rosmarino", "additive_natural"],
  ["Rosemary extract", "additive_natural"],
  ["Tocoferoli", "additive_natural"],
  ["Mixed tocopherols", "additive_natural"],
  // vitamins and minerals
  ["Vitamina E", "vitamin_mineral"],
  ["Vitamin E", "vitamin_mineral"],
  ["Taurina", "vitamin_mineral"],
  ["Taurine", "vitamin_mineral"],
  // preservatives
  ["BHA", "preservative_artificial"],
  ["Ethoxyquin", "preservative_artificial"],
  ["Etossichina", "preservative_artificial"],
  ["Propyl gallate", "preservative_artificial"],
  // sweeteners
  ["Zucchero", "sweetener"],
  ["Sugar", "sweetener"],
  ["Melassa", "sweetener"],
  ["Corn syrup", "sweetener"],
];

describe("normalizeIngredientName", () => {
  it("drops case, accents and punctuation", () => {
    expect(normalizeIngredientName("Farina di POLLO (26%)")).toBe(
      "farina di pollo 26",
    );
    expect(normalizeIngredientName("Polpa di barbabiètola")).toBe(
      "polpa di barbabietola",
    );
    expect(normalizeIngredientName("  Poultry  by-products  ")).toBe(
      "poultry by products",
    );
  });

  it("gives the empty string for a label made of nothing readable", () => {
    expect(normalizeIngredientName("   ")).toBe("");
    expect(normalizeIngredientName("***")).toBe("");
  });
});

describe("classifyIngredient", () => {
  it.each(LABELS)("reads %s as %s", (label, category) => {
    expect(classifyIngredient(label)).toBe(category);
  });

  it("prefers the longest term, so a meal is not read as fresh meat", () => {
    expect(classifyIngredient("Pollo")).toBe("named_meat");
    expect(classifyIngredient("Farina di pollo")).toBe("meat_meal");
    expect(classifyIngredient("Grasso di pollo")).toBe("fat_oil");
    expect(classifyIngredient("Salmone")).toBe("named_meat");
    expect(classifyIngredient("Olio di salmone")).toBe("fat_oil");
  });

  it("matches whole words only, so `sale` is not found inside `salmone`", () => {
    expect(classifyIngredient("Salmone")).toBe("named_meat");
    expect(classifyIngredient("Sale")).toBe("vitamin_mineral");
  });

  it("answers `unknown` when no term of the taxonomy fits", () => {
    expect(classifyIngredient("Polvere di stelle")).toBe("unknown");
    expect(classifyIngredient("")).toBe("unknown");
  });

  it("gives the same answer every time, whatever the label looks like", () => {
    for (const [label] of LABELS) {
      expect(classifyIngredient(label)).toBe(classifyIngredient(label));
      expect(classifyIngredient(label)).toBe(
        classifyIngredient(label.toUpperCase()),
      );
    }
  });

  it("always answers with a family of the taxonomy", () => {
    for (const [label] of LABELS) {
      expect(isIngredientCategory(classifyIngredient(label))).toBe(true);
    }
  });
});

describe("the families", () => {
  it("knows which ones bring animal protein", () => {
    expect(isAnimalProteinCategory("named_meat")).toBe(true);
    expect(isAnimalProteinCategory("meat_meal")).toBe(true);
    expect(isAnimalProteinCategory("animal_by_product")).toBe(true);
    expect(isAnimalProteinCategory("legume")).toBe(false);
  });

  it("knows which ones name the animal, and which only imply one", () => {
    expect(isNamedSourceCategory("named_meat")).toBe(true);
    // «Farina di pollo» and «derivati di origine animale» both bring animal
    // protein, but only the first says which animal — and `meat_meal` does not
    // say it either, because the family is the rule and not the string.
    expect(isNamedSourceCategory("meat_meal")).toBe(false);
    expect(isNamedSourceCategory("animal_by_product")).toBe(false);
    expect(isNamedSourceCategory("grain")).toBe(false);
    expect(isNamedSourceCategory("unknown")).toBe(false);
  });

  it("names a source only among the families that bring animal protein", () => {
    for (const category of INGREDIENT_CATEGORIES) {
      if (isNamedSourceCategory(category)) {
        expect(isAnimalProteinCategory(category)).toBe(true);
      }
    }
  });

  it("knows which ones are mostly carbohydrate", () => {
    expect(isCarbohydrateCategory("grain")).toBe(true);
    expect(isCarbohydrateCategory("refined_grain")).toBe(true);
    expect(isCarbohydrateCategory("legume")).toBe(true);
    expect(isCarbohydrateCategory("named_meat")).toBe(false);
  });

  it("holds `unknown` and never names it twice", () => {
    expect(INGREDIENT_CATEGORIES).toContain("unknown");
    expect(new Set(INGREDIENT_CATEGORIES).size).toBe(
      INGREDIENT_CATEGORIES.length,
    );
  });

  it("rejects a string that is not a family", () => {
    expect(isIngredientCategory("named_meat")).toBe(true);
    expect(isIngredientCategory("biscuits")).toBe(false);
  });
});
