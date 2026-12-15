/**
 * The password reset tokens, as Mongo keeps them.
 *
 * **The token never enters this file in the clear.** What is stored is a `selector`,
 * which is the half of the token that finds the row, and a `tokenHash`, which is the
 * `scrypt` of the other half. Whoever reads a backup of `nv_password_resets` holds
 * the selectors and no secret: they cannot reset anybody's password.
 *
 * Why two halves rather than one hash. `scrypt` salts every hash, so the same secret
 * hashes to a different string every time and a query on the hash finds nothing —
 * unlike the session tokens, whose `sha256` fingerprint is directly queryable. The
 * selector is what the query matches on; the comparison that decides is the constant
 * time one on the hash, done by the service.
 */
import type { Collection, Db } from "mongodb";
import { COLLECTIONS } from "./collections.js";
import { idOf, newObjectId, toObjectId } from "./documentId.js";

/** A reset as the collection stores it. */
interface PasswordResetDocument {
  _id: ReturnType<typeof newObjectId>;
  /** The half of the token that finds the row. Public by design. */
  selector: string;
  /** `scrypt$…` of the other half, never the half itself. */
  tokenHash: string;
  userId: string;
  /** When it stops being usable. The TTL index reads this one. */
  expiresAt: Date;
  /** Set the moment it is spent. A reset is good once. */
  usedAt?: Date;
  createdAt: Date;
}

/** A reset, as the service reads it back. */
export interface PasswordReset {
  readonly id: string;
  readonly selector: string;
  readonly tokenHash: string;
  readonly userId: string;
  readonly expiresAt: Date;
}

/** What a caller hands over to open one. */
export interface NewPasswordReset {
  readonly selector: string;
  /** Already hashed by the service. This repository hashes nothing. */
  readonly tokenHash: string;
  readonly userId: string;
  readonly expiresAt: Date;
}

/** The document as the service wants it. */
function toPasswordReset(document: PasswordResetDocument): PasswordReset {
  return {
    id: idOf(document),
    selector: document.selector,
    tokenHash: document.tokenHash,
    userId: document.userId,
    expiresAt: document.expiresAt,
  };
}

/** How a lookup by selector can fail, told apart because the answers differ. */
export type PasswordResetLookup =
  | { readonly outcome: "found"; readonly reset: PasswordReset }
  /** No such selector, or it has already been spent. */
  | { readonly outcome: "unknown" }
  /** The selector is real and the deadline is past: `reset_token_expired`. */
  | { readonly outcome: "expired" };

/** Everything the service does with the resets. */
export interface PasswordResetRepository {
  insert(reset: NewPasswordReset, now?: Date): Promise<PasswordReset>;
  /**
   * The unspent reset behind a selector, or why there is none. An expired one is
   * told apart from an unknown one because the contract answers `410` for the first
   * and `400` for the second, and the user is told two different things.
   */
  bySelector(selector: string, now?: Date): Promise<PasswordResetLookup>;
  /**
   * Spends one. The write matches on «not spent yet», so two requests racing with
   * the same token cannot both win: the loser gets `false`.
   */
  markUsed(id: string, now?: Date): Promise<boolean>;
  /**
   * Spends every outstanding reset of a user, which is what a successful reset does
   * to the links that were asked for earlier: one email answered, the rest are dead.
   */
  markAllUsedForUser(userId: string, now?: Date): Promise<number>;
  count(): Promise<number>;
}

/** The repository of `nv_password_resets`. */
export function createPasswordResetRepository(db: Db): PasswordResetRepository {
  const collection: Collection<PasswordResetDocument> = db.collection(
    COLLECTIONS.passwordResets,
  );

  return {
    async insert(reset, now = new Date()) {
      const document: PasswordResetDocument = {
        ...reset,
        _id: newObjectId(),
        createdAt: now,
      };

      await collection.insertOne(document);
      return toPasswordReset(document);
    },

    async bySelector(selector, now = new Date()) {
      // The TTL index sweeps at its own pace, so the deadline is checked here too.
      const document = await collection.findOne({
        selector,
        usedAt: { $exists: false },
      });

      if (document === null) {
        return { outcome: "unknown" };
      }

      if (document.expiresAt.getTime() <= now.getTime()) {
        return { outcome: "expired" };
      }

      return { outcome: "found", reset: toPasswordReset(document) };
    },

    async markUsed(id, now = new Date()) {
      const objectId = toObjectId(id);
      if (objectId === null) {
        return false;
      }

      const result = await collection.updateOne(
        { _id: objectId, usedAt: { $exists: false } },
        { $set: { usedAt: now } },
      );

      return result.modifiedCount === 1;
    },

    async markAllUsedForUser(userId, now = new Date()) {
      const result = await collection.updateMany(
        { userId, usedAt: { $exists: false } },
        { $set: { usedAt: now } },
      );

      return result.modifiedCount;
    },

    async count() {
      return collection.countDocuments({});
    },
  };
}
