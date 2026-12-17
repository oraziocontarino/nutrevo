/**
 * The search for a product that is not in the catalogue yet.
 *
 * `createLookup` and `selectLookupCandidate` answer the very same `LookupResult`, a
 * union discriminated on `status`, so a client narrows it with one `switch`.
 *
 * «It is none of these» is **not** a fourth candidate: it is the `kind: "none"` variant
 * of the choice the client sends back. Modelling it as a candidate is the classic
 * mistake.
 */
import { EvaluationSchema } from "./evaluation.js";
import { IdSchema, IsoDateTimeSchema, z } from "./common.js";
import {
  ProductCandidateSchema,
  ProductSchema,
  SpeciesSchema,
} from "./product.js";

/** At most this many candidates are ever proposed. */
export const MAX_LOOKUP_CANDIDATES = 3;

/** The least a free text search can be. */
export const MIN_LOOKUP_QUERY_LENGTH = 2;

/** Where a lookup is. The five states of the row are the five of `LookupResult`. */
export const LookupStatusSchema = z
  .enum(["pending", "resolved", "candidates", "not_found", "failed"])
  .openapi("LookupStatus", {
    description:
      "Where the search is. While it is `pending` the client reads the lookup again, with a growing wait.",
    example: "pending",
  });

export type LookupStatus = z.infer<typeof LookupStatusSchema>;

/** What the user is looking for: a name, a barcode, or both. */
export const CreateLookupRequestSchema = z
  .object({
    query: z
      .string()
      .min(
        MIN_LOOKUP_QUERY_LENGTH,
        `The search is at least ${String(MIN_LOOKUP_QUERY_LENGTH)} characters`,
      )
      .optional()
      .openapi({
        description: "Free text: brand, name, whatever is on the package",
        example: "Buona Crocchetta adult chicken",
      }),
    barcode: z
      .string()
      .min(8)
      .max(14)
      .regex(/^[0-9]+$/, "A barcode is made of digits only")
      .optional()
      .openapi({
        description: "EAN or UPC read from the package",
        example: "8012345678907",
      }),
    species: SpeciesSchema.optional().openapi({
      description: "Narrows the search when the user knows the animal",
    }),
  })
  .refine(
    (request) => request.query !== undefined || request.barcode !== undefined,
    {
      error: "Give at least a search text or a barcode",
      path: ["query"],
    },
  )
  .openapi("CreateLookupRequest");

export type CreateLookupRequest = z.infer<typeof CreateLookupRequestSchema>;

/**
 * What the user answers when candidates are proposed: one of them, or none of them.
 */
export const CandidateChoiceSchema = z
  .discriminatedUnion("kind", [
    z
      .object({
        kind: z.literal("candidate"),
        candidateId: IdSchema.openapi({
          description: "The `candidateId` of the chosen candidate",
        }),
      })
      .openapi("CandidateChoicePicked"),
    z.object({ kind: z.literal("none") }).openapi("CandidateChoiceNone", {
      description:
        "«It is none of these». Not a candidate: a variant of the answer.",
    }),
  ])
  .openapi("CandidateChoice");

export type CandidateChoice = z.infer<typeof CandidateChoiceSchema>;

/** The body of `selectLookupCandidate`. */
export const SelectCandidateRequestSchema = z
  .object({ choice: CandidateChoiceSchema })
  .openapi("SelectCandidateRequest");

export type SelectCandidateRequest = z.infer<
  typeof SelectCandidateRequestSchema
>;

/**
 * Why a lookup gave up, as a stable key.
 *
 * The four are the four ways the search can break: the provider could not be reached,
 * it answered something the schema refuses, the extraction did not produce a recipe,
 * or the whole thing ran out of time.
 */
export const LookupFailureReasonSchema = z
  .enum([
    "ai_unavailable",
    "ai_invalid_response",
    "extraction_failed",
    "timeout",
  ])
  .openapi("LookupFailureReason", {
    description:
      "Why the search gave up, as a stable key the interface translates",
    example: "ai_unavailable",
  });

export type LookupFailureReason = z.infer<typeof LookupFailureReasonSchema>;

/** The search landed on one product: it was extracted, scored and registered. */
export const LookupResolvedSchema = z
  .object({
    status: z.literal("resolved"),
    lookupId: IdSchema,
    product: ProductSchema,
    evaluation: EvaluationSchema,
  })
  .openapi("LookupResolved");

/** The search found similar products: at most three, closest first. */
export const LookupCandidatesSchema = z
  .object({
    status: z.literal("candidates"),
    lookupId: IdSchema,
    candidates: z
      .array(ProductCandidateSchema)
      .min(1, "A choice is asked only when there is something to choose")
      .max(
        MAX_LOOKUP_CANDIDATES,
        `At most ${String(MAX_LOOKUP_CANDIDATES)} candidates are proposed`,
      )
      .openapi({ description: "The closest products, at most three" }),
  })
  .openapi("LookupCandidates");

