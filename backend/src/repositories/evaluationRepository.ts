/**
 * The evaluations, as Mongo keeps them.
 *
 * Evaluations are versioned and never rewritten: the one in force is the highest
 * `version` of a product. An approved review edit will add the next version and leave
 * the old one where it is — that is the next wave, and the shape here already allows
 * it.
 */
import type { Collection, Db, Filter } from "mongodb";
import {
  EvaluationSchema,
  type Evaluation,
  type PaginationMeta,
  type PaginationQuery,
} from "@nutrevo/contracts";
import { AppError } from "../plugins/errorHandler.js";
import { COLLECTIONS } from "./collections.js";
import {
  idOf,
  newObjectId,
  parseStored,
  toIsoDateTime,
  toObjectId,
} from "./documentId.js";

/** An evaluation as the collection stores it. */
type EvaluationDocument = Omit<Evaluation, "id" | "createdAt"> & {
  _id: ReturnType<typeof newObjectId>;
  createdAt: Date;
};

/** What a caller hands over to store a fresh evaluation. */
export type NewEvaluation = Omit<Evaluation, "id" | "createdAt">;

/**
 * The document as the contract wants it. `_id` is stripped by `parseStored`, which
 * keeps only the keys `EvaluationSchema` declares.
 */
function toEvaluation(document: EvaluationDocument): Evaluation {
  return parseStored(EvaluationSchema, {
    ...document,
    id: idOf(document),
    createdAt: toIsoDateTime(document.createdAt),
  });
}

/** A page of evaluations, ordered by the score they already carry. */
export interface EvaluationPage {
  readonly items: Evaluation[];
  readonly meta: PaginationMeta;
}

/** How a ranked read narrows the evaluations in force. */
export interface RankedQuery extends PaginationQuery {
  /** Only the evaluations of these products. */
  readonly productIds: readonly string[];
  /** Only the ones strictly above this score. Used by the alternatives. */
  readonly minScoreExclusive?: number | undefined;
}

/** Everything the service does with the evaluations. */
export interface EvaluationRepository {
  byId(id: string): Promise<Evaluation | null>;
  /** The version in force of a product, or `null` when it has none. */
  currentForProduct(productId: string): Promise<Evaluation | null>;
  /** The versions in force of several products, in no particular order. */
  currentForProducts(
    productIds: readonly string[],
  ): Promise<Map<string, Evaluation>>;
  /** The product identifiers that carry an evaluation in force. */
  currentProductIds(): Promise<string[]>;
  /**
   * A page of the evaluations in force, **ordered by the `overallScore` they already
   * carry**. Nothing is recomputed here: rankings and alternatives sort, they do not
   * judge.
   */
  listRanked(query: RankedQuery): Promise<EvaluationPage>;
  /**
   * Points an old version at the one that replaced it. The old row stays where it
   * is: an approval adds a version, it never removes one.
   */
  markSuperseded(id: string, supersededBy: string): Promise<Evaluation | null>;
  insert(evaluation: NewEvaluation, now?: Date): Promise<Evaluation>;
  /** Writes version 1 of a product, or answers the one that is already there. */
  upsertFirstVersion(
    evaluation: NewEvaluation,
    now?: Date,
  ): Promise<Evaluation>;
  count(): Promise<number>;
}

/** The repository of `nv_evaluations`. */
export function createEvaluationRepository(db: Db): EvaluationRepository {
  const collection: Collection<EvaluationDocument> = db.collection(
    COLLECTIONS.evaluations,
  );

  async function byFilter(
    filter: Filter<EvaluationDocument>,
  ): Promise<Evaluation | null> {
    const document = await collection.findOne(filter);
    return document === null ? null : toEvaluation(document);
  }

  return {
    async byId(id) {
      const objectId = toObjectId(id);
      return objectId === null ? null : byFilter({ _id: objectId });
    },

    async currentForProduct(productId) {
      const document = await collection.findOne(
        { productId, supersededBy: { $exists: false } },
        { sort: { version: -1 } },
      );
      return document === null ? null : toEvaluation(document);
    },

    async currentForProducts(productIds) {
      if (productIds.length === 0) {
        return new Map();
      }

      const documents = await collection
        .find({
          productId: { $in: [...productIds] },
          supersededBy: { $exists: false },
        })
        .toArray();

      const byProduct = new Map<string, Evaluation>();
      for (const document of documents) {
        const evaluation = toEvaluation(document);
        const kept = byProduct.get(evaluation.productId);
        // A product should have one version in force; if two ever existed, the
        // newest wins, exactly as `currentForProduct` decides.
        if (kept === undefined || kept.version < evaluation.version) {
          byProduct.set(evaluation.productId, evaluation);
        }
      }

      return byProduct;
    },

    async currentProductIds() {
      const ids = await collection.distinct("productId", {
        supersededBy: { $exists: false },
      });
      return ids;
    },

    async listRanked(query) {
      if (query.productIds.length === 0) {
        return {
          items: [],
          meta: {
            page: query.page,
            pageSize: query.pageSize,
            total: 0,
            totalPages: 0,
          },
        };
      }

      const filter: Filter<EvaluationDocument> = {
        productId: { $in: [...query.productIds] },
        supersededBy: { $exists: false },
        ...(query.minScoreExclusive === undefined
          ? {}
          : { overallScore: { $gt: query.minScoreExclusive } }),
      };

      const [documents, total] = await Promise.all([
        collection
          .find(filter)
          // `_id` breaks the ties, so page 2 never repeats a line of page 1.
          .sort({ overallScore: -1, _id: 1 })
          .skip((query.page - 1) * query.pageSize)
          .limit(query.pageSize)
          .toArray(),
        collection.countDocuments(filter),
      ]);

      return {
        items: documents.map(toEvaluation),
        meta: {
          page: query.page,
          pageSize: query.pageSize,
          total,
          totalPages: Math.ceil(total / query.pageSize),
        },
      };
    },

    async markSuperseded(id, supersededBy) {
      const objectId = toObjectId(id);
      if (objectId === null) {
        return null;
      }

      const updated = await collection.findOneAndUpdate(
        { _id: objectId },
        { $set: { supersededBy } },
        { returnDocument: "after" },
      );

      return updated === null ? null : toEvaluation(updated);
    },

    async insert(evaluation, now = new Date()) {
      const document: EvaluationDocument = {
        ...evaluation,
        _id: newObjectId(),
        createdAt: now,
      };

      await collection.insertOne(document);
      return toEvaluation(document);
    },

    async upsertFirstVersion(evaluation, now = new Date()) {
      const filter: Filter<EvaluationDocument> = {
        productId: evaluation.productId,
        version: evaluation.version,
      };

      const updated = await collection.findOneAndUpdate(
        filter,
        {
          $set: { ...evaluation },
          $setOnInsert: { _id: newObjectId(), createdAt: now },
        },
        { upsert: true, returnDocument: "after" },
      );

      if (updated === null) {
        const stored = await collection.findOne(filter);
        if (stored === null) {
          throw new AppError("internal_error");
        }
        return toEvaluation(stored);
      }

      return toEvaluation(updated);
    },

    async count() {
      return collection.countDocuments({});
    },
  };
}
