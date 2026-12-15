import { describe, expect, it } from "vitest";
import type { Ingredient, IngredientFlag } from "@nutrevo/contracts";
import { ingredientRows } from "./ingredientRows.js";

function anIngredient(
  name: string,
  position: number,
  overrides: Partial<Ingredient> = {},
): Ingredient {
  return {
    name,
    position,
    category: "named_meat",
    isNamedSource: true,
    ...overrides,
  };
}

const aFlag: IngredientFlag = {
  ingredientName: "Carni e derivati",
  severity: "warning",
  code: "unnamed_animal_source",
};

describe("ingredientRows", () => {
  it("keeps the order of the label and declares a missing share as null", () => {
    const rows = ingredientRows(
      [
        anIngredient("Carne fresca di pollo", 1, { percentage: 26 }),
        anIngredient("Riso", 2),
      ],
      [],
    );

    expect(rows).toEqual([
      {
        id: "1-Carne fresca di pollo",
        name: "Carne fresca di pollo",
        percentage: 26,
      },
      { id: "2-Riso", name: "Riso", percentage: null },
    ]);
  });

  it("joins a finding onto the ingredient it names, and only that one", () => {
    const rows = ingredientRows(
      [
        anIngredient("Carni e derivati", 1),
        anIngredient("Carni e derivati del mare", 2),
      ],
      [aFlag],
    );

    expect(rows[0]?.flag).toEqual(aFlag);
    expect(rows[1]).not.toHaveProperty("flag");
  });

  it("ignores a finding that names an ingredient the recipe does not have", () => {
    const rows = ingredientRows([anIngredient("Riso", 1)], [aFlag]);

    expect(rows).toEqual([{ id: "1-Riso", name: "Riso", percentage: null }]);
  });

  it("tells two lines with the same name apart by their position", () => {
    const rows = ingredientRows(
      [anIngredient("Oli e grassi", 3), anIngredient("Oli e grassi", 7)],
      [],
    );

    expect(rows.map((row) => row.id)).toEqual([
      "3-Oli e grassi",
      "7-Oli e grassi",
    ]);
  });
});
