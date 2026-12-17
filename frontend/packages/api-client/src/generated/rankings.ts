// @generated — do not edit.
// Written by `npm run api:codegen` from contracts/openapi.json.
// Change the contract in contracts/src/, run `npm run contracts:build`, then regenerate.

import { baseApi as api } from "../baseApi";
const injectedRtkApi = api.injectEndpoints({
  endpoints: (build) => ({
    listRankingCategories: build.query<
      ListRankingCategoriesApiResponse,
      ListRankingCategoriesApiArg
    >({
      query: () => ({ url: `/api/rankings` }),
    }),
    getRanking: build.query<GetRankingApiResponse, GetRankingApiArg>({
      query: (queryArg) => ({
        url: `/api/rankings/${queryArg.categoryKey}`,
        params: {
          page: queryArg.page,
          pageSize: queryArg.pageSize,
          species: queryArg.species,
        },
      }),
    }),
  }),
  overrideExisting: false,
});
export { injectedRtkApi as generatedRankingsApi };
export type ListRankingCategoriesApiResponse =
  /** status 200 The rankings on offer */ ListRankingCategoriesResponse;
export type ListRankingCategoriesApiArg = void;
export type GetRankingApiResponse =
  /** status 200 A page of the ranking */ Ranking;
export type GetRankingApiArg = {
  /** Kind of food, used by the catalogue, by the alternatives and by the rankings */
  categoryKey: ProductCategory;
  /** Page to read, starting from 1 */
  page?: number;
  /** How many items the page holds */
  pageSize?: number;
  /** Which animal the ranking is for; it identifies the ranking */
  species: Species & unknown;
};
export type ProductCategory =
  | "dry_complete"
  | "wet_complete"
  | "raw"
  | "treats"
  | "supplements"
  | "complementary";
export type Species = "dog" | "cat";
export type RankingCategory = {
  categoryKey: ProductCategory;
  /** How many evaluated products the ranking holds */
  productCount: number;
  species: Species;
};
export type ListRankingCategoriesResponse = {
  categories: RankingCategory[];
};
export type ProblemCode =
  | "validation_failed"
  | "unauthorized"
  | "forbidden"
  | "invalid_credentials"
  | "session_expired"
  | "email_taken"
  | "reset_token_invalid"
  | "reset_token_expired"
  | "wrong_password"
  | "oauth_state_invalid"
  | "oauth_provider_unavailable"
  | "oauth_provider_not_enabled"
  | "not_found"
  | "product_not_found"
  | "evaluation_not_found"
  | "lookup_not_found"
  | "lookup_expired"
  | "review_edit_not_found"
  | "review_edit_not_pending"
  | "product_report_not_found"
  | "product_report_not_open"
  | "product_report_limit_reached"
  | "ranking_not_found"
  | "favorite_already_exists"
  | "history_entry_not_found"
  | "pet_not_found"
  | "conflict"
  | "duplicate_product"
  | "rate_limited"
  | "payload_too_large"
  | "ai_unavailable"
  | "ai_invalid_response"
  | "backend_unavailable"
  | "internal_error";
