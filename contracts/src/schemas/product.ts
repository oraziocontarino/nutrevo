/**
 * A product and everything it is made of: the recipe, the analytical constituents and
 * the sources it was taken from.
 *
 * Percentages are the ones printed on the label, as declared, between 0 and 100. What
 * the label does not say is `undefined`, never 0: a missing value and a zero value lead
 * to different scores.
 */
import { INGREDIENT_CATEGORIES } from "../domain/ingredients.js";
import {
  IdSchema,
  IsoDateTimeSchema,
  paginated,
  PaginationQuerySchema,
  z,
} from "./common.js";

/** A percentage as it is printed on the label. */
function percentage(description: string, example: number) {
  return z
    .number()
    .min(0, "A percentage is at least 0")
    .max(100, "A percentage is at most 100")
    .openapi({ description, example });
}

/** The animal the food is made for. */
export const SpeciesSchema = z.enum(["dog", "cat"]).openapi("Species", {
  description: "The animal the food is made for",
  example: "dog",
});

export type Species = z.infer<typeof SpeciesSchema>;

/** How the food is presented. */
export const ProductFormSchema = z
  .enum(["dry", "wet", "raw", "treat", "supplement"])
  .openapi("ProductForm", {
    description: "How the food is presented, which changes every threshold",
    example: "dry",
  });

export type ProductForm = z.infer<typeof ProductFormSchema>;

/** Who the food is for. `all` means the label claims every life stage. */
export const LifeStageSchema = z
  .enum(["puppy_kitten", "adult", "senior", "all"])
  .openapi("LifeStage", {
    description: "Life stage the label claims the food is complete for",
    example: "adult",
  });

export type LifeStage = z.infer<typeof LifeStageSchema>;

/**
 * What kind of food this is. It is the key the rankings are drawn on and the set the
 * alternatives are picked from, so it is a closed list, not free text.
 */
export const ProductCategorySchema = z
  .enum([
    "dry_complete",
    "wet_complete",
    "raw",
    "treats",
    "supplements",
    "complementary",
  ])
  .openapi("ProductCategory", {
    description:
      "Kind of food, used by the catalogue, by the alternatives and by the rankings",
    example: "dry_complete",
  });

export type ProductCategory = z.infer<typeof ProductCategorySchema>;

/**
 * What a label declares the food is targeted at.
 *
 * These are the claims a bag actually prints — «per gatti sterilizzati», «indoor»,
 * «controllo del peso» — not a taste and not a marketing line. The list is closed
 * because the catalogue filters on it, and a free string would filter on nothing.
 */
export const ProductTargetSchema = z
  .enum([
    "neutered",
    "weight_control",
    "sensitive_digestion",
    "hairball",
    "indoor",
    "hypoallergenic",
    "joint_support",
  ])
  .openapi("ProductTarget", {
    description: "A claim the label makes about who the food is for",
    example: "neutered",
  });

export type ProductTarget = z.infer<typeof ProductTargetSchema>;

/** Where a piece of the product came from, so an evaluation can be traced back. */
export const SourceRefSchema = z
  .object({
    url: z.url("The source must be an absolute URL").openapi({
      description: "Page the information was read from",
      example: "https://example.com/products/adult-chicken",
    }),
    title: z.string().min(1).optional().openapi({
      description: "Title of the page, when it has one",
      example: "Adult Chicken — composition",
    }),
    retrievedAt: IsoDateTimeSchema.openapi({
      description: "When the page was read",
    }),
    kind: z.enum(["manufacturer", "retailer", "database", "other"]).openapi({
      description: "What kind of site it is",
      example: "manufacturer",
    }),
  })
  .openapi("SourceRef");

export type SourceRef = z.infer<typeof SourceRefSchema>;

/** One line of the composition, in the order the label prints it. */
export const IngredientSchema = z
  .object({
    name: z.string().min(1, "The name of the ingredient is required").openapi({
      description: "The label, as printed, in the language of the package",
      example: "Carne fresca di pollo",
    }),
    position: z
      .number()
      .int()
      .min(1, "The first ingredient is at position 1")
      .openapi({
        description:
          "Place in the composition, starting from 1. The order is the order of the label, which is by decreasing weight.",
        example: 1,
      }),
    percentage: percentage(
      "Share declared on the label. Missing when the label does not say.",
      26,
    ).optional(),
    category: z.enum(INGREDIENT_CATEGORIES).openapi({
      description:
        "Family the ingredient belongs to, from `classifyIngredient` of the shared domain",
      example: "named_meat",
    }),
    isNamedSource: z.boolean().openapi({
      description:
        "Whether the label names the species it comes from (`chicken`) instead of a generic group (`meat and animal derivatives`)",
      example: true,
    }),
  })
  .openapi("Ingredient");

