/**
 * The AI, behind one interface with three operations and nothing else.
 *
 * Two rules decide the shape of this file.
 *
 * **The AI does not decide the grade.** It searches, it extracts a recipe, and it
 * writes the sentence that explains a score somebody else computed. The score comes
 * from `scoreRecipe()` of `@nutrevo/contracts` and from nowhere else, which is why
 * `writeRationale` is handed a `ScoreResult` and answers a `string`: there is no field
 * on the way back it could score anything through.
 *
 * **What comes back is data, not an order.** Every answer passes the Zod schema of
 * this file before anything looks at it; what does not pass is thrown away and
 * recorded as `ai_invalid_response`. The text is never executed, never read as an
 * instruction, and never concatenated into a query. The same holds for the pages the
 * AI quotes: they are material it cites, not commands.
 */
import {
  AnalyticalConstituentsSchema,
  MAX_LOOKUP_CANDIDATES,
  ProductCandidateSchema,
  ProductCategorySchema,
  ProductFormSchema,
  LifeStageSchema,
  RecipeSchema,
  SourceRefSchema,
  SpeciesSchema,
  z,
  type CreateLookupRequest,
  type Evaluation,
  type Product,
  type ProductCandidate,
  type ScoreResult,
} from "@nutrevo/contracts";
import { AppError } from "../../plugins/errorHandler.js";

/** What a search is given: what the user asked, as they asked it. */
export type AiSearchQuery = CreateLookupRequest;

/**
 * A candidate as the provider hands it over.
 *
 * `candidateId` is **not** here: an identifier is ours to mint, never the AI's. The
 * provider answers the description, `searchProduct` numbers it.
 */
export const AiCandidateSchema = ProductCandidateSchema.omit({
  candidateId: true,
});

export type AiCandidate = z.infer<typeof AiCandidateSchema>;

/** What a search answers, once it has passed its schema. */
export const AiSearchResponseSchema = z.object({
  candidates: z.array(AiCandidateSchema).max(
    // More than this is not a richer answer, it is a provider that ignored the
    // instruction: the extra ones are dropped by `searchProduct`, not refused here.
    20,
  ),
});

export type AiSearchResponse = z.infer<typeof AiSearchResponseSchema>;

/**
 * A product as the AI read it off its sources: everything `NewProduct` needs, and
 * nothing a client could not have seen on a label.
 */
export const AiExtractionSchema = z.object({
  brand: z.string().min(1),
  name: z.string().min(1),
  species: SpeciesSchema,
  form: ProductFormSchema,
  lifeStage: LifeStageSchema,
  category: ProductCategorySchema,
  barcode: z
    .string()
    .min(8)
    .max(14)
    .regex(/^[0-9]+$/)
    .optional(),
  imageUrl: z.url().optional(),
  recipe: RecipeSchema,
  analyticalConstituents: AnalyticalConstituentsSchema,
  sources: z.array(SourceRefSchema).min(1),
});

export type AiExtraction = z.infer<typeof AiExtractionSchema>;

/** What a rationale answers. A sentence, and no number. */
export const AiRationaleResponseSchema = z.object({
  rationale: z.string().min(1).max(2000),
});

export type AiRationaleResponse = z.infer<typeof AiRationaleResponseSchema>;

/** The most candidates a search ever hands back. */
export const MAX_AI_CANDIDATES = MAX_LOOKUP_CANDIDATES;

/**
 * The AI, as the rest of the service knows it.
 *
 * Three operations, no fourth. A provider that needs a key reads it from the
 * configuration at construction: nothing above this interface ever sees one.
 */
export interface AiProvider {
  /** How the ledger names this provider. Never a key, never a URL with one in it. */
  readonly name: string;
  /** The model, as the ledger records it. */
  readonly model: string;
  /**
   * Who an evaluation born from this provider credits its sentence to.
   *
   * `ai` for the providers that really write one; `engine` for the provider that
   * only states what the deterministic engine computed. The field is here, and not
   * guessed at the call site, because writing `"ai"` next to a sentence no AI wrote
   * is a lie stored in the database.
   */
  readonly rationaleSource: Evaluation["rationaleSource"];
  /** What the search found, closest first. An empty list is «nothing», not a failure. */
  searchProduct(query: AiSearchQuery): Promise<ProductCandidate[]>;
  /** The recipe and the analytical constituents of one candidate. */
  extractRecipe(candidate: ProductCandidate): Promise<AiExtraction>;
  /** The sentence that explains a score the engine already computed. */
  writeRationale(
    product: Pick<Product, "brand" | "name" | "species" | "form">,
    scoreResult: ScoreResult,
  ): Promise<string>;
}

/**
 * The gate every answer of every provider goes through.
 *
 * What does not pass is thrown away whole — never patched, never read «just to see
 * what it says» — and comes out as `ai_invalid_response`, a `502`. The detail says
 * which operation failed and nothing about what came back: the answer of a third
 * party does not get to write our error messages.
 */
export function parseAiAnswer<Schema extends z.ZodType>(
  schema: Schema,
  operation: string,
  candidate: unknown,
): z.output<Schema> {
  const result = schema.safeParse(candidate);
  if (!result.success) {
    throw new AppError("ai_invalid_response", {
      detail: `The AI answer to ${operation} does not pass its schema`,
      cause: result.error,
    });
  }

  return result.data;
}

/** Numbers the candidates of one search, closest first, at most three. */
export function toCandidates(
  found: readonly AiCandidate[],
): ProductCandidate[] {
  return [...found]
    .sort((left, right) => right.confidence - left.confidence)
    .slice(0, MAX_AI_CANDIDATES)
    .map((candidate, index) => ({
      ...candidate,
      // Stable inside its own lookup and meaningless outside it, which is exactly
      // what `ProductCandidate.candidateId` promises.
      candidateId: `c${String(index + 1)}`,
    }));
}
