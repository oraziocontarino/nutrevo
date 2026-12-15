/**
 * The proposal to change an evaluation.
 *
 * It is born `pending`, an administrator approves or rejects it from the admin panel,
 * and an approved one creates the next version of the evaluation — the previous one
 * stays. Nothing here edits an evaluation in place.
 */
import {
  FlagSeveritySchema,
  IngredientFlagCodeSchema,
  ScoreCriterionSchema,
} from "./evaluation.js";
import {
  IdSchema,
  IsoDateTimeSchema,
  paginated,
  PaginationQuerySchema,
  z,
} from "./common.js";
import { RecipeSchema } from "./product.js";

/** The least a human explanation must be, for a proposal and for a rejection. */
export const MIN_REVIEW_EDIT_REASON_LENGTH = 10;

/** Where a proposal is. */
export const ReviewEditStatusSchema = z
  .enum(["pending", "approved", "rejected"])
  .openapi("ReviewEditStatus", {
    description: "Where the proposal is. It is born `pending`.",
    example: "pending",
  });

export type ReviewEditStatus = z.infer<typeof ReviewEditStatusSchema>;

/** What a proposal is allowed to touch. */
export const ReviewEditFieldSchema = z
  .enum(["rationale", "criterionScore", "flag", "recipe"])
  .openapi("ReviewEditField", {
    description: "What the proposal wants to change",
    example: "rationale",
  });

export type ReviewEditField = z.infer<typeof ReviewEditFieldSchema>;

/** Rewriting the reasoning, leaving the numbers alone. */
export const RationaleChangeSchema = z
  .object({
    field: z.literal("rationale"),
    rationale: z.string().min(1).openapi({
      description: "The reasoning as the proposal would write it",
    }),
  })
  .openapi("RationaleChange");

/** Correcting one criterion. The overall score is recomputed, never sent. */
export const CriterionScoreChangeSchema = z
  .object({
    field: z.literal("criterionScore"),
    criterion: ScoreCriterionSchema,
    score: z.number().min(0).max(100).openapi({
      description: "The score the criterion should have, from 0 to 100",
      example: 64,
    }),
  })
  .openapi("CriterionScoreChange");

/** Adding or removing one flag on one ingredient. */
export const FlagChangeSchema = z
  .object({
    field: z.literal("flag"),
    action: z.enum(["add", "remove"]).openapi({
      description: "Whether the flag should appear or go",
      example: "add",
    }),
    ingredientName: z.string().min(1).openapi({
      description: "The ingredient the flag is about",
      example: "BHA",
    }),
    severity: FlagSeveritySchema,
    code: IngredientFlagCodeSchema,
  })
  .openapi("FlagChange");

/** Correcting the composition itself, which makes the engine score it again. */
export const RecipeChangeSchema = z
  .object({
    field: z.literal("recipe"),
    recipe: RecipeSchema.openapi({
      description: "The composition as the proposal would read it",
    }),
  })
  .openapi("RecipeChange");

/** One change a proposal asks for. */
export const ReviewEditChangeSchema = z
  .discriminatedUnion("field", [
    RationaleChangeSchema,
    CriterionScoreChangeSchema,
    FlagChangeSchema,
    RecipeChangeSchema,
  ])
  .openapi("ReviewEditChange");

export type ReviewEditChange = z.infer<typeof ReviewEditChangeSchema>;

/** A proposal to change an evaluation. */
export const ReviewEditSchema = z
  .object({
    id: IdSchema,
    evaluationId: IdSchema.openapi({
      description: "The evaluation the proposal is about",
    }),
    productId: IdSchema.openapi({
      description:
        "The product behind that evaluation, so the queue can be read",
    }),
    status: ReviewEditStatusSchema,
    proposedBy: IdSchema.openapi({ description: "Who proposed it" }),
    rationale: z.string().min(MIN_REVIEW_EDIT_REASON_LENGTH).openapi({
      description:
        "Why the change is proposed. This is the argument of the proposal, not the reasoning of the evaluation.",
      example: "The label lists chicken meal, not fresh chicken",
    }),
    changes: z
      .array(ReviewEditChangeSchema)
      .min(1, "A proposal carries at least one change")
      .openapi({ description: "What the proposal would change" }),
    createdAt: IsoDateTimeSchema,
    decidedAt: IsoDateTimeSchema.optional().openapi({
      description: "When it was approved or rejected",
    }),
    decidedBy: IdSchema.optional().openapi({
      description: "The administrator who decided",
    }),
    rejectionReason: z
      .string()
      .min(MIN_REVIEW_EDIT_REASON_LENGTH)
      .optional()
      .openapi({
        description: "Why it was rejected, shown to whoever proposed it",
      }),
    resultingEvaluationId: IdSchema.optional().openapi({
      description: "The new version of the evaluation an approval created",
    }),
  })
  .openapi("ReviewEdit");

