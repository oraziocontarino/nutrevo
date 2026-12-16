/**
 * The deterministic reading of a composition: the thing that makes step 3 free.
 *
 * What is proved here is that a real label — commas inside brackets, percentages
 * written four different ways, a second panel pasted on the end — becomes a recipe
 * without a model, and that a string that is not a composition becomes `null` instead
 * of a product nobody checked.
 */
import { describe, expect, it } from "vitest";
import { parseIngredientText } from "./ingredientText.js";

/** The composition of a real bag, as Open Pet Food Facts stores it. */
const ORIJEN =
  "Viande de poulet fraîche (18%), viande de dinde fraîche (7%), oeufs entiers frais (5%), " +
  "dinde (déshydraté, 4%), lentilles rouges, pois verts, gras de poulet (3%)";

describe("parseIngredientText", () => {
  it("reads the composition of a real label, in order, with its percentages", () => {
    const recipe = parseIngredientText(ORIJEN);

    expect(recipe).not.toBeNull();
    expect(recipe?.ingredients.map((entry) => entry.name)).toEqual([
      "Viande de poulet fraîche",
      "viande de dinde fraîche",
      "oeufs entiers frais",
      "dinde",
      "lentilles rouges",
      "pois verts",
      "gras de poulet",
    ]);

    // The contract numbers from 1 without gaps, and the order of the label is the
    // order of decreasing weight.
    expect(recipe?.ingredients.map((entry) => entry.position)).toEqual([
      1, 2, 3, 4, 5, 6, 7,
    ]);
    expect(recipe?.ingredients[0]?.percentage).toBe(18);
    expect(recipe?.ingredients[3]?.percentage).toBe(4);
    expect(recipe?.ingredients[4]?.percentage).toBeUndefined();
  });

  it("does not split on the commas inside a breakdown", () => {
    // The classic defect: `split(",")` turns this into four ingredients.
    const recipe = parseIngredientText(
      "pollo (carne 20%, fegato 4%), riso, grassi",
    );

    expect(recipe?.ingredients.map((entry) => entry.name)).toEqual([
      "pollo",
      "riso",
      "grassi",
    ]);
    expect(recipe?.ingredients[0]?.percentage).toBe(20);
  });

  it("drops the heading and stops at the next panel of the label", () => {
    const recipe = parseIngredientText(
      "Composizione: pollo 30%, riso, mais. Componenti analitici: proteina 28%, grassi 15%",
    );

    expect(recipe?.ingredients.map((entry) => entry.name)).toEqual([
      "pollo",
      "riso",
      "mais",
    ]);
  });

  it("reads a comma as a decimal separator in a percentage", () => {
    const recipe = parseIngredientText("pollo (4,5%), riso");

    expect(recipe?.ingredients[0]?.percentage).toBe(4.5);
  });

  it("says how much of the composition carries a declared share", () => {
    const recipe = parseIngredientText("pollo 30%, riso 20%, mais, grassi");

    // Two of four lines declare one.
    expect(recipe?.declaredPercentageCoverage).toBe(50);
  });

  it("classifies with the one taxonomy of the project, not with its own", () => {
    const recipe = parseIngredientText(
      "Carne fresca di pollo 30%, riso integrale",
    );

    expect(recipe?.ingredients[0]?.category).toBe("named_meat");
    expect(recipe?.ingredients[0]?.isNamedSource).toBe(true);
    expect(recipe?.ingredients[1]?.isNamedSource).toBe(false);
  });

  it("answers null rather than inventing a recipe out of punctuation", () => {
    // The point of this one: each of these would otherwise become a product that
    // gets scored and published.
    expect(parseIngredientText("")).toBeNull();
    expect(parseIngredientText("   ")).toBeNull();
    expect(parseIngredientText("-")).toBeNull();
    expect(parseIngredientText("pollo")).toBeNull();
  });

  it("is the same twice: same string in, same recipe out", () => {
    expect(parseIngredientText(ORIJEN)).toEqual(parseIngredientText(ORIJEN));
  });
});
