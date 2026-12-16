/**
 * The cache ids shared by the enhanced endpoints.
 *
 * A tag with `id: LIST_ID` stands for «the list of these, whatever page is held»: a
 * write invalidates it and every page refetches, instead of each caller calling
 * `refetch()` by hand.
 */

/** The entry that stands for a whole collection. */
export const LIST_ID = "LIST" as const;

/**
 * The entry every list of alternatives also provides, so one product changing can
 * invalidate the alternatives of all the others without naming them.
 */
export const ALTERNATIVES_ID = "alternatives:ALL" as const;

/** The same, for the rankings: every category at once. */
export const ALL_RANKINGS_ID = "ranking:ALL" as const;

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

/**
 * The reports about one product.
 *
 * Nothing public reads them — the count of open reports exists only in the answers
 * of the admin panel — but a report sent from a sheet has to make the queue of that
 * product stale, and the queue is read by product as well as whole.
 */
export function reportsOfProduct(productId: string): string {
  return `product:${productId}`;
}

/**
 * What a change to one product makes stale, everywhere it is read.
 *
 * Withdrawing or correcting a product is the write with the widest reach in the
 * app, and the classic defect of an administration panel is to refresh its own
 * queue and leave the rest of the world on yesterday's answer. A product lives in
 * **five** readings at once — its own sheet, its evaluation, the catalogue, the
 * rankings and the alternatives of every other product — and all five are wrong the
 * moment it changes. The rankings and the alternatives are invalidated whole, by
 * their `LIST_ID`: a withdrawn product disappears from lists it is not the subject
 * of, so there is no single id that covers them.
 */
export function tagsAfterProductChanged(productId: string) {
  return [
    { type: "Product" as const, id: productId },
    { type: "Product" as const, id: LIST_ID },
    { type: "Product" as const, id: alternativesOfProduct(productId) },
    // Every other product's list of alternatives may have held this one.
    { type: "Product" as const, id: ALTERNATIVES_ID },
    { type: "Evaluation" as const, id: evaluationOfProduct(productId) },
    { type: "Ranking" as const, id: LIST_ID },
    { type: "Ranking" as const, id: ALL_RANKINGS_ID },
  ];
}
