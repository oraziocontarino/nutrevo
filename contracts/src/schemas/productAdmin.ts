/**
 * What an administrator does to a product, and the trace it leaves.
 *
 * Two operations, and one rule above both of them: **nothing is deleted.** Removing
 * a product means `retire`, which takes it out of the catalogue, the search, the
 * rankings and the alternatives and leaves the document where it is — history,
 * favourites and evaluations all point at it, and a document that vanishes leaves
 * them broken.
 *
 * Every one of them writes a `ProductChange`: who, when, on what, and the reason
 * they typed. Today the administrator is one person; a panel that removes data
 * without saying who did it is a panel nobody can audit tomorrow.
 */
import { IdSchema, IsoDateTimeSchema, z } from "./common.js";
import { EvaluationSchema } from "./evaluation.js";
import { ProductSchema } from "./product.js";

/** The least an administrator must write to justify what they did. */
export const MIN_PRODUCT_CHANGE_REASON_LENGTH = 10;

/** The most, so a reason stays a reason. */
export const MAX_PRODUCT_CHANGE_REASON_LENGTH = 1000;

/** What was done to the product. */
export const ProductChangeActionSchema = z
  .enum(["retired", "updated"])
  .openapi("ProductChangeAction", {
    description: "What the administrator did",
    example: "retired",
  });

export type ProductChangeAction = z.infer<typeof ProductChangeActionSchema>;

/** The reason an administrator writes next to what they did. */
const ReasonSchema = z
  .string()
  .trim()
  .min(
    MIN_PRODUCT_CHANGE_REASON_LENGTH,
    `Say why in at least ${String(MIN_PRODUCT_CHANGE_REASON_LENGTH)} characters`,
  )
  .max(MAX_PRODUCT_CHANGE_REASON_LENGTH)
  .openapi({
    description: "Why the administrator did it. Kept, and readable later.",
    example: "I dati vengono da una pagina che descrive un altro formato",
  });

/** One thing an administrator did to one product. */
export const ProductChangeSchema = z
  .object({
    id: IdSchema,
    productId: IdSchema.openapi({ description: "The product it was done to" }),
    action: ProductChangeActionSchema,
    actorId: IdSchema.openapi({ description: "The administrator who did it" }),
    reason: ReasonSchema,
    createdAt: IsoDateTimeSchema,
    evaluationId: IdSchema.optional().openapi({
      description:
        "The new version of the evaluation an edit produced, when it produced one",
    }),
  })
  .openapi("ProductChange");

export type ProductChange = z.infer<typeof ProductChangeSchema>;

/** What an administrator sends to withdraw a product. */
export const RetireProductRequestSchema = z
  .object({ reason: ReasonSchema })
  .openapi("RetireProductRequest");

export type RetireProductRequest = z.infer<typeof RetireProductRequestSchema>;

/**
 * What an administrator may change on a product.
 *
 * **`barcode` is not here, and that is the point.** A barcode is the identity of a
 * product: changing it does not correct this product, it makes it a different one —
 * and it would leave the cache of the old number pointing at a document that no
 * longer answers to it. A wrong barcode is a product to retire, not one to rename.
 *
 * `sources` is absent for the same family of reasons: provenance is what was read,
 * not what somebody wishes had been read.
 *
 * Every field is optional and an absent one is unchanged, so this is a patch; the
 * refine below refuses an empty one, because «change nothing» is not an edit.
 */
export const ProductEditSchema = ProductSchema.pick({
  brand: true,
  name: true,
  species: true,
  form: true,
  lifeStage: true,
  category: true,
  targets: true,
  imageUrl: true,
  recipe: true,
  analyticalConstituents: true,
})
  .partial()
  .openapi("ProductEdit");

export type ProductEdit = z.infer<typeof ProductEditSchema>;

/** What an administrator sends to correct a product. */
export const UpdateProductRequestSchema = z
  .object({
    reason: ReasonSchema,
    changes: ProductEditSchema,
  })
  .refine((body) => Object.keys(body.changes).length > 0, {
    error: "An edit changes at least one field",
    path: ["changes"],
  })
  .openapi("UpdateProductRequest");

export type UpdateProductRequest = z.infer<typeof UpdateProductRequestSchema>;

/**
 * What an edit answers with.
 *
 * The new evaluation travels with the product because **an edit always produces
 * one**: species, form and life stage move every threshold of the engine, so there
 * is no such thing as an edit that leaves the grade alone. It is the next version;
 * the one before it stays, exactly as an approved proposal leaves it.
 */
export const UpdateProductResponseSchema = z
  .object({
    product: ProductSchema,
    evaluation: EvaluationSchema.openapi({
      description: "The new version of the evaluation the edit produced",
    }),
    change: ProductChangeSchema,
  })
  .openapi("UpdateProductResponse");

export type UpdateProductResponse = z.infer<typeof UpdateProductResponseSchema>;