/**
 * Why a search ended with nothing to show.
 *
 * Four ways, and they are not the same thing to the person waiting. `no_match` is the
 * plain one: we looked and there is no such product. `not_pet_food` is the one the
 * catalogue gate raises — something was found, and it did not look like food for a
 * dog or a cat, so it was not registered and not judged.
 *
 * The other two are not «we looked and found nothing»: they are requests, and the
 * interface answers each with something to do. `invalid_barcode` says the reading
 * went wrong — the last digit of the code does not match the others, so it cannot be
 * a real code — and the person frames the box again. `name_needed` says the code is a
 * real one that nobody we can ask knows, and that a search by number cannot work: the
 * person writes brand and name as printed on the box, and the search starts again by
 * name, **keeping the code**. Neither is a hole in the catalogue, and neither is
 * remembered as one.
 *
 * The key exists so the interface can say a different sentence, and for nothing else:
 * no text travels in a contract. It is **required** on purpose. An optional reason
 * would be missing on every old row and on every client that forgot it, and would
 * quietly collapse back into «not found» for good.
 */
export const LookupNotFoundReasonSchema = z
  .enum(["no_match", "not_pet_food", "invalid_barcode", "name_needed"])
  .openapi("LookupNotFoundReason", {
    description:
      "Why nothing is shown, as a stable key the interface translates: nothing matched, what was found is not pet food, the barcode was misread, or the barcode is unknown and the name is needed to search",
    example: "no_match",
  });

export type LookupNotFoundReason = z.infer<typeof LookupNotFoundReasonSchema>;

/**
 * The search was made and found nothing.
 *
 * It means exactly one thing: the AI looked and there is nothing to show. A search
 * that broke is `failed`, never this — telling a user «this product does not exist»
 * because the provider was unreachable is a lie, and the worst one to tell.
 */
export const LookupNotFoundSchema = z
  .object({
    status: z.literal("not_found"),
    lookupId: IdSchema,
    reason: LookupNotFoundReasonSchema,
  })
  .openapi("LookupNotFound");

/**
 * The search broke before it could answer. Not the same as finding nothing: the
 * product may well exist, and trying again is worth it.
 */
export const LookupFailedSchema = z
  .object({
    status: z.literal("failed"),
    lookupId: IdSchema,
    failureReason: LookupFailureReasonSchema,
  })
  .openapi("LookupFailed");

/** The AI is still searching: the client reads the lookup again, with a growing wait. */
export const LookupPendingSchema = z
  .object({ status: z.literal("pending"), lookupId: IdSchema })
  .openapi("LookupPending");

/** What a lookup answers with, whichever of the five ways it went. */
export const LookupResultSchema = z
  .discriminatedUnion("status", [
    LookupPendingSchema,
    LookupResolvedSchema,
    LookupCandidatesSchema,
    LookupNotFoundSchema,
    LookupFailedSchema,
  ])
  .openapi("LookupResult");

export type LookupResult = z.infer<typeof LookupResultSchema>;

/** The stored lookup: what was asked, where it went, and what it produced. */
export const LookupSchema = z
  .object({
    id: IdSchema,
    status: LookupStatusSchema,
    request: CreateLookupRequestSchema.openapi({
      description: "What was asked, kept as it was asked",
    }),
    candidates: z
      .array(ProductCandidateSchema)
      .max(MAX_LOOKUP_CANDIDATES)
      .optional()
      .openapi({ description: "Set only while the status is `candidates`" }),
    productId: IdSchema.optional().openapi({
      description: "The product the search landed on, once it is registered",
    }),
    evaluationId: IdSchema.optional().openapi({
      description: "The evaluation served for that product",
    }),
    createdAt: IsoDateTimeSchema,
    expiresAt: IsoDateTimeSchema.openapi({
      description:
        "After this instant the lookup is gone and reading it answers `lookup_expired`",
    }),
    failureReason: LookupFailureReasonSchema.optional().openapi({
      description: "Set only while the status is `failed`",
    }),
    notFoundReason: LookupNotFoundReasonSchema.optional().openapi({
      description:
        "Set only while the status is `not_found`. A row written before this field existed means `no_match`.",
    }),
  })
  .openapi("Lookup");

export type Lookup = z.infer<typeof LookupSchema>;

/** The lookup named in the path. */
export const LookupPathParamsSchema = z
  .object({ lookupId: IdSchema })
  .openapi("LookupPathParams");

export type LookupPathParams = z.infer<typeof LookupPathParamsSchema>;
