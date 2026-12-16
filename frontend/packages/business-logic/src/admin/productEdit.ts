/**
 * What an edit would do to a product, and to its grade — worked out in the browser.
 *
 * **Editing a product recalculates the grade, and the administrator has to see it
 * before saving**, or they will change an ingredient without knowing they are
 * changing a judgement. Nothing is asked of the server for this: the scoring engine
 * is pure and lives in `contracts/src/domain/scoring.ts`, so the same `scoreRecipe`
 * the backend runs after the save runs here before it. That is what makes the
 * preview honest rather than an estimate — it is not a second engine, it is the
 * engine.
 *
 * `applyProductEdit` is the patch, field by field rather than a spread: with
 * `exactOptionalPropertyTypes` a spread of the parsed body carries
 * `brand?: string | undefined`, and `{ ...product, brand: undefined }` is not «leave
 * brand alone», it is «brand is gone». A key the edit does not carry has to
 * contribute nothing at all, which is what makes this a correction and not a
 * replacement. `productRepository.applyEdit` builds its Mongo patch the same way and
 * for the same reason.
 *
 * Pure, no React, no network: the test is a table.
 */
import {
  classifyIngredient,
  isNamedSourceCategory,
  scoreRecipe,
  type Grade,
  type Ingredient,
  type Product,
  type ProductEdit,
  type Recipe,
  type ScoreBand,
  type ScoreResult,
} from "@nutrevo/contracts";

/**
 * An ingredient line, with the two fields nobody should have to fill in by hand.
 *
 * `category` is `classifyIngredient` of the shared domain — the very function the
 * backend classifies with — and `isNamedSource` is `isNamedSourceCategory`, next
 * to it. Asking an administrator to pick a family from a list of sixteen would be
 * asking them to guess at a rule the engine already knows, and the first wrong
 * guess moves a grade.
 *
 * Both derivations come from `contracts/src/domain/ingredients.ts` and neither is
 * written here: `recipeFromPage.ts`, `ingredientText.ts`, `fakeAiProvider.ts`, the
 * seed and the backend's test factories read the same two functions, so a line of
 * a recipe means the same thing wherever it was built.
 */
export function ingredientLine(
  name: string,
  position: number,
  percentage?: number,
): Ingredient {
  const category = classifyIngredient(name);
  return {
    name,
    position,
    category,
    isNamedSource: isNamedSourceCategory(category),
    ...(percentage === undefined ? {} : { percentage }),
  };
}

/**
 * A recipe put back in order after somebody edited it by hand.
 *
 * Three fields of a recipe are **derived, not typed**, and an administration
 * form that let a person type them would be asking them to maintain by hand
 * what the engine already knows:
 *
 *  - `category` comes from the name, through `classifyIngredient`. Renaming
 *    «Carne fresca di pollo» to «Cereali» and leaving the family at
 *    `named_meat` would show a grade the server will not produce — the engine
 *    judges the family, not the string.
 *  - `position` is 1..n with no gaps, which the contract refuses otherwise.
 *    Removing a line from the middle leaves a gap, and nothing else closes it.
 *  - `declaredPercentageCoverage` is the share of lines that declare one, the
 *    way `recipeFromPage.ts` computes it in the backend.
 *
 * Doing it here and not in a screen is the point: the phone edits the same
 * recipe, and a rule that lives in one of the two forms is a rule the other
 * one will get wrong.
 */
export function normalizeRecipe(recipe: Recipe): Recipe {
  const ingredients = recipe.ingredients.map((ingredient, index) =>
    ingredientLine(ingredient.name, index + 1, ingredient.percentage),
  );

  const declared = ingredients.filter(
    (ingredient) => ingredient.percentage !== undefined,
  ).length;

  return {
    ...recipe,
    ingredients,
    declaredPercentageCoverage:
      ingredients.length === 0
        ? 0
        : Math.round((declared / ingredients.length) * 100),
  };
}

/** The product as the edit would leave it. The argument is never mutated. */
export function applyProductEdit(product: Product, edit: ProductEdit): Product {
  return {
    ...product,
    ...(edit.brand === undefined ? {} : { brand: edit.brand }),
    ...(edit.name === undefined ? {} : { name: edit.name }),
    ...(edit.species === undefined ? {} : { species: edit.species }),
    ...(edit.form === undefined ? {} : { form: edit.form }),
    ...(edit.lifeStage === undefined ? {} : { lifeStage: edit.lifeStage }),
    ...(edit.category === undefined ? {} : { category: edit.category }),
    ...(edit.targets === undefined ? {} : { targets: edit.targets }),
    ...(edit.imageUrl === undefined ? {} : { imageUrl: edit.imageUrl }),
    ...(edit.recipe === undefined ? {} : { recipe: edit.recipe }),
    ...(edit.analyticalConstituents === undefined
      ? {}
      : { analyticalConstituents: edit.analyticalConstituents }),
  };
}

/** The engine's verdict on a product, exactly as the backend would compute it. */
export function scoreProduct(product: Product): ScoreResult {
  return scoreRecipe({
    species: product.species,
    form: product.form,
    lifeStage: product.lifeStage,
    recipe: product.recipe,
    analyticalConstituents: product.analyticalConstituents,
  });
}

/** One side of the comparison: keys and numbers, never a sentence. */
export interface ScoreSnapshot {
  readonly overallScore: number;
  readonly grade: Grade;
  readonly band: ScoreBand;
}

/**
 * The grade before and after, and whether the edit moves it.
 *
 * `isChanged` is about the **score**, not only the letter: an edit that moves 71 to
 * 78 without leaving the band is still an edit that changed the judgement, and
 * telling the administrator «il voto non cambia» there would be a small lie of the
 * kind `CLAUDE.md` forbids.
 */
export interface ScorePreview {
  readonly before: ScoreSnapshot;
  readonly after: ScoreSnapshot;
  readonly isChanged: boolean;
}

function snapshotOf(result: ScoreResult): ScoreSnapshot {
  return {
    overallScore: result.overallScore,
    grade: result.grade,
    band: result.band,
  };
}

/** What the edit would do to the grade of this product. */
export function previewProductScore(
  product: Product,
  edit: ProductEdit,
): ScorePreview {
  const before = snapshotOf(scoreProduct(product));
  const after = snapshotOf(scoreProduct(applyProductEdit(product, edit)));

  return {
    before,
    after,
    isChanged:
      before.overallScore !== after.overallScore ||
      before.grade !== after.grade,
  };
}