export type Problem = {
  code: ProblemCode;
  /** Human readable explanation of this one occurrence. Never holds internal messages, exceptions or stack traces. */
  detail?: string;
  /** URI reference of the occurrence, usually the request path */
  instance?: string;
  /** The HTTP status code, repeated inside the body */
  status: number;
  /** Short, human readable summary of the problem type */
  title: string;
  /** Identifier of the request, to find it again in the logs */
  traceId?: string;
  /** URI reference that identifies the problem type */
  type: string;
};
export type Grade = "A" | "B" | "C" | "D" | "E";
export type AnalyticalConstituents = {
  /** Crude ash, the inorganic matter */
  ash?: number;
  /** Every value of this panel is read per 100 g of food as sold. Said here, not left as an unwritten convention. */
  basis: "per_100g";
  /** Carbohydrate as declared or as computed by difference. When missing, the domain estimates it. */
  carbohydrateEstimate?: number;
  /** Energy of 100 g of food as sold. When missing, the domain estimates it from the macronutrients. */
  energyKcalPer100g?: number;
  /** Crude fat and oils */
  fat?: number;
  /** Crude fibre */
  fibre?: number;
  /** Water */
  moisture?: number;
  /** Crude protein */
  protein?: number;
};
export type IsoDateTime = string;
export type ProductForm = "dry" | "wet" | "raw" | "treat" | "supplement";
export type Id = string;
export type LifeStage = "puppy_kitten" | "adult" | "senior" | "all";
export type Ingredient = {
  /** Family the ingredient belongs to, from `classifyIngredient` of the shared domain */
  category:
    | "named_meat"
    | "meat_meal"
    | "animal_by_product"
    | "grain"
    | "refined_grain"
    | "legume"
    | "vegetable"
    | "fruit"
    | "fat_oil"
    | "fibre"
    | "additive_artificial"
    | "additive_natural"
    | "vitamin_mineral"
    | "preservative_artificial"
    | "sweetener"
    | "unknown";
  /** Whether the label names the species it comes from (`chicken`) instead of a generic group (`meat and animal derivatives`) */
  isNamedSource: boolean;
  /** The label, as printed, in the language of the package */
  name: string;
  /** Share declared on the label. Missing when the label does not say. */
  percentage?: number;
  /** Place in the composition, starting from 1. The order is the order of the label, which is by decreasing weight. */
  position: number;
};
export type Recipe = {
  /** How much of the recipe carries a declared percentage. 100 means every ingredient says its share. */
  declaredPercentageCoverage: number;
  /** The composition, in the order of the label: position 1 weighs the most */
  ingredients: Ingredient[];
  /** What the label adds and the fields above cannot hold */
  notes?: string;
};
export type SourceRef = {
  /** What kind of site it is */
  kind: "manufacturer" | "retailer" | "database" | "other";
  retrievedAt: IsoDateTime & unknown;
  /** Title of the page, when it has one */
  title?: string;
  /** Page the information was read from */
  url: string;
};
export type ProductTarget =
  | "neutered"
  | "weight_control"
  | "sensitive_digestion"
  | "hairball"
  | "indoor"
  | "hypoallergenic"
  | "joint_support";
export type Product = {
  analyticalConstituents: AnalyticalConstituents;
  /** EAN or UPC, digits only */
  barcode?: string;
  brand: string;
  category: ProductCategory;
  createdAt: IsoDateTime;
  form: ProductForm;
  id: Id;
  /** Picture of the package, when a source has one */
  imageUrl?: string;
  lifeStage: LifeStage;
  name: string;
  recipe: Recipe;
  /** Where the product was read from */
  sources: SourceRef[];
  species: Species;
  /** The claims the label makes about who the food is for. Always present: an empty array means the label declares none. It is never `undefined`, so no client has to tell «missing» from «none». */
  targets: ProductTarget[];
  updatedAt: IsoDateTime;
};
export type RankingEntry = {
  grade: Grade;
  overallScore: number;
  product: Product;
  /** Position in the ranking, starting from 1 */
  rank: number;
};
export type PaginationMeta = {
  /** Page this answer holds */
  page: number;
  /** How many items the page holds */
  pageSize: number;
  /** Items in the whole collection */
  total: number;
  /** How many pages the collection takes */
  totalPages: number;
};
export type Ranking = {
  category: RankingCategory;
  items: RankingEntry[];
  meta: PaginationMeta;
};
export type ValidationMessageParams = {
  maximum?: number;
  minimum?: number;
};
export type ValidationIssue = {
  /** Machine readable reason: the Zod issue code or a domain rule */
  code: string;
  /** English, written by Zod, for a log and for a developer. NEVER shown to a person: the sentence comes from `key` through the dictionary of the client. */
  debugMessage: string;
  /** Stable key of the message to show under the field, from `VALIDATION_MESSAGE_KEYS`. The sentence is the client's. A key the client does not know becomes a generic one. */
  key: string;
  params: ValidationMessageParams;
  /** Dotted path of the field at fault, empty when the whole body is at fault. This is what a form passes to `setError`. */
  path: string;
};
export type ValidationProblem = Problem & {
  code?: "validation_failed";
  issues: ValidationIssue[];
};
export const {
  useListRankingCategoriesQuery,
  useLazyListRankingCategoriesQuery,
  useGetRankingQuery,
  useLazyGetRankingQuery,
} = injectedRtkApi;
