/**
 * The preview of the grade, which is the thing an administrator decides on.
 *
 * The test that matters here is the last one: the preview is **the engine**, not
 * an approximation of it. If somebody ever replaces `scoreRecipe` with a
 * cheaper rule of thumb to make the typing feel faster, the browser would start
 * promising a grade the server does not produce — and the administrator would
 * only find out after saving.
 */
import { describe, expect, it } from "vitest";
import { scoreRecipe } from "@nutrevo/contracts";
import { aProduct } from "../test/fixtures.js";
import {
  applyProductEdit,
  ingredientLine,
  normalizeRecipe,
  previewProductScore,
} from "./productEdit.js";

describe("applyProductEdit", () => {
  it("leaves alone every field the edit does not carry", () => {
    const product = aProduct();
    const edited = applyProductEdit(product, { brand: "Altra Marca" });

    expect(edited.brand).toBe("Altra Marca");
    expect(edited.name).toBe(product.name);
    expect(edited.recipe).toEqual(product.recipe);
    expect(edited.barcode).toBe(product.barcode);
  });

  it("does not touch the product it was given", () => {
    const product = aProduct();
    const before = JSON.stringify(product);

    applyProductEdit(product, { brand: "Altra Marca", species: "cat" });

    expect(JSON.stringify(product)).toBe(before);
  });

  it("changes nothing at all for an empty edit", () => {
    const product = aProduct();
    expect(applyProductEdit(product, {})).toEqual(product);
  });
});

describe("ingredientLine", () => {
  it("classifies the ingredient instead of asking anybody to", () => {
    const line = ingredientLine("Carne fresca di pollo", 1, 32);

    expect(line.category).toBe("named_meat");
    expect(line.isNamedSource).toBe(true);
    expect(line.percentage).toBe(32);
  });

  it("leaves the share out when the label does not declare one", () => {
    expect(ingredientLine("Riso", 2)).not.toHaveProperty("percentage");
  });
});

describe("normalizeRecipe", () => {
  it("reclassifies an ingredient that was renamed", () => {
    /*
     * The defect this function exists for: the form changes `name` and nothing
     * else, so without it a renamed «Carne fresca di pollo» would stay
     * `named_meat` and the preview would promise a grade the engine will not
     * produce — the engine judges the family, not the string.
     */
    const renamed = normalizeRecipe({
      ingredients: [
        { ...ingredientLine("Carne fresca di pollo", 1), name: "Mais" },
      ],
      declaredPercentageCoverage: 0,
    });

    expect(renamed.ingredients[0]?.category).toBe("refined_grain");
    expect(renamed.ingredients[0]?.isNamedSource).toBe(false);
  });

  it("closes the gap a removed line leaves in the positions", () => {
    // 1..n without gaps is the contract's rule, and nothing else closes it
    // after a line is taken out of the middle.
    const closed = normalizeRecipe({
      ingredients: [ingredientLine("Pollo", 1), ingredientLine("Riso", 3)],
      declaredPercentageCoverage: 0,
    });

    expect(closed.ingredients.map((entry) => entry.position)).toEqual([1, 2]);
  });

  it("recomputes the share of lines that declare a percentage", () => {
    const recipe = normalizeRecipe({
      ingredients: [
        ingredientLine("Pollo", 1, 30),
        ingredientLine("Riso", 2),
        ingredientLine("Mais", 3),
        ingredientLine("Olio", 4),
      ],
      declaredPercentageCoverage: 99,
    });

    expect(recipe.declaredPercentageCoverage).toBe(25);
  });

  it("changes nothing on a recipe that is already in order", () => {
    const recipe = normalizeRecipe({
      ingredients: [ingredientLine("Pollo", 1, 30), ingredientLine("Riso", 2)],
      declaredPercentageCoverage: 50,
    });

    expect(normalizeRecipe(recipe)).toEqual(recipe);
  });
});

describe("previewProductScore", () => {
  it("says nothing moved when the edit touches no ingredient", () => {
    const preview = previewProductScore(aProduct(), { brand: "Altra Marca" });

    expect(preview.isChanged).toBe(false);
    expect(preview.after).toEqual(preview.before);
  });

  it("sees the grade move when the recipe does", () => {
    const product = aProduct();
    const preview = previewProductScore(product, {
      recipe: {
        ingredients: [
          ingredientLine("Cereali", 1, 45),
          ingredientLine("Sottoprodotti di origine animale", 2, 20),
          ingredientLine("Grassi animali", 3, 9),
        ],
        declaredPercentageCoverage: 74,
      },
    });

    expect(preview.isChanged).toBe(true);
    expect(preview.after.overallScore).not.toBe(preview.before.overallScore);
  });

  it("calls a moved score a change even inside the same band", () => {
    /*
     * `isChanged` watches the score and not only the letter. Dropping the
     * protein of the fixture from 28 to 24 takes it from 81 to 78 and leaves
     * it a B: that edit changed the judgement, and telling the administrator
     * «il voto non cambia» there would be a small lie of the kind CLAUDE.md
     * forbids.
     */
    const product = aProduct();
    const preview = previewProductScore(product, {
      analyticalConstituents: {
        ...product.analyticalConstituents,
        protein: 24,
      },
    });

    expect(preview.before.overallScore).toBe(81);
    expect(preview.after.overallScore).toBe(78);
    expect(preview.after.grade).toBe(preview.before.grade);
    expect(preview.isChanged).toBe(true);
  });

  it("is the engine of the contracts, not a second rule", () => {
    const product = aProduct();
    const edit = {
      recipe: {
        ingredients: [ingredientLine("Mais", 1, 50)],
        declaredPercentageCoverage: 50,
      },
    };

    const preview = previewProductScore(product, edit);
    const byTheEngine = scoreRecipe({
      species: product.species,
      form: product.form,
      lifeStage: product.lifeStage,
      recipe: edit.recipe,
      analyticalConstituents: product.analyticalConstituents,
    });

    expect(preview.after.overallScore).toBe(byTheEngine.overallScore);
    expect(preview.after.grade).toBe(byTheEngine.grade);
    expect(preview.after.band).toBe(byTheEngine.band);
  });
});
