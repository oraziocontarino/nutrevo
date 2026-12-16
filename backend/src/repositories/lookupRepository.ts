/**
 * The lookups, as Mongo keeps them.
 *
 * A lookup is a short lived row: it holds what was asked, where the search went and
 * what it produced, and a TTL index drops it at `expiresAt`. Two things live on the
 * document and **not** on the contract, on purpose:
 *
 *  - `userId`, because a lookup belongs to whoever started it and reading somebody
 *    else's answers `lookup_not_found`, never `403`;
 *  - `discardedAllCandidates`, written when the user answers «it is none of these».
 *    Nobody reads it today; it is the only record of a search the catalogue missed,
 *    and it is what will one day make the search better.
 */
import type { Collection, Db } from "mongodb";
import {
  LookupSchema,
  type CreateLookupRequest,
  type Lookup,
  type LookupFailureReason,
  type LookupNotFoundReason,
  type LookupStatus,
  type ProductCandidate,
} from "@nutrevo/contracts";
import { COLLECTIONS } from "./collections.js";
import {
  idOf,
  newObjectId,
  parseStored,
  toIsoDateTime,
  toObjectId,
} from "./documentId.js";

/** A lookup as the collection stores it: dates as dates, plus the two private fields. */
interface LookupDocument {
  _id: ReturnType<typeof newObjectId>;
  /** Who started it. Never leaves this file. */
  userId: string;
  status: LookupStatus;
  request: CreateLookupRequest;
  candidates?: ProductCandidate[];
  productId?: string;
  evaluationId?: string;
  failureReason?: LookupFailureReason;
  /** Why nothing is shown. Absent on a row written before the field existed. */
  notFoundReason?: LookupNotFoundReason;
  /** Set when the user answered «it is none of these». */
  discardedAllCandidates?: boolean;
  createdAt: Date;
  /** The TTL index reads this one. */
  expiresAt: Date;
}

/** A lookup with the owner the contract does not carry. */
export interface OwnedLookup {
  readonly lookup: Lookup;
  readonly userId: string;
  readonly discardedAllCandidates: boolean;
}

/** What a caller hands over to open a lookup. */
export interface NewLookup {
  readonly userId: string;
  readonly status: LookupStatus;
  readonly request: CreateLookupRequest;
  readonly expiresAt: Date;
}

/** What the outcome of a search writes back onto the row. */
export interface LookupOutcome {
  readonly status: LookupStatus;
  readonly candidates?: ProductCandidate[];
  readonly productId?: string;
  readonly evaluationId?: string;
  readonly failureReason?: LookupFailureReason;
  readonly notFoundReason?: LookupNotFoundReason;
  readonly discardedAllCandidates?: boolean;
}

/** The document as the contract wants it. `_id` and `userId` stay behind. */
function toLookup(document: LookupDocument): Lookup {
  return parseStored(LookupSchema, {
    id: idOf(document),
    status: document.status,
    request: document.request,
    ...(document.candidates === undefined
      ? {}
      : { candidates: document.candidates }),
    ...(document.productId === undefined
      ? {}
      : { productId: document.productId }),
    ...(document.evaluationId === undefined
      ? {}
      : { evaluationId: document.evaluationId }),
    ...(document.failureReason === undefined
      ? {}
      : { failureReason: document.failureReason }),
    ...(document.notFoundReason === undefined
      ? {}
      : { notFoundReason: document.notFoundReason }),
    createdAt: toIsoDateTime(document.createdAt),
    expiresAt: toIsoDateTime(document.expiresAt),
  });
}

/** The document as the service reads it, owner included. */
function toOwned(document: LookupDocument): OwnedLookup {
  return {
    lookup: toLookup(document),
    userId: document.userId,
    discardedAllCandidates: document.discardedAllCandidates ?? false,
  };
}

/** Everything the service does with the lookups. */
export interface LookupRepository {
  insert(lookup: NewLookup, now?: Date): Promise<OwnedLookup>;
  /** The lookup with this identifier, owner included, or `null`. */
  byId(id: string): Promise<OwnedLookup | null>;
  /** Writes the outcome of a search onto the row. */
  settle(id: string, outcome: LookupOutcome): Promise<OwnedLookup | null>;
  /** How many lookups this user started since an instant. The cost guard counts here. */
  countForUserSince(userId: string, since: Date): Promise<number>;
  count(): Promise<number>;
}

/** The repository of `nv_lookups`. */
export function createLookupRepository(db: Db): LookupRepository {
  const collection: Collection<LookupDocument> = db.collection(
    COLLECTIONS.lookups,
  );

  return {
    async insert(lookup, now = new Date()) {
      const document: LookupDocument = {
        _id: newObjectId(),
        userId: lookup.userId,
        status: lookup.status,
        request: lookup.request,
        createdAt: now,
        expiresAt: lookup.expiresAt,
      };

      await collection.insertOne(document);
      return toOwned(document);
    },

    async byId(id) {
      const objectId = toObjectId(id);
      if (objectId === null) {
        return null;
      }

      const document = await collection.findOne({ _id: objectId });
      return document === null ? null : toOwned(document);
    },

    async settle(id, outcome) {
      const objectId = toObjectId(id);
      if (objectId === null) {
        return null;
      }

      const updated = await collection.findOneAndUpdate(
        { _id: objectId },
        {
          $set: {
            status: outcome.status,
            ...(outcome.candidates === undefined
              ? {}
              : { candidates: outcome.candidates }),
            ...(outcome.productId === undefined
              ? {}
              : { productId: outcome.productId }),
            ...(outcome.evaluationId === undefined
              ? {}
              : { evaluationId: outcome.evaluationId }),
            ...(outcome.failureReason === undefined
              ? {}
              : { failureReason: outcome.failureReason }),
            ...(outcome.notFoundReason === undefined
              ? {}
              : { notFoundReason: outcome.notFoundReason }),
            ...(outcome.discardedAllCandidates === undefined
              ? {}
              : { discardedAllCandidates: outcome.discardedAllCandidates }),
          },
        },
        { returnDocument: "after" },
      );

      return updated === null ? null : toOwned(updated);
    },

    async countForUserSince(userId, since) {
      return collection.countDocuments({ userId, createdAt: { $gte: since } });
    },

    async count() {
      return collection.countDocuments({});
    },
  };
}
