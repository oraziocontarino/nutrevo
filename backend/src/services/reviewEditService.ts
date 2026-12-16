/**
 * Proposals to change an evaluation, and what an administrator does with them.
 *
 * Three promises this file keeps, and they are the reason it exists:
 *
 *  - **submitting changes nothing.** The proposal is written `pending` and the
 *    published evaluation is untouched;
 *  - **approving adds a version.** A new `Evaluation` with `version + 1`, pointing
 *    back with `supersedes`, and the previous one gains `supersededBy` and stays.
 *    Nothing is deleted, ever;
 *  - **the public list serves only decided proposals**, and the `status != "pending"`
 *    that says so is in the **query**, not in a filter afterwards.
 */
import type {
  PaginationQuery,
  ReviewEdit,
  ReviewEditStatus,
  SessionUser,
  SubmitReviewEditRequest,
} from "@nutrevo/contracts";
import { AppError } from "../plugins/errorHandler.js";
import { applyChanges } from "../domain/reviewEditApply.js";
import { fromScoreResult, scoreProduct } from "../domain/evaluationBuilder.js";
import type {
  DecidedReviewEditPage,
  Repositories,
  ReviewEditPage,
} from "../repositories/index.js";

/** Everything the routes of `reviewEdits` and of `admin` do. */
export interface ReviewEditService {
  submit(
    user: SessionUser,
    evaluationId: string,
    body: SubmitReviewEditRequest,
    now?: Date,
  ): Promise<ReviewEdit>;
  /** Open: the decided ones only, never somebody else's pending proposal. */
  listForEvaluation(
    evaluationId: string,
    query: PaginationQuery,
  ): Promise<DecidedReviewEditPage>;
  listQueue(
    query: PaginationQuery & { status?: ReviewEditStatus | undefined },
  ): Promise<ReviewEditPage>;
  approve(
    admin: SessionUser,
    reviewEditId: string,
    now?: Date,
  ): Promise<ReviewEdit>;
  reject(
    admin: SessionUser,
    reviewEditId: string,
    reason: string,
    now?: Date,
  ): Promise<ReviewEdit>;
}

/** What the service is built on. */
export interface ReviewEditServiceOptions {
  /**
   * Told that everything cached about a product is now out of date.
   *
   * This is the one risk of putting a cache in front of our own database, and it is
   * worth stating plainly: approving a proposal creates a **new version** of an
   * evaluation, and an entry left in the cache would go on serving the old grade —
   * with the result that the administration panel looks broken. So the keys are
   * dropped here, at the moment the new version is written, and not on a timer.
   *
   * Absent by default: without a cache there is nothing to invalidate.
   */
  readonly onProductChanged?: (barcode: string) => Promise<void>;
}

/** Builds the service. */
export function createReviewEditService(
  repositories: Repositories,
  options: ReviewEditServiceOptions = {},
): ReviewEditService {
  /** The proposal, or the 404 that says there is none. */
  async function pendingOrFail(reviewEditId: string): Promise<ReviewEdit> {
    const edit = await repositories.reviewEdits.byId(reviewEditId);
    if (edit === null) {
      throw new AppError("review_edit_not_found");
    }

    if (edit.status !== "pending") {
      throw new AppError("review_edit_not_pending");
    }

    return edit;
  }

  return {
    async submit(user, evaluationId, body, now = new Date()) {
      const evaluation = await repositories.evaluations.byId(evaluationId);
      if (evaluation === null) {
        throw new AppError("evaluation_not_found");
      }

      // The evaluation is read and not written: a proposal never touches what is
      // published, it only asks.
      return repositories.reviewEdits.insert(
        {
          evaluationId: evaluation.id,
          productId: evaluation.productId,
          proposedBy: user.id,
          rationale: body.rationale,
          changes: body.changes,
        },
        now,
      );
    },

    async listForEvaluation(evaluationId, query) {
      const evaluation = await repositories.evaluations.byId(evaluationId);
      if (evaluation === null) {
        throw new AppError("evaluation_not_found");
      }

      return repositories.reviewEdits.listDecidedForEvaluation(
        evaluation.id,
        query,
      );
    },

    async listQueue(query) {
      return repositories.reviewEdits.list(query);
    },

    async approve(admin, reviewEditId, now = new Date()) {
      const edit = await pendingOrFail(reviewEditId);

      const current = await repositories.evaluations.currentForProduct(
        edit.productId,
      );
      const product = await repositories.products.byId(edit.productId);
      if (current === null || product === null) {
        // The proposal names a product or an evaluation that is no longer there:
        // our bug, not the administrator's, and nothing about it reaches them.
        throw new AppError("internal_error");
      }

      // A corrected composition is corrected on the product too, so the sheet and
      // the judgement never say two different things about the same label.
      const recipeChange = edit.changes.find(
        (change) => change.field === "recipe",
      );
      const scorable =
        recipeChange === undefined
          ? product
          : { ...product, recipe: recipeChange.recipe };

      const applied = applyChanges(scoreProduct(scorable), edit.changes, {
        rationale: current.rationale,
        rationaleSource: current.rationaleSource,
      });

      if (applied.recipeChanged) {
        await repositories.products.updateRecipe(
          product.id,
          scorable.recipe,
          now,
        );
      }

      const next = await repositories.evaluations.insert(
        fromScoreResult(applied.scored, {
          productId: product.id,
          rationale: applied.rationale,
          rationaleSource: applied.rationaleSource,
          version: current.version + 1,
          supersedes: current.id,
        }),
        now,
      );

      // The old version stays and learns what replaced it. Two rows, both readable,
      // which is what «niente cancellazioni» means in a collection.
      await repositories.evaluations.markSuperseded(current.id, next.id);

      const decided = await repositories.reviewEdits.decide(edit.id, {
        status: "approved",
        decidedBy: admin.id,
        decidedAt: now,
        resultingEvaluationId: next.id,
      });

      if (decided === null) {
        // Somebody else decided it between the read and the write.
        throw new AppError("review_edit_not_pending");
      }

      // The exact point the cache is invalidated: a new version of the evaluation
      // exists, so nothing remembered about this product may be served again. After
      // the write, so a failure to invalidate cannot stop an approval — and before
      // the answer, so the administrator never reads a stale sheet of their own
      // decision.
      if (product.barcode !== undefined) {
        await options.onProductChanged?.(product.barcode);
      }

      return decided;
    },

    async reject(admin, reviewEditId, reason, now = new Date()) {
      const edit = await pendingOrFail(reviewEditId);

      const decided = await repositories.reviewEdits.decide(edit.id, {
        status: "rejected",
        decidedBy: admin.id,
        decidedAt: now,
        rejectionReason: reason,
      });

      if (decided === null) {
        throw new AppError("review_edit_not_pending");
      }

      return decided;
    },
  };
}
