/**
 * The users, as Mongo keeps them.
 *
 * The password never enters this file in the clear: the caller hands over the stored
 * form built by `services/passwords.ts`, and `passwordHash` is the one field that
 * never crosses the border — a `SessionUser` has no room for it, which is the point.
 */
import type { Collection, Db, Filter } from "mongodb";
import {
  SessionUserSchema,
  type Role,
  type SessionUser,
} from "@nutrevo/contracts";
import { COLLECTIONS } from "./collections.js";
import { idOf, newObjectId, parseStored, toObjectId } from "./documentId.js";

/** A user as the collection stores it. */
interface UserDocument {
  _id: ReturnType<typeof newObjectId>;
  email: string;
  displayName: string;
  role: Role;
  /** `scrypt$N$r$p$salt$key`, never the password. */
  passwordHash: string;
  createdAt: Date;
}

/** What a caller hands over to create a user. */
export interface NewUser {
  readonly email: string;
  readonly displayName: string;
  readonly role: Role;
  /** Already hashed by `hashPassword`. This repository never hashes anything. */
  readonly passwordHash: string;
}

/** A user with the one field the contracts do not carry. */
export interface StoredUser {
  readonly user: SessionUser;
  readonly passwordHash: string;
}

/**
 * The outcome of a write that may have gone either way.
 *
 * `created` is not a bare boolean in a tuple on purpose: the caller prints two
 * different sentences from it, and «account creato» and «account aggiornato» must not
 * depend on remembering which position meant what.
 */
export interface SavedUser {
  readonly user: SessionUser;
  /** `true` when the address was not in `nv_users` yet. */
  readonly created: boolean;
}

/** The address, as it is stored and matched: trimmed and lower case. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** The document as the contract wants it. */
function toSessionUser(document: UserDocument): SessionUser {
  return parseStored(SessionUserSchema, {
    id: idOf(document),
    email: document.email,
    displayName: document.displayName,
    role: document.role,
  });
}

/** Everything the service does with the users. */
export interface UserRepository {
  byId(id: string): Promise<SessionUser | null>;
  /** The user and the hash to check a password against. */
  byEmailWithHash(email: string): Promise<StoredUser | null>;
  insert(user: NewUser, now?: Date): Promise<SessionUser>;
  /**
   * Writes the user, or answers the one that already has that address — and in that
   * case the credentials, the display name and the role handed over are **discarded**:
   * an existing account is returned untouched. To rewrite one, see
   * `upsertCredentialsByEmail`.
   */
  ensureByEmail(user: NewUser, now?: Date): Promise<SessionUser>;
  /**
   * Writes the user, rewriting `displayName`, `role` and `passwordHash` when the
   * address is already there, and says which of the two happened.
   */
  upsertCredentialsByEmail(user: NewUser, now?: Date): Promise<SavedUser>;
  count(): Promise<number>;
}

/** The repository of `nv_users`. */
export function createUserRepository(db: Db): UserRepository {
  const collection: Collection<UserDocument> = db.collection(COLLECTIONS.users);

  async function findOne(
    filter: Filter<UserDocument>,
  ): Promise<UserDocument | null> {
    return collection.findOne(filter);
  }

  return {
    async byId(id) {
      const objectId = toObjectId(id);
      if (objectId === null) {
        return null;
      }
      const document = await findOne({ _id: objectId });
      return document === null ? null : toSessionUser(document);
    },

    async byEmailWithHash(email) {
      const document = await findOne({ email: normalizeEmail(email) });
      if (document === null) {
        return null;
      }
      return {
        user: toSessionUser(document),
        passwordHash: document.passwordHash,
      };
    },

    async insert(user, now = new Date()) {
      const document: UserDocument = {
        _id: newObjectId(),
        email: normalizeEmail(user.email),
        displayName: user.displayName,
        role: user.role,
        passwordHash: user.passwordHash,
        createdAt: now,
      };

      await collection.insertOne(document);
      return toSessionUser(document);
    },

    async ensureByEmail(user, now = new Date()) {
      const email = normalizeEmail(user.email);
      const existing = await findOne({ email });
      if (existing !== null) {
        return toSessionUser(existing);
      }

      return this.insert({ ...user, email }, now);
    },

    async upsertCredentialsByEmail(user, now = new Date()) {
      const email = normalizeEmail(user.email);

      // Two round trips on purpose. `findOneAndUpdate` with `upsert` does know whether
      // it inserted, but only through `lastErrorObject.upserted` — an untyped corner of
      // the driver's answer that has to be dug out and narrowed. Reading first costs one
      // more call on a write nobody does in a loop, and makes `created` a fact that was
      // read rather than a flag that was decoded.
      const existed = (await findOne({ email })) !== null;

      const document = await collection.findOneAndUpdate(
        { email },
        {
          $set: {
            displayName: user.displayName,
            role: user.role,
            passwordHash: user.passwordHash,
          },
          // `createdAt` is written once and never again: a password changed in 2027
          // must not make the account look as if it was opened in 2027. `_id` and
          // `email` belong here for the same reason — they are the identity, not the
          // content.
          $setOnInsert: { _id: newObjectId(), email, createdAt: now },
        },
        { upsert: true, returnDocument: "after" },
      );

      if (document === null) {
        // Unreachable with `upsert: true` and `returnDocument: "after"`: the driver
        // answers null only when there was nothing to return, and here there always is.
        throw new Error(
          `The account for ${email} was neither written nor found`,
        );
      }

      return { user: toSessionUser(document), created: !existed };
    },

    async count() {
      return collection.countDocuments({});
    },
  };
}
