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
import { isReadableBarcode } from "../domain/gtin.js";
import { IdSchema, IsoDateTimeSchema, z } from "./common.js";
import { EvaluationSchema } from "./evaluation.js";
import { ProblemSchema } from "./problem.js";
import { ProductSchema } from "./product.js";

/** The least an administrator must write to justify what they did. */
export const MIN_PRODUCT_CHANGE_REASON_LENGTH = 10;

/** The most, so a reason stays a reason. */
export const MAX_PRODUCT_CHANGE_REASON_LENGTH = 1000;

/** What was done to the product. */
export const ProductChangeActionSchema = z
  .enum(["created", "retired", "updated"])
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

/**
 * The fields of a product somebody writes down by hand, in a shop or from a page.
 *
 * **The barcode is judged by its check digit here, in the contract.** Somebody typing
 * thirteen digits with a thumb gets one wrong far more often than a camera does, and
 * this is where the check is worth most. Being in the schema, the form that uses
 * `zodResolver` and the server that validates the body say the same thing in the
 * same words, and the message says what to do rather than that something is wrong.
 *
 * **`sources` is mandatory and has at least one entry.** Whoever catalogues by hand
 * declares where the data came from: the shop's page, or the name of the shop and
 * the day. In six months nobody else can tell whether that recipe was true.
 */
const CataloguingFieldsSchema = ProductSchema.pick({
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
  sources: true,
}).extend({
  barcode: ProductSchema.shape.barcode.refine(
    (code) => code === undefined || isReadableBarcode(code),
    {
      error:
        "The last digit does not match the others: check the number printed under the barcode and type it again",
    },
  ),
});

/** What an administrator sends to catalogue a product that is not in the catalogue yet. */
export const CreateProductRequestSchema = CataloguingFieldsSchema.extend({
  sources: CataloguingFieldsSchema.shape.sources
    .min(
      1,
      "Say where the data comes from: a page address, or the shop and the day",
    )
    .openapi({
      description:
        "Where the data was read from. At least one: the page of the online shop, or the physical shop with the day.",
    }),
}).openapi("CreateProductRequest");

export type CreateProductRequest = z.infer<typeof CreateProductRequestSchema>;

/**
 * What cataloguing answers with: the product, **its first evaluation**, and the trace.
 *
 * Version 1, and the grade is the engine's: `rationaleSource` says who wrote the
 * sentence, and it is never `ai` unless a model really did.
 */
export const CreateProductResponseSchema = z
  .object({
    product: ProductSchema,
    evaluation: EvaluationSchema.openapi({
      description: "The first version of the evaluation",
    }),
    change: ProductChangeSchema,
  })
  .openapi("CreateProductResponse");

export type CreateProductResponse = z.infer<typeof CreateProductResponseSchema>;

/** The page an administrator pastes to start from. */
export const ExtractProductRequestSchema = z
  .object({
    url: z
      .url({
        protocol: /^https?$/,
        error:
          "Paste the address of the product page, starting with http or https",
      })
      .openapi({
        description:
          "Address of the page of the product, in an online shop or on a maker's site",
        example: "https://shop.example.com/adult-chicken",
      }),
  })
  .openapi("ExtractProductRequest");

export type ExtractProductRequest = z.infer<typeof ExtractProductRequestSchema>;

/**
 * What was read from the page: **a draft, never a product.**
 *
 * It has the shape of the form so the form can be filled with it, and nobody saves
 * it: the administrator reads it, corrects it and sends it with `createProduct`,
 * which runs every check again. `barcode` is left out when the page printed one whose
 * check digit does not hold.
 */
export const ProductDraftSchema = ProductSchema.pick({
  brand: true,
  name: true,
  species: true,
  form: true,
  lifeStage: true,
  category: true,
  targets: true,
  barcode: true,
  recipe: true,
  analyticalConstituents: true,
  sources: true,
}).openapi("ProductDraft");

export type ProductDraft = z.infer<typeof ProductDraftSchema>;

/** The answer to a page: the draft, and nothing saved. */
export const ExtractProductResponseSchema = z
  .object({ draft: ProductDraftSchema })
  .openapi("ExtractProductResponse");

export type ExtractProductResponse = z.infer<
  typeof ExtractProductResponseSchema
>;

/**
 * The `409` of cataloguing a product that is already there.
 *
 * It names the product, because the person who typed fifteen lines does not need
 * «conflict»: they need to be shown which product it is and offered to open it.
 */
export const DuplicateProductProblemSchema = ProblemSchema.extend({
  code: z.literal("duplicate_product"),
  existing: z
    .object({
      id: IdSchema,
      brand: z.string().min(1),
      name: z.string().min(1),
      barcode: ProductSchema.shape.barcode,
      matchedBy: z.enum(["barcode", "name"]).openapi({
        description:
          "What made it the same product: its barcode, or brand and name",
      }),
    })
    .openapi({ description: "The product that is already in the catalogue" }),
}).openapi("DuplicateProductProblem");

export type DuplicateProductProblem = z.infer<
  typeof DuplicateProductProblemSchema
>;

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
