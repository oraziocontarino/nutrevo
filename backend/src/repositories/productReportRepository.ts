/**
 * The reports on a product, as Mongo keeps them.
 *
 * Nothing here deletes and nothing here touches `nv_products`: a report is a row of
 * its own, born `open`, and a decision writes `resolved` or `dismissed` onto the same
 * row with who decided it, when, and the note they wrote. The product it is about
 * does not learn that it exists.
 */
import type { Collection, Db, Filter } from "mongodb";
import {
  OPEN_PRODUCT_REPORT_STATUSES,
  ProductReportSchema,
  type PaginationMeta,
  type PaginationQuery,
  type ProductReport,
  type ProductReportStatus,
  type ProductReportTransition,
} from "@nutrevo/contracts";
import { COLLECTIONS } from "./collections.js";
import {
  idOf,
  newObjectId,
  parseStored,
  toIsoDateTime,
  toObjectId,
} from "./documentId.js";

/** A report as the collection stores it. */
interface ProductReportDocument {
  _id: ReturnType<typeof newObjectId>;
  productId: string;
  reportedBy: string;
  comment: string;
  status: ProductReportStatus;
  createdAt: Date;
  decidedAt?: Date;
  decidedBy?: string;
  adminNote?: string;
}

/** What a caller hands over to open a report. */
export interface NewProductReport {
  readonly productId: string;
  readonly reportedBy: string;
  readonly comment: string;
}

/** What a move writes onto a report. */
export interface ProductReportDecision {
  readonly status: ProductReportTransition;
  readonly decidedBy: string;
  readonly decidedAt: Date;
  readonly adminNote?: string;
}

/** A page of reports. */
export interface ProductReportPage {
  readonly items: ProductReport[];
  readonly meta: PaginationMeta;
}

/** The document as the contract wants it. */
function toProductReport(document: ProductReportDocument): ProductReport {
  return parseStored(ProductReportSchema, {
    id: idOf(document),
    productId: document.productId,
    reportedBy: document.reportedBy,
    comment: document.comment,
    status: document.status,
    createdAt: toIsoDateTime(document.createdAt),
    ...(document.decidedAt === undefined
      ? {}
      : { decidedAt: toIsoDateTime(document.decidedAt) }),
    ...(document.decidedBy === undefined
      ? {}
      : { decidedBy: document.decidedBy }),
    ...(document.adminNote === undefined
      ? {}
      : { adminNote: document.adminNote }),
  });
}

/** The two states that still wait for somebody, as a Mongo condition. */
const STILL_OPEN: Filter<ProductReportDocument> = {
  status: { $in: [...OPEN_PRODUCT_REPORT_STATUSES] },
};

/** Everything the services do with the reports. */
export interface ProductReportRepository {
  insert(report: NewProductReport, now?: Date): Promise<ProductReport>;
  byId(id: string): Promise<ProductReport | null>;
  /** How many open reports this person already holds on this product. */
  countOpenByReporter(productId: string, reportedBy: string): Promise<number>;
  /** How many open reports each of these products carries. Only the non zero ones. */
  countOpenByProduct(
    productIds: readonly string[],
  ): Promise<Map<string, number>>;
  /** The administrator's queue, newest first. */
  list(
    query: PaginationQuery & { status?: ProductReportStatus | undefined },
  ): Promise<ProductReportPage>;
  /** Writes a decision. Answers `null` when the report is no longer open. */
  decide(
    id: string,
    decision: ProductReportDecision,
  ): Promise<ProductReport | null>;
  count(): Promise<number>;
}

/** The repository of `nv_product_reports`. */
export function createProductReportRepository(db: Db): ProductReportRepository {
  const collection: Collection<ProductReportDocument> = db.collection(
    COLLECTIONS.productReports,
  );

  return {
    async insert(report, now = new Date()) {
      const document: ProductReportDocument = {
        _id: newObjectId(),
        productId: report.productId,
        reportedBy: report.reportedBy,
        comment: report.comment,
        // Born open, always: there is no way in to write anything else, so «a
        // report arrives undecided» holds by shape and not by discipline.
        status: "open",
        createdAt: now,
      };

      await collection.insertOne(document);
      return toProductReport(document);
    },

    async byId(id) {
      const objectId = toObjectId(id);
      if (objectId === null) {
        return null;
      }

      const document = await collection.findOne({ _id: objectId });
      return document === null ? null : toProductReport(document);
    },

    async countOpenByReporter(productId, reportedBy) {
      return collection.countDocuments({
        productId,
        reportedBy,
        ...STILL_OPEN,
      });
    },

    async countOpenByProduct(productIds) {
      if (productIds.length === 0) {
        return new Map();
      }

      const rows = await collection
        .aggregate([
          {
            $match: { productId: { $in: [...productIds] }, ...STILL_OPEN },
          },
          { $group: { _id: "$productId", count: { $sum: 1 } } },
        ])
        .toArray();

      const counts = new Map<string, number>();
      for (const row of rows) {
        const productId: unknown = row["_id"];
        const count: unknown = row["count"];
        if (typeof productId === "string" && typeof count === "number") {
          counts.set(productId, count);
        }
      }

      return counts;
    },

    async list(query) {
      const filter: Filter<ProductReportDocument> =
        query.status === undefined ? {} : { status: query.status };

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
        items: documents.map(toProductReport),
        meta: {
          page: query.page,
          pageSize: query.pageSize,
          total,
          totalPages: Math.ceil(total / query.pageSize),
        },
      };
    },

    async decide(id, decision) {
      const objectId = toObjectId(id);
      if (objectId === null) {
        return null;
      }

      // The open condition is in the filter, which is what makes two
      // administrators deciding at once safe: the second one matches nothing. It
      // is also what refuses to reopen a closed report.
      const updated = await collection.findOneAndUpdate(
        { _id: objectId, ...STILL_OPEN },
        {
          $set: {
            status: decision.status,
            decidedBy: decision.decidedBy,
            decidedAt: decision.decidedAt,
            ...(decision.adminNote === undefined
              ? {}
              : { adminNote: decision.adminNote }),
          },
        },
        { returnDocument: "after" },
      );

      return updated === null ? null : toProductReport(updated);
    },

    async count() {
      return collection.countDocuments({});
    },
  };
}