export type Ingredient = z.infer<typeof IngredientSchema>;

/** The composition of a product. */
export const RecipeSchema = z
  .object({
    ingredients: z
      .array(IngredientSchema)
      .min(1, "A recipe has at least one ingredient")
      .openapi({
        description:
          "The composition, in the order of the label: position 1 weighs the most",
      }),
    declaredPercentageCoverage: percentage(
      "How much of the recipe carries a declared percentage. 100 means every ingredient says its share.",
      62,
    ),
    notes: z.string().min(1).optional().openapi({
      description: "What the label adds and the fields above cannot hold",
    }),
  })
  .refine(
    (recipe) =>
      recipe.ingredients.every(
        (ingredient, index) => ingredient.position === index + 1,
      ),
    {
      error:
        "The ingredients are numbered from 1 in the order of the label, without gaps",
      path: ["ingredients"],
    },
  )
  .openapi("Recipe");

export type Recipe = z.infer<typeof RecipeSchema>;

/**
 * The analytical constituents panel. Every value is optional because labels differ in
 * what they print, and a value nobody declared must not be read as zero.
 */
export const AnalyticalConstituentsSchema = z
  .object({
    basis: z.literal("per_100g").openapi({
      description:
        "Every value of this panel is read per 100 g of food as sold. Said here, not left as an unwritten convention.",
    }),
    protein: percentage("Crude protein", 32).optional(),
    fat: percentage("Crude fat and oils", 16).optional(),
    fibre: percentage("Crude fibre", 2.5).optional(),
    ash: percentage("Crude ash, the inorganic matter", 7).optional(),
    moisture: percentage("Water", 8).optional(),
    carbohydrateEstimate: percentage(
      "Carbohydrate as declared or as computed by difference. When missing, the domain estimates it.",
      34.5,
    ).optional(),
    energyKcalPer100g: z
      .number()
      .min(0, "Energy cannot be negative")
      .max(1000, "No food carries more than 1000 kcal in 100 g")
      .optional()
      .openapi({
        description:
          "Energy of 100 g of food as sold. When missing, the domain estimates it from the macronutrients.",
        example: 372,
      }),
  })
  .openapi("AnalyticalConstituents");

export type AnalyticalConstituents = z.infer<
  typeof AnalyticalConstituentsSchema
>;

/** A product of the catalogue. */
export const ProductSchema = z
  .object({
    id: IdSchema,
    brand: z
      .string()
      .min(1, "The brand is required")
      .openapi({ example: "Buona Crocchetta" }),
    name: z
      .string()
      .min(1, "The name is required")
      .openapi({ example: "Adult Chicken & Rice" }),
    species: SpeciesSchema,
    form: ProductFormSchema,
    lifeStage: LifeStageSchema,
    category: ProductCategorySchema,
    imageUrl: z.url().optional().openapi({
      description: "Picture of the package, when a source has one",
    }),
    barcode: z
      .string()
      .min(8)
      .max(14)
      .regex(/^[0-9]+$/, "A barcode is made of digits only")
      .optional()
      .openapi({
        description: "EAN or UPC, digits only",
        example: "8012345678907",
      }),
    targets: z.array(ProductTargetSchema).openapi({
      description:
        "The claims the label makes about who the food is for. Always present: an empty array means the label declares none. It is never `undefined`, so no client has to tell «missing» from «none».",
      example: ["neutered", "indoor"],
    }),
    recipe: RecipeSchema,
    analyticalConstituents: AnalyticalConstituentsSchema,
    sources: z
      .array(SourceRefSchema)
      .openapi({ description: "Where the product was read from" }),
    createdAt: IsoDateTimeSchema,
    updatedAt: IsoDateTimeSchema,
  })
  .openapi("Product");

export type Product = z.infer<typeof ProductSchema>;

/**
 * One of the products the AI proposes when the search does not land on a single one.
 *
 * A candidate is not a product yet: it has no identifier in the catalogue, only a
 * `candidateId` that is good for the lookup it belongs to.
 */
