/**
 * The proposals to change an evaluation, as Mongo keeps them.
 *
 * Nothing here deletes: a proposal is born `pending`, and a decision writes `approved`
 * or `rejected` onto the same row, with who decided it and when. A rejection is a
 * status, not a disappearance.
 */
import type { Collection, Db, Filter } from "mongodb";
import {
  DecidedReviewEditSchema,
  ReviewEditSchema,
  type DecidedReviewEdit,
  type PaginationMeta,
  type PaginationQuery,
  type ReviewEdit,
  type ReviewEditChange,
  type ReviewEditStatus,
} from "@nutrevo/contracts";
import { COLLECTIONS } from "./collections.js";
import {
  idOf,
  newObjectId,
  parseStored,
  toIsoDateTime,
  toObjectId,
} from "./documentId.js";

/** A proposal as the collection stores it. */
interface ReviewEditDocument {
  _id: ReturnType<typeof newObjectId>;
  evaluationId: string;
  productId: string;
  status: ReviewEditStatus;
  proposedBy: string;
  rationale: string;
  changes: ReviewEditChange[];
  createdAt: Date;
  decidedAt?: Date;
  decidedBy?: string;
  rejectionReason?: string;
  resultingEvaluationId?: string;
}

/** What a caller hands over to open a proposal. */
export interface NewReviewEdit {
  readonly evaluationId: string;
  readonly productId: string;
  readonly proposedBy: string;
  readonly rationale: string;
  readonly changes: ReviewEditChange[];
}

/** What a decision writes onto a proposal. */
export interface ReviewEditDecision {
  readonly status: Exclude<ReviewEditStatus, "pending">;
  readonly decidedBy: string;
  readonly decidedAt: Date;
  readonly rejectionReason?: string;
  readonly resultingEvaluationId?: string;
}

/** A page of proposals. */
export interface ReviewEditPage {
  readonly items: ReviewEdit[];
  readonly meta: PaginationMeta;
}

/** A page of proposals that have already been decided. */
export interface DecidedReviewEditPage {
  readonly items: DecidedReviewEdit[];
  readonly meta: PaginationMeta;
}

/** The document, shaped for whichever schema is about to check it. */
function toPlain(document: ReviewEditDocument): Record<string, unknown> {
  return {
    id: idOf(document),
    evaluationId: document.evaluationId,
    productId: document.productId,
    status: document.status,
    proposedBy: document.proposedBy,
    rationale: document.rationale,
    changes: document.changes,
    createdAt: toIsoDateTime(document.createdAt),
    ...(document.decidedAt === undefined
      ? {}
      : { decidedAt: toIsoDateTime(document.decidedAt) }),
    ...(document.decidedBy === undefined
      ? {}
      : { decidedBy: document.decidedBy }),
    ...(document.rejectionReason === undefined
      ? {}
      : { rejectionReason: document.rejectionReason }),
    ...(document.resultingEvaluationId === undefined
      ? {}
      : { resultingEvaluationId: document.resultingEvaluationId }),
  };
}

/** The document as the contract wants it. */
function toReviewEdit(document: ReviewEditDocument): ReviewEdit {
  return parseStored(ReviewEditSchema, toPlain(document));
}

/**
 * The document as the **public** contract wants it. The schema refuses a `pending`
 * one, which is the point: the filter and the schema say the same thing twice.
 */
function toDecided(document: ReviewEditDocument): DecidedReviewEdit {
  return parseStored(DecidedReviewEditSchema, toPlain(document));
}

/** Everything the service does with the proposals. */
export interface ReviewEditRepository {
  insert(edit: NewReviewEdit, now?: Date): Promise<ReviewEdit>;
  byId(id: string): Promise<ReviewEdit | null>;
  /** The administrator's queue: every proposal, the pending ones included. */
  list(
    query: PaginationQuery & { status?: ReviewEditStatus | undefined },
  ): Promise<ReviewEditPage>;
  /**
   * What anybody may read on an evaluation: the decided ones only. The `status`
   * filter is in the **query**, not in a `filter()` afterwards.
   */
  listDecidedForEvaluation(
    evaluationId: string,
    query: PaginationQuery,
  ): Promise<DecidedReviewEditPage>;
  /** Writes a decision. Answers `null` when the proposal is no longer pending. */
  decide(id: string, decision: ReviewEditDecision): Promise<ReviewEdit | null>;
  count(): Promise<number>;
}

/** The repository of `nv_review_edits`. */
export function createReviewEditRepository(db: Db): ReviewEditRepository {
  const collection: Collection<ReviewEditDocument> = db.collection(
    COLLECTIONS.reviewEdits,
  );

  async function page(
    filter: Filter<ReviewEditDocument>,
    query: PaginationQuery,
  ): Promise<{ documents: ReviewEditDocument[]; meta: PaginationMeta }> {
    const [documents, total] = await Promise.all([
      collection
        .find(filter)
        .sort({ createdAt: -1, _id: 1 })
        .skip((query.page - 1) * query.pageSize)
        .limit(query.pageSize)
        .toArray(),
      collection.countDocuments(filter),
    ]);

    return {
      documents,
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize),
      },
    };
  }

  return {
    async insert(edit, now = new Date()) {
      const document: ReviewEditDocument = {
        _id: newObjectId(),
        evaluationId: edit.evaluationId,
        productId: edit.productId,
        // Born pending, always: this repository has no way to write anything else
        // on the way in, so «submit does not touch the evaluation» holds by shape.
        status: "pending",
        proposedBy: edit.proposedBy,
        rationale: edit.rationale,
        changes: edit.changes,
        createdAt: now,
      };

      await collection.insertOne(document);
      return toReviewEdit(document);
    },

    async byId(id) {
      const objectId = toObjectId(id);
      if (objectId === null) {
        return null;
      }

      const document = await collection.findOne({ _id: objectId });
      return document === null ? null : toReviewEdit(document);
    },

    async list(query) {
      const filter: Filter<ReviewEditDocument> =
        query.status === undefined ? {} : { status: query.status };

      const { documents, meta } = await page(filter, query);
      return { items: documents.map(toReviewEdit), meta };
    },

    async listDecidedForEvaluation(evaluationId, query) {
      const { documents, meta } = await page(
        { evaluationId, status: { $ne: "pending" } },
        query,
      );

      return { items: documents.map(toDecided), meta };
    },

    async decide(id, decision) {
      const objectId = toObjectId(id);
      if (objectId === null) {
        return null;
      }

      // The `status: "pending"` in the filter is what makes two administrators
      // deciding at the same time safe: the second one matches nothing.
      const updated = await collection.findOneAndUpdate(
        { _id: objectId, status: "pending" },
        {
          $set: {
            status: decision.status,
            decidedBy: decision.decidedBy,
            decidedAt: decision.decidedAt,
            ...(decision.rejectionReason === undefined
              ? {}
              : { rejectionReason: decision.rejectionReason }),
            ...(decision.resultingEvaluationId === undefined
              ? {}
              : { resultingEvaluationId: decision.resultingEvaluationId }),
          },
        },
        { returnDocument: "after" },
      );

      return updated === null ? null : toReviewEdit(updated);
    },

    async count() {
      return collection.countDocuments({});
    },
  };
}
