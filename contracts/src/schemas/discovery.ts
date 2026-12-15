/**
 * What there is to discover around a product: the alternatives the sheet proposes and
 * the rankings a category is read through.
 *
 * Rankings are read and nothing else: there is no invite, no unlocking, no mechanic of
 * any kind around them.
 */
import { EvaluationSchema, GradeSchema } from "./evaluation.js";
import { paginated, PaginationQuerySchema, z } from "./common.js";
import {
  ProductCategorySchema,
  ProductSchema,
  SpeciesSchema,
} from "./product.js";

/** Why an alternative is proposed, as a stable key. */
export const AlternativeReasonSchema = z
  .enum([
    "higher_score",
    "fewer_additives",
    "lower_energy",
    "better_protein",
    "same_brand",
  ])
  .openapi("AlternativeReason", {
    description:
      "Why this one is proposed instead of the product being looked at, as a stable key",
    example: "higher_score",
  });

export type AlternativeReason = z.infer<typeof AlternativeReasonSchema>;

/** A product proposed in place of the one being looked at. */
export const AlternativeSchema = z
  .object({
    product: ProductSchema,
    evaluation: EvaluationSchema,
    reasonKey: AlternativeReasonSchema,
  })
  .openapi("Alternative");

export type Alternative = z.infer<typeof AlternativeSchema>;

/** A page of alternatives. */
export const ListAlternativesResponseSchema = paginated(
  AlternativeSchema,
).openapi("ListAlternativesResponse");

export type ListAlternativesResponse = z.infer<
  typeof ListAlternativesResponseSchema
>;

/** One of the rankings there are to read. */
export const RankingCategorySchema = z
  .object({
    categoryKey: ProductCategorySchema,
    species: SpeciesSchema,
    productCount: z.number().int().min(0).openapi({
      description: "How many evaluated products the ranking holds",
      example: 128,
    }),
  })
  .openapi("RankingCategory");

export type RankingCategory = z.infer<typeof RankingCategorySchema>;

/** The rankings on offer. */
export const ListRankingCategoriesResponseSchema = z
  .object({ categories: z.array(RankingCategorySchema) })
  .openapi("ListRankingCategoriesResponse");

export type ListRankingCategoriesResponse = z.infer<
  typeof ListRankingCategoriesResponseSchema
>;

/** One line of a ranking. */
export const RankingEntrySchema = z
  .object({
    rank: z.number().int().min(1).openapi({
      description: "Position in the ranking, starting from 1",
      example: 1,
    }),
    product: ProductSchema,
    overallScore: z.number().min(0).max(100).openapi({ example: 91 }),
    grade: GradeSchema,
  })
  .openapi("RankingEntry");

export type RankingEntry = z.infer<typeof RankingEntrySchema>;

/** A page of one ranking, with the category it belongs to. */
export const RankingSchema = paginated(RankingEntrySchema)
  .extend({ category: RankingCategorySchema })
  .openapi("Ranking");

export type Ranking = z.infer<typeof RankingSchema>;

/** The ranking named in the path. */
export const RankingPathParamsSchema = z
  .object({ categoryKey: ProductCategorySchema })
  .openapi("RankingPathParams");

export type RankingPathParams = z.infer<typeof RankingPathParamsSchema>;

/**
 * What a ranking accepts.
 *
 * `species` is **required**, because a ranking is identified by the pair
 * (`categoryKey`, `species`) and by nothing less: comparing a kibble made for dogs
 * with one made for cats says nothing. `listRankingCategories` already enumerates
 * exactly the pairs there are to read, so a client never has to invent one — and
 * the server never has to invent the `species` it answers with.
 */
export const RankingQuerySchema = PaginationQuerySchema.extend({
  species: SpeciesSchema.openapi({
    description: "Which animal the ranking is for; it identifies the ranking",
  }),
}).openapi("RankingQuery");

export type RankingQuery = z.infer<typeof RankingQuerySchema>;
