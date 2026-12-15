/**
 * The sessions, as Mongo keeps them.
 *
 * Only the **fingerprints** of the two tokens are stored, never the tokens: a dump of
 * `nv_sessions` grants nobody a session. Deleting a row revokes both tokens at once,
 * which is the whole reason the tokens are opaque instead of signed.
 */
import type { Collection, Db } from "mongodb";
import type { Role } from "@nutrevo/contracts";
import { COLLECTIONS } from "./collections.js";
import { idOf, newObjectId, toObjectId } from "./documentId.js";

/** A session as the collection stores it. */
interface SessionDocument {
  _id: ReturnType<typeof newObjectId>;
  userId: string;
  /** `sha256` of the access token. */
  accessTokenHash: string;
  /** `sha256` of the refresh token. */
  refreshTokenHash: string;
  accessTokenExpiresAt: Date;
  /** When the session itself is over. The TTL index reads this one. */
  expiresAt: Date;
  createdAt: Date;
}

/** A session, as the service reads it back. */
export interface Session {
  readonly id: string;
  readonly userId: string;
  readonly accessTokenExpiresAt: Date;
  readonly expiresAt: Date;
}

/** What a caller hands over to open a session. */
export interface NewSession {
  readonly userId: string;
  readonly accessTokenHash: string;
  readonly refreshTokenHash: string;
  readonly accessTokenExpiresAt: Date;
  readonly expiresAt: Date;
}

/** The role is read off the user, never off the session: a role can be taken away. */
export type SessionRole = Role;

/** The document as the service wants it. */
function toSession(document: SessionDocument): Session {
  return {
    id: idOf(document),
    userId: document.userId,
    accessTokenExpiresAt: document.accessTokenExpiresAt,
    expiresAt: document.expiresAt,
  };
}

/** Everything the service does with the sessions. */
export interface SessionRepository {
  insert(session: NewSession, now?: Date): Promise<Session>;
  /** The session an access token belongs to, if it is still alive. */
  byAccessTokenHash(hash: string, now?: Date): Promise<Session | null>;
  /** The session a refresh token belongs to, if it is still alive. */
  byRefreshTokenHash(hash: string, now?: Date): Promise<Session | null>;
  /** Swaps both fingerprints of a session, which is what a refresh is. */
  rotate(id: string, next: Omit<NewSession, "userId">): Promise<Session | null>;
  /** Revokes one session. */
  deleteById(id: string): Promise<boolean>;
  /** Revokes every session of a user. */
  deleteForUser(userId: string): Promise<number>;
  /**
   * Revokes every session of a user but one, and says how many it ended.
   *
   * It is what changing a password does. Whoever changes one is often doing it
   * because they think somebody else is inside: leaving the other sessions alive
   * would make the change pointless, and the one they are typing in has to survive
   * or they are thrown out of the screen they are standing on.
   */
  deleteForUserExcept(userId: string, keepSessionId: string): Promise<number>;
  count(): Promise<number>;
}

/** The repository of `nv_sessions`. */
export function createSessionRepository(db: Db): SessionRepository {
  const collection: Collection<SessionDocument> = db.collection(
    COLLECTIONS.sessions,
  );

  return {
    async insert(session, now = new Date()) {
      const document: SessionDocument = {
        ...session,
        _id: newObjectId(),
        createdAt: now,
      };

      await collection.insertOne(document);
      return toSession(document);
    },

    async byAccessTokenHash(hash, now = new Date()) {
      // The TTL index sweeps at its own pace, so the deadline is also checked here:
      // a token past its time is never accepted, swept or not.
      const document = await collection.findOne({
        accessTokenHash: hash,
        accessTokenExpiresAt: { $gt: now },
        expiresAt: { $gt: now },
      });
      return document === null ? null : toSession(document);
    },

    async byRefreshTokenHash(hash, now = new Date()) {
      const document = await collection.findOne({
        refreshTokenHash: hash,
        expiresAt: { $gt: now },
      });
      return document === null ? null : toSession(document);
    },

    async rotate(id, next) {
      const objectId = toObjectId(id);
      if (objectId === null) {
        return null;
      }

      const updated = await collection.findOneAndUpdate(
        { _id: objectId },
        {
          $set: {
            accessTokenHash: next.accessTokenHash,
            refreshTokenHash: next.refreshTokenHash,
            accessTokenExpiresAt: next.accessTokenExpiresAt,
            expiresAt: next.expiresAt,
          },
        },
        { returnDocument: "after" },
      );

      return updated === null ? null : toSession(updated);
    },

    async deleteById(id) {
      const objectId = toObjectId(id);
      if (objectId === null) {
        return false;
      }
      const result = await collection.deleteOne({ _id: objectId });
      return result.deletedCount === 1;
    },

    async deleteForUser(userId) {
      const result = await collection.deleteMany({ userId });
      return result.deletedCount;
    },

    async deleteForUserExcept(userId, keepSessionId) {
      const kept = toObjectId(keepSessionId);
      const result = await collection.deleteMany(
        kept === null ? { userId } : { userId, _id: { $ne: kept } },
      );
      return result.deletedCount;
    },

    async count() {
      return collection.countDocuments({});
    },
  };
}
