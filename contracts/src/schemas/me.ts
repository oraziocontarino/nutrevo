/**
 * What belongs to the signed in user: the favourites, the history of what was looked
 * at, and the dietary preferences that colour the rest.
 *
 * Everything here is scoped to the token: there is no user identifier in a path, the
 * backend reads it from the session.
 */
import { AdditiveRiskSchema } from "./additive.js";
import { EvaluationSchema } from "./evaluation.js";
import { IdSchema, IsoDateTimeSchema, paginated, z } from "./common.js";
import { INGREDIENT_CATEGORIES } from "../domain/ingredients.js";
import { LifeStageSchema, ProductSchema, SpeciesSchema } from "./product.js";

/** A product the user keeps at hand. */
export const FavoriteSchema = z
  .object({
    id: IdSchema,
    product: ProductSchema,
    evaluation: EvaluationSchema,
    addedAt: IsoDateTimeSchema.openapi({
      description: "When the user put it among the favourites",
    }),
  })
  .openapi("Favorite");

export type Favorite = z.infer<typeof FavoriteSchema>;

/** A page of favourites. */
export const ListFavoritesResponseSchema = paginated(FavoriteSchema).openapi(
  "ListFavoritesResponse",
);

export type ListFavoritesResponse = z.infer<typeof ListFavoritesResponseSchema>;

/** The favourite named in the path, by the product it is about. */
export const FavoritePathParamsSchema = z
  .object({ productId: IdSchema })
  .openapi("FavoritePathParams");

export type FavoritePathParams = z.infer<typeof FavoritePathParamsSchema>;

/** How the user got to a product. */
export const HistorySourceSchema = z
  .enum(["scan", "search", "link"])
  .openapi("HistorySource", {
    description: "How the user got to the product",
    example: "scan",
  });

export type HistorySource = z.infer<typeof HistorySourceSchema>;

/** One product the user looked at. */
export const HistoryEntrySchema = z
  .object({
    id: IdSchema,
    product: ProductSchema,
    evaluation: EvaluationSchema,
    viewedAt: IsoDateTimeSchema.openapi({
      description: "When the user looked at it",
    }),
    source: HistorySourceSchema,
  })
  .openapi("HistoryEntry");

export type HistoryEntry = z.infer<typeof HistoryEntrySchema>;

/** A page of history. */
export const ListHistoryResponseSchema = paginated(HistoryEntrySchema).openapi(
  "ListHistoryResponse",
);

export type ListHistoryResponse = z.infer<typeof ListHistoryResponseSchema>;

/** What the client sends to write a line of history. */
export const RecordHistoryEntryRequestSchema = z
  .object({
    productId: IdSchema.openapi({
      description: "The product that was looked at",
    }),
    source: HistorySourceSchema,
  })
  .openapi("RecordHistoryEntryRequest");

export type RecordHistoryEntryRequest = z.infer<
  typeof RecordHistoryEntryRequestSchema
>;

/** The line of history named in the path. */
export const HistoryEntryPathParamsSchema = z
  .object({ entryId: IdSchema })
  .openapi("HistoryEntryPathParams");

export type HistoryEntryPathParams = z.infer<
  typeof HistoryEntryPathParamsSchema
>;

/** What the user wants kept out of the food they are shown. */
export const DietaryPreferencesSchema = z
  .object({
    species: SpeciesSchema.optional().openapi({
      description: "The animal the user feeds, when they said",
    }),
    lifeStage: LifeStageSchema.optional().openapi({
      description: "The life stage of that animal, when they said",
    }),
    avoidIngredientCategories: z.array(z.enum(INGREDIENT_CATEGORIES)).openapi({
      description:
        "Families of ingredients to keep out. Empty means nothing is avoided.",
    }),
    avoidAdditiveRiskAbove: AdditiveRiskSchema.optional().openapi({
      description:
        "Flag every additive riskier than this. Missing means no additive is flagged for this user.",
    }),
  })
  .openapi("DietaryPreferences");

export type DietaryPreferences = z.infer<typeof DietaryPreferencesSchema>;

/** The preferences as the user would have them from now on. */
export const UpdateDietaryPreferencesRequestSchema =
  DietaryPreferencesSchema.openapi("UpdateDietaryPreferencesRequest");

export type UpdateDietaryPreferencesRequest = z.infer<
  typeof UpdateDietaryPreferencesRequestSchema
>;
