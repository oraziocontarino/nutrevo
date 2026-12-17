/**
 * One page of text, read into a product: the crop, the page gate, the one call.
 *
 * **The three things that were written inside the loop of step 5**, taken out so that
 * two callers run exactly the same sequence instead of two sequences that agree today:
 * the chain, for the pages a search found, and the administration panel, for the page
 * an administrator pasted. The order is the point and it is written here once:
 *
 *  1. the crop — a page with no composition panel cannot produce a recipe;
 *  2. the page gate — a composition is not the composition of pet food, and the model
 *     would be forced to answer `species: "dog"` about a tin of tuna;
 *  3. the call, which is the only step that costs.
 *
 * Each of the first two **saves the call whole**, which is why the answer says which
 * of them stopped the page: the chain logs it, and the panel tells the person.
 */
import type { NewProduct } from "../../repositories/index.js";
import { cropAroundKeywords, petFoodPageEvidence } from "./pageText.js";
import type { RecipeFromPage } from "./recipeFromPage.js";

/** What reading a page came to. */
export type PageReading =
  /** The model read the label and the product passes its schema. */
  | { readonly kind: "product"; readonly product: NewProduct }
  /** No composition panel on the page: the model was not called. */
  | { readonly kind: "no_composition" }
  /** The page is not about food for a dog or a cat: the model was not called. */
  | { readonly kind: "not_pet_food"; readonly matched: readonly string[] }
  /** The model was called and gave no product for it. */
  | { readonly kind: "no_product" };

/** Reads the text of one page into a product, or says why it did not. */
export async function readProductPage(input: {
  readonly extractor: RecipeFromPage;
  readonly pageUrl: string;
  readonly pageTitle: string;
  readonly text: string;
}): Promise<PageReading> {
  const cropped = cropAroundKeywords(input.text);
  if (cropped === null) {
    return { kind: "no_composition" };
  }

  const evidence = petFoodPageEvidence(input.text);
  if (!evidence.looksLikePetFood) {
    return { kind: "not_pet_food", matched: evidence.matched };
  }

  const product = await input.extractor.extract({
    pageUrl: input.pageUrl,
    pageTitle: input.pageTitle,
    croppedText: cropped,
  });

  return product === null
    ? { kind: "no_product" }
    : { kind: "product", product };
}