export const ProductCandidateSchema = z
  .object({
    candidateId: IdSchema.openapi({
      description:
        "Identifies the candidate inside its own lookup, nowhere else",
    }),
    brand: z.string().min(1).openapi({ example: "Buona Crocchetta" }),
    name: z.string().min(1).openapi({ example: "Adult Chicken & Rice 12 kg" }),
    species: SpeciesSchema.optional(),
    form: ProductFormSchema.optional(),
    imageUrl: z.url().optional().openapi({
      description: "Picture of the package, when the source has one",
    }),
    sourceUrl: z
      .url()
      .openapi({ description: "Page the candidate was found on" }),
    confidence: z.number().min(0).max(1).openapi({
      description: "How close the AI thinks this is, from 0 to 1",
      example: 0.82,
    }),
    matchReason: z.string().min(1).openapi({
      description: "Why it was proposed, in the words of the AI",
      example: "Same brand and the barcode differs only in the pack size",
    }),
  })
  .openapi("ProductCandidate");

export type ProductCandidate = z.infer<typeof ProductCandidateSchema>;

/** The product named in the path. */
export const ProductPathParamsSchema = z
  .object({ productId: IdSchema })
  .openapi("ProductPathParams");

export type ProductPathParams = z.infer<typeof ProductPathParamsSchema>;

/** How a list of targets travels in the query string. */
const TARGETS_CSV_EXAMPLE = "neutered,indoor";

/**
 * The `targets` query parameter: one string, comma separated.
 *
 * It stays a single string rather than a repeated parameter because that is what the
 * RTK Query codegen turns into one plain argument, and because an URL a reader can
 * copy and send to a friend is part of the feature: `?targets=neutered,indoor`.
 *
 * An unknown value is refused, it is not quietly dropped: a filter that silently
 * ignores what it did not understand answers a question nobody asked.
 */
const TargetsCsvSchema = z
  .string()
  .transform((value, ctx): ProductTarget[] => {
    const trimmed = value.trim();
    if (trimmed === "") {
      return [];
    }
    const targets: ProductTarget[] = [];
    for (const entry of trimmed.split(",")) {
      const parsed = ProductTargetSchema.safeParse(entry.trim());
      if (!parsed.success) {
        ctx.addIssue({
          code: "custom",
          message: `\`${entry.trim()}\` is not one of ${ProductTargetSchema.options.join(", ")}`,
        });
        return z.NEVER;
      }
      if (!targets.includes(parsed.data)) {
        targets.push(parsed.data);
      }
    }
    return targets;
  })
  // `.optional()` sits outside the transform on purpose: that way the key itself is
  // optional in the inferred query type, and a caller that filters on nothing writes
  // nothing at all.
  .optional()
  .openapi({
    type: "string",
    description: `Comma separated list of \`ProductTarget\`, for example \`${TARGETS_CSV_EXAMPLE}\`. Several targets are combined with **AND**: a product is kept only when its \`targets\` hold **all** of them. An unknown value is a 422, and the order does not matter.`,
    example: TARGETS_CSV_EXAMPLE,
  });

/**
 * What `listProducts` accepts.
 *
 * There is **no filter by grade here, and it is a deliberate renunciation.** The
 * catalogue reads one collection; filtering on the grade would mean joining the
 * evaluations into this route for a job the rankings already do, since they are
 * ordered by `overallScore` by definition. Whoever wants «the best dry food for
 * neutered cats» asks `getRanking`, not `listProducts`.
 */
export const ListProductsQuerySchema = PaginationQuerySchema.extend({
  search: z.string().min(1).optional().openapi({
    description: "Free text matched against brand and name",
    example: "chicken",
  }),
  species: SpeciesSchema.optional().openapi({
    description: "Keep only the food made for this animal",
  }),
  form: ProductFormSchema.optional().openapi({
    description: "Keep only the food presented this way",
  }),
  lifeStage: LifeStageSchema.optional().openapi({
    description: "Keep only the food the label claims for this life stage",
  }),
  category: ProductCategorySchema.optional().openapi({
    description: "Keep only the food of this kind",
  }),
  targets: TargetsCsvSchema,
}).openapi("ListProductsQuery");

export type ListProductsQuery = z.infer<typeof ListProductsQuerySchema>;

/** A page of products. */
export const ListProductsResponseSchema = paginated(ProductSchema).openapi(
  "ListProductsResponse",
);

export type ListProductsResponse = z.infer<typeof ListProductsResponseSchema>;
