/**
 * The recipe joined with its findings, by the name of the ingredient.
 *
 * The evaluation flags ingredients by name, not by position, so somebody has to put
 * the two lists back together before a list can be drawn. Web and mobile did it with
 * the same five lines, which is five lines too many: the join is here, and each app
 * only turns the flag's keys into Italian.
 *
 * Pure, and keys only: `flag` travels as the contract wrote it.
 */
import type { Ingredient, IngredientFlag } from "@nutrevo/contracts";

/** One line of the recipe: primitives, plus the finding that landed on it. */
export interface IngredientRow {
  /** Stable within one recipe: the same name can appear twice at two positions. */
  readonly id: string;
  readonly name: string;
  /** `null` when the label does not declare a share for this ingredient. */
  readonly percentage: number | null;
  /** The finding on this ingredient, when there is one. Keys, not sentences. */
  readonly flag?: IngredientFlag;
}

export function ingredientRows(
  ingredients: readonly Ingredient[],
  flags: readonly IngredientFlag[],
): readonly IngredientRow[] {
  return ingredients.map((ingredient) => {
    const flag = flags.find(
      (candidate) => candidate.ingredientName === ingredient.name,
    );
    return {
      id: `${String(ingredient.position)}-${ingredient.name}`,
      name: ingredient.name,
      percentage: ingredient.percentage ?? null,
      ...(flag === undefined ? {} : { flag }),
    };
  });
}
