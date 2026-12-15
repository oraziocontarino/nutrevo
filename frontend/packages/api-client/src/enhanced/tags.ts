/**
 * The cache ids shared by the enhanced endpoints.
 *
 * A tag with `id: LIST_ID` stands for «the list of these, whatever page is held»: a
 * write invalidates it and every page refetches, instead of each caller calling
 * `refetch()` by hand.
 */

/** The entry that stands for a whole collection. */
export const LIST_ID = "LIST" as const;

/** The evaluation of a product is cached under the product it belongs to. */
export function evaluationOfProduct(productId: string): string {
  return `product:${productId}`;
}

/** The alternatives of a product are a reading of their own, not of the product. */
export function alternativesOfProduct(productId: string): string {
  return `alternatives:${productId}`;
}

/** The proposals attached to one evaluation. */
export function reviewEditsOfEvaluation(evaluationId: string): string {
  return `evaluation:${evaluationId}`;
}
