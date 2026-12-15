/**
 * The favourites, as Mongo keeps them.
 *
 * The row holds the bare link — who, which product, when — and nothing else: the
 * product and its evaluation are read where they live, so a favourite can never show a
 * stale copy of either.
 *
 * `insert` answers `null` instead of throwing when the pair is already there: it is the
 * unique index `nv_favorites_user_product_unique` that decides, and the service turns
 * that `null` into `favorite_already_exists`.
 */
import type { Collection, Db } from "mongodb";
import type { PaginationMeta, PaginationQuery } from "@nutrevo/contracts";
import { COLLECTIONS } from "./collections.js";
import { idOf, newObjectId } from "./documentId.js";

/** A favourite as the collection stores it. */
interface FavoriteDocument {
  _id: ReturnType<typeof newObjectId>;
  userId: string;
  productId: string;
  addedAt: Date;
}

/** The link itself, before the product and the evaluation are hung on it. */
export interface FavoriteLink {
  readonly id: string;
  readonly productId: string;
  readonly addedAt: Date;
}

/** A page of links. */
export interface FavoriteLinkPage {
  readonly items: FavoriteLink[];
  readonly meta: PaginationMeta;
}

/** Whether a write failed because Mongo already holds that pair. */
export function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

/** The document as the service reads it. */
function toLink(document: FavoriteDocument): FavoriteLink {
  return {
    id: idOf(document),
    productId: document.productId,
    addedAt: document.addedAt,
  };
}

/** Everything the service does with the favourites. */
export interface FavoriteRepository {
  /** The link that was created, or `null` when the user already had it. */
  insert(
    userId: string,
    productId: string,
    now?: Date,
  ): Promise<FavoriteLink | null>;
  listForUser(
    userId: string,
    query: PaginationQuery,
  ): Promise<FavoriteLinkPage>;
  /** Whether a row was removed. */
  remove(userId: string, productId: string): Promise<boolean>;
  count(): Promise<number>;
}

/** The repository of `nv_favorites`. */
export function createFavoriteRepository(db: Db): FavoriteRepository {
  const collection: Collection<FavoriteDocument> = db.collection(
    COLLECTIONS.favorites,
  );

  return {
    async insert(userId, productId, now = new Date()) {
      const document: FavoriteDocument = {
        _id: newObjectId(),
        userId,
        productId,
        addedAt: now,
      };

      try {
        await collection.insertOne(document);
      } catch (error) {
        if (isDuplicateKeyError(error)) {
          return null;
        }
        throw error;
      }

      return toLink(document);
    },

    async listForUser(userId, query) {
      const filter = { userId };
      const [documents, total] = await Promise.all([
        collection
          .find(filter)
          .sort({ addedAt: -1, _id: 1 })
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

    async remove(userId, productId) {
      const result = await collection.deleteOne({ userId, productId });
      return result.deletedCount === 1;
    },

    async count() {
      return collection.countDocuments({});
    },
  };
}
