/**
 * The trace of what an administrator did to a product.
 *
 * Append only: nothing in here is ever updated or deleted. Today the administrator
 * is one person, and a panel that withdraws or rewrites data without recording who
 * did it is a panel nobody can audit the day there are three of them.
 */
import type { Collection, Db } from "mongodb";
import {
  ProductChangeSchema,
  type ProductChange,
  type ProductChangeAction,
} from "@nutrevo/contracts";
import { COLLECTIONS } from "./collections.js";
import { idOf, newObjectId, parseStored, toIsoDateTime } from "./documentId.js";

/** A change as the collection stores it. */
interface ProductChangeDocument {
  _id: ReturnType<typeof newObjectId>;
  productId: string;
  action: ProductChangeAction;
  actorId: string;
  reason: string;
  createdAt: Date;
  evaluationId?: string;
}

/** What a caller hands over to record a change. */
export interface NewProductChange {
  readonly productId: string;
  readonly action: ProductChangeAction;
  readonly actorId: string;
  readonly reason: string;
  readonly evaluationId?: string;
}

/** The document as the contract wants it. */
function toProductChange(document: ProductChangeDocument): ProductChange {
  return parseStored(ProductChangeSchema, {
    id: idOf(document),
    productId: document.productId,
    action: document.action,
    actorId: document.actorId,
    reason: document.reason,
    createdAt: toIsoDateTime(document.createdAt),
    ...(document.evaluationId === undefined
      ? {}
      : { evaluationId: document.evaluationId }),
  });
}

/** Everything the services do with the trace. */
export interface ProductChangeRepository {
  insert(change: NewProductChange, now?: Date): Promise<ProductChange>;
  /** Everything that was ever done to one product, newest first. */
  listForProduct(productId: string): Promise<ProductChange[]>;
  count(): Promise<number>;
}

/** The repository of `nv_product_changes`. */
export function createProductChangeRepository(db: Db): ProductChangeRepository {
  const collection: Collection<ProductChangeDocument> = db.collection(
    COLLECTIONS.productChanges,
  );

  return {
    async insert(change, now = new Date()) {
      const document: ProductChangeDocument = {
        _id: newObjectId(),
        productId: change.productId,
        action: change.action,
        actorId: change.actorId,
        reason: change.reason,
        createdAt: now,
        ...(change.evaluationId === undefined
          ? {}
          : { evaluationId: change.evaluationId }),
      };

      await collection.insertOne(document);
      return toProductChange(document);
    },

    async listForProduct(productId) {
      const documents = await collection
        .find({ productId })
        .sort({ createdAt: -1, _id: 1 })
        .toArray();

      return documents.map(toProductChange);
    },

    async count() {
      return collection.countDocuments({});
    },
  };
}