export type ReviewEdit = z.infer<typeof ReviewEditSchema>;

/** What a user sends to propose a change. */
export const SubmitReviewEditRequestSchema = z
  .object({
    rationale: z
      .string()
      .min(
        MIN_REVIEW_EDIT_REASON_LENGTH,
        `Say why in at least ${String(MIN_REVIEW_EDIT_REASON_LENGTH)} characters`,
      )
      .openapi({ description: "Why the change is proposed" }),
    changes: z
      .array(ReviewEditChangeSchema)
      .min(1, "A proposal carries at least one change"),
  })
  .openapi("SubmitReviewEditRequest");

export type SubmitReviewEditRequest = z.infer<
  typeof SubmitReviewEditRequestSchema
>;

/** What an administrator sends to reject a proposal. */
export const RejectReviewEditRequestSchema = z
  .object({
    reason: z
      .string()
      .min(
        MIN_REVIEW_EDIT_REASON_LENGTH,
        `Say why in at least ${String(MIN_REVIEW_EDIT_REASON_LENGTH)} characters`,
      )
      .openapi({
        description: "Why it is rejected. It is shown to whoever proposed it.",
        example: "The label of the 12 kg pack says something else",
      }),
  })
  .openapi("RejectReviewEditRequest");

export type RejectReviewEditRequest = z.infer<
  typeof RejectReviewEditRequestSchema
>;

/** What the admin queue accepts. */
export const ListReviewEditsQuerySchema = PaginationQuerySchema.extend({
  status: ReviewEditStatusSchema.optional().openapi({
    description:
      "Keep only the proposals in this state. Missing means all of them.",
  }),
}).openapi("ListReviewEditsQuery");

export type ListReviewEditsQuery = z.infer<typeof ListReviewEditsQuerySchema>;

/**
 * A proposal that has already been decided.
 *
 * It is what the **public** list of an evaluation serves: a `pending` proposal belongs
 * to whoever wrote it until an administrator decides it, so it never appears there.
 * The admin queue reads `ReviewEdit`, which does carry the pending ones.
 */
export const DecidedReviewEditSchema = ReviewEditSchema.extend({
  status: z.enum(["approved", "rejected"]).openapi({
    description:
      "Only a decided proposal is served publicly: a `pending` one is never listed on an evaluation",
  }),
}).openapi("DecidedReviewEdit");

export type DecidedReviewEdit = z.infer<typeof DecidedReviewEditSchema>;

/** A page of proposals, the pending ones included. The admin queue reads this. */
export const ListReviewEditsResponseSchema = paginated(
  ReviewEditSchema,
).openapi("ListReviewEditsResponse");

export type ListReviewEditsResponse = z.infer<
  typeof ListReviewEditsResponseSchema
>;

/** A page of decided proposals, which is what anybody may read on an evaluation. */
export const ListDecidedReviewEditsResponseSchema = paginated(
  DecidedReviewEditSchema,
).openapi("ListDecidedReviewEditsResponse");

export type ListDecidedReviewEditsResponse = z.infer<
  typeof ListDecidedReviewEditsResponseSchema
>;

/** The proposal named in the path. */
export const ReviewEditPathParamsSchema = z
  .object({ reviewEditId: IdSchema })
  .openapi("ReviewEditPathParams");

export type ReviewEditPathParams = z.infer<typeof ReviewEditPathParamsSchema>;
