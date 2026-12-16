/**
 * The two things an administrator may do to a product: withdraw it, or correct it.
 *
 * ## Withdrawing is `retire`, never a `deleteOne`
 *
 * History, favourites and evaluations all point at the document. One that vanishes
 * leaves them broken, so a withdrawal is a field: the product leaves the catalogue,
 * the search, the sheet, the rankings and the alternatives, and the row stays.
 *
 * **And the withdrawal has to survive the next scan.** The trap is worth naming,
 * because it is the whole reason the user asked for the cache to be remembered: if
 * the data came from Open Pet Food Facts, step 2 of the chain does not find the
 * withdrawn product, step 3 asks OPFF, OPFF answers happily, and the product is back
 * — a decision that undoes itself. It is closed in two places, both of them
 * structural rather than remembered:
 *
 *  1. `fromCatalogue` of `lookupService` asks `products.retiredByBarcode` and
 *     **stops the chain at step 2**, answering `not_found`;
 *  2. `products.upsertByIdentity` refuses to write over a withdrawn identity, so a
 *     seventh step added to the chain in six months inherits the refusal.
 *
 * ## Correcting produces a new version, and the previous one stays
 *
 * Exactly like an approved proposal. Species, form and life stage move every
 * threshold of the engine, so there is no edit that leaves the grade alone: the
 * evaluation is recomputed, written as `version + 1` with `supersedes`, and the one
 * before it gains `supersededBy` and stays where it is.
 *
 * ## The cache is invalidated where it cannot be forgotten
 *
 * Not at the bottom of a route — the next route would forget it — but inside
 * `record`, the one function that writes the trace. Neither operation can answer its
 * caller without going through it, so «the product changed» means «the trace is
 * written **and** nothing cached about it may be served again», as one act. A
 * product with no barcode has nothing cached to drop, and that is a quiet no-op, not
 * a failure.
 */
import type {
  ProductChange,
  ProductChangeAction,
  Product,
  SessionUser,
  UpdateProductRequest,
  UpdateProductResponse,
} from "@nutrevo/contracts";
import { AppError } from "../plugins/errorHandler.js";
import { fromScoreResult, scoreProduct } from "../domain/evaluationBuilder.js";
import type { Repositories } from "../repositories/index.js";
import type { AiProvider } from "./ai/index.js";

/** What the service is built on. */
export interface ProductAdminServiceOptions {
  readonly repositories: Repositories;
  /**
   * Asked for the sentence of the recomputed evaluation, and for nothing else.
   * The grade is the engine's, always; the provider says by itself whether what it
   * wrote is `ai`, `human` or `engine`.
   */
  readonly ai: AiProvider;
  /**
   * Told that everything cached about a barcode is out of date.
   *
   * Absent by default: without a cache there is nothing to invalidate, and that is
   * not a reason for an administrator's decision to fail.
   */
  readonly onProductChanged?: (barcode: string) => Promise<void>;
}

/** Everything the product half of the `admin` tag does. */
export interface ProductAdminService {
  retire(
    admin: SessionUser,
    productId: string,
    reason: string,
    now?: Date,
  ): Promise<ProductChange>;
  update(
    admin: SessionUser,
    productId: string,
    body: UpdateProductRequest,
    now?: Date,
  ): Promise<UpdateProductResponse>;
}

/** Builds the service. */
export function createProductAdminService(
  options: ProductAdminServiceOptions,
): ProductAdminService {
  const { repositories, ai } = options;

  /**
   * Writes the trace **and** drops what the cache remembers, as one act.
   *
   * Both operations below have to call it to produce what they answer, so neither
   * can record a change without invalidating, nor invalidate without recording.
   * That is the whole reason it returns the `ProductChange` instead of `void`.
   */
  async function record(input: {
    readonly product: Product;
    readonly action: ProductChangeAction;
    readonly actorId: string;
    readonly reason: string;
    readonly evaluationId?: string;
    readonly now: Date;
  }): Promise<ProductChange> {
    const change = await repositories.productChanges.insert(
      {
        productId: input.product.id,
        action: input.action,
        actorId: input.actorId,
        reason: input.reason,
        ...(input.evaluationId === undefined
          ? {}
          : { evaluationId: input.evaluationId }),
      },
      input.now,
    );

    // A product without a barcode has no entry of its own in the cache: there is
    // nothing to forget, and asking would be asking about a key that cannot exist.
    if (input.product.barcode !== undefined) {
      await options.onProductChanged?.(input.product.barcode);
    }

    return change;
  }

  return {
    async retire(admin, productId, reason, now = new Date()) {
      const retired = await repositories.products.retire(
        productId,
        { actorId: admin.id, reason },
        now,
      );

      // `null` is «there was nothing in force to withdraw»: no such product, or
      // one that was already withdrawn. Both are `product_not_found`, which is
      // what every other read says about a withdrawn product too.
      if (retired === null) {
        throw new AppError("product_not_found");
      }

      return record({
        product: retired,
        action: "retired",
        actorId: admin.id,
        reason,
        now,
      });
    },

    async update(admin, productId, body, now = new Date()) {
      const current = await repositories.products.applyEdit(
        productId,
        body.changes,
        now,
      );
      if (current === null) {
        throw new AppError("product_not_found");
      }

      const scored = scoreProduct(current);
      const rationale = await ai.writeRationale(current, scored);

      // The additives the engine recognised become cards of their own, the same
      // way a first evaluation makes them: an additive is an entity, not a string.
      for (const additive of scored.additives) {
        await repositories.additives.upsert(additive);
      }

      const previous = await repositories.evaluations.currentForProduct(
        current.id,
      );

      const next = await repositories.evaluations.insert(
        fromScoreResult(scored, {
          productId: current.id,
          rationale,
          // Whoever wrote that sentence says so. With no licence it is `engine`,
          // which is the truth: nobody at a keyboard and no model wrote it.
          rationaleSource: ai.rationaleSource,
          version: (previous?.version ?? 0) + 1,
          ...(previous === null ? {} : { supersedes: previous.id }),
        }),
        now,
      );

      // The old version stays and learns what replaced it. Two rows, both
      // readable: that is what «niente cancellazioni» means in a collection.
      if (previous !== null) {
        await repositories.evaluations.markSuperseded(previous.id, next.id);
      }

      const change = await record({
        product: current,
        action: "updated",
        actorId: admin.id,
        reason: body.reason,
        evaluationId: next.id,
        now,
      });

      return { product: current, evaluation: next, change };
    },
  };
}
