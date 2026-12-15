/**
 * The history, as Mongo keeps it.
 *
 * Like the favourites, the row is the bare link: who looked at which product, when and
 * how they got there. The product and the evaluation are read where they live.
 */
import type { Collection, Db } from "mongodb";
import type {
  HistorySource,
  PaginationMeta,
  PaginationQuery,
} from "@nutrevo/contracts";
import { COLLECTIONS } from "./collections.js";
import { idOf, newObjectId, toObjectId } from "./documentId.js";

/** A line of history as the collection stores it. */
interface HistoryDocument {
  _id: ReturnType<typeof newObjectId>;
  userId: string;
  productId: string;
  source: HistorySource;
  viewedAt: Date;
}

/** The link itself, before the product and the evaluation are hung on it. */
export interface HistoryLink {
  readonly id: string;
  readonly productId: string;
  readonly source: HistorySource;
  readonly viewedAt: Date;
}

/** A page of links. */
export interface HistoryLinkPage {
  readonly items: HistoryLink[];
  readonly meta: PaginationMeta;
}

/** The document as the service reads it. */
function toLink(document: HistoryDocument): HistoryLink {
  return {
    id: idOf(document),
    productId: document.productId,
    source: document.source,
    viewedAt: document.viewedAt,
  };
}

/** Everything the service does with the history. */
export interface HistoryRepository {
  insert(
    userId: string,
    productId: string,
    source: HistorySource,
    now?: Date,
  ): Promise<HistoryLink>;
  /** Newest first, which is the only order this list is ever read in. */
  listForUser(userId: string, query: PaginationQuery): Promise<HistoryLinkPage>;
  /** Whether a row of **this** user was removed. */
  remove(userId: string, entryId: string): Promise<boolean>;
  count(): Promise<number>;
}

/** The repository of `nv_history`. */
export function createHistoryRepository(db: Db): HistoryRepository {
  const collection: Collection<HistoryDocument> = db.collection(
    COLLECTIONS.history,
  );

  return {
    async insert(userId, productId, source, now = new Date()) {
      const document: HistoryDocument = {
        _id: newObjectId(),
        userId,
        productId,
        source,
        viewedAt: now,
      };

      await collection.insertOne(document);
      return toLink(document);
    },

    async listForUser(userId, query) {
      const filter = { userId };
      const [documents, total] = await Promise.all([
        collection
          .find(filter)
          .sort({ viewedAt: -1, _id: 1 })
          .skip((query.page - 1) * query.pageSize)
          .limit(query.pageSize)
          .toArray(),
        collection.countDocuments(filter),
      ]);

      return {
        items: documents.map(toLink),
        meta: {
          page: query.page,
          pageSize: query.pageSize,
          total,
          totalPages: Math.ceil(total / query.pageSize),
        },
      };
    },

    async remove(userId, entryId) {
      const objectId = toObjectId(entryId);
      if (objectId === null) {
        return false;
      }

      // `userId` is in the filter, not checked afterwards: forgetting somebody
      // else's line must not even be attempted.
      const result = await collection.deleteOne({ _id: objectId, userId });
      return result.deletedCount === 1;
    },

    async count() {
      return collection.countDocuments({});
    },
  };
}
