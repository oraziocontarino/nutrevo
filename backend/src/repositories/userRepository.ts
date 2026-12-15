/**
 * The users, as Mongo keeps them.
 *
 * The password never enters this file in the clear: the caller hands over the stored
 * form built by `services/passwords.ts`, and `passwordHash` is the one field that
 * never crosses the border — a `SessionUser` has no room for it, which is the point.
 */
import type { Collection, Db, Filter } from "mongodb";
import { MongoServerError } from "mongodb";
import {
  SessionUserSchema,
  type OAuthProvider,
  type Role,
  type SessionUser,
} from "@nutrevo/contracts";
import { AppError } from "../plugins/errorHandler.js";
import { COLLECTIONS } from "./collections.js";
import { idOf, newObjectId, parseStored, toObjectId } from "./documentId.js";

/** A user as the collection stores it. */
interface UserDocument {
  _id: ReturnType<typeof newObjectId>;
  email: string;
  displayName: string;
  role: Role;
  /**
   * `scrypt$N$r$p$salt$key`, never the password — and absent when the account has
   * none at all, which is the normal state of whoever only ever came in through a
   * provider. That absence is what `SessionUser.hasPassword` reports.
   */
  passwordHash?: string;
  /**
   * The providers this account is linked to, kept here as well as in
   * `nv_identities`.
   *
   * It is a denormalisation, and a deliberate one: `SessionUser` carries
   * `linkedProviders`, and `SessionUser` is built on **every authenticated request**.
   * Reading `nv_identities` there would add a second round trip to Mongo to every
   * call of the API in order to answer a question that changes perhaps twice in the
   * life of an account. `nv_identities` stays the source of truth — it holds the
   * unique index that decides who owns a provider identity — and the two are written
   * together, in `authService.linkIdentity`, which is the only place that links one.
   */
  linkedProviders?: OAuthProvider[];
  createdAt: Date;
}

/** What a caller hands over to create a user. */
export interface NewUser {
  readonly email: string;
  readonly displayName: string;
  readonly role: Role;
  /**
   * Already hashed by `hashPassword`. This repository never hashes anything.
   * Absent for an account opened through a provider: it has no password to hash.
   */
  readonly passwordHash?: string | undefined;
}

/** A user with the one field the contracts do not carry. */
export interface StoredUser {
  readonly user: SessionUser;
  /** `null` when the account has no password, which is not the same as a wrong one. */
  readonly passwordHash: string | null;
}

/**
 * The outcome of a write that may have gone either way.
 *
 * `created` is not a bare boolean in a tuple on purpose: the caller prints two
 * different sentences from it, and «account created» and «account updated» must not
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
    // Both read off the one document the request already fetched: no second query
    // for two fields that every authenticated answer carries.
    hasPassword:
      document.passwordHash !== undefined && document.passwordHash.length > 0,
    linkedProviders: document.linkedProviders ?? [],
  });
}

/** Everything the service does with the users. */
export interface UserRepository {
  byId(id: string): Promise<SessionUser | null>;
  /** The user and the hash to check a password against. */
  byEmailWithHash(email: string): Promise<StoredUser | null>;
  /** The same, found by identifier: what `changePassword` reads. */
  byIdWithHash(id: string): Promise<StoredUser | null>;
  /** The user behind an address, without the hash. */
  byEmail(email: string): Promise<SessionUser | null>;
  insert(user: NewUser, now?: Date): Promise<SessionUser>;
  /**
   * Replaces the password of an account, or gives one to an account that had none.
   * `false` when there is no such user.
   */
  setPasswordHash(id: string, passwordHash: string): Promise<boolean>;
  /**
   * Records that an account is linked to a provider. `$addToSet`, so running it
   * twice leaves one entry: the identity itself is guarded by the unique index of
   * `nv_identities`, this is the copy the session user is read from.
   */
  addLinkedProvider(id: string, provider: OAuthProvider): Promise<boolean>;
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
  upsertCredentialsByEmail(
    user: NewUser & { readonly passwordHash: string },
    now?: Date,
  ): Promise<SavedUser>;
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
        passwordHash: document.passwordHash ?? null,
      };
    },

    async byIdWithHash(id) {
      const objectId = toObjectId(id);
      if (objectId === null) {
        return null;
      }

      const document = await findOne({ _id: objectId });
      if (document === null) {
        return null;
      }

      return {
        user: toSessionUser(document),
        passwordHash: document.passwordHash ?? null,
      };
    },

    async byEmail(email) {
      const document = await findOne({ email: normalizeEmail(email) });
      return document === null ? null : toSessionUser(document);
    },

    async insert(user, now = new Date()) {
      const document: UserDocument = {
        _id: newObjectId(),
        email: normalizeEmail(user.email),
        displayName: user.displayName,
        role: user.role,
        // Written only when there is one: an account opened through a provider has
        // no `passwordHash` key at all, rather than an empty string that would have
        // to be told apart from a hash everywhere it is read.
        ...(user.passwordHash === undefined
          ? {}
          : { passwordHash: user.passwordHash }),
        createdAt: now,
      };

      try {
        await collection.insertOne(document);
      } catch (error) {
        // 11000 is the duplicate key of `nv_users_email_unique`, the only unique
        // index of this collection. Two registrations of the same address racing
        // each other end here, and the loser is told the same thing the reader
        // before the write would have told it: the address is taken. The check in
        // the service stays, for the ordinary case; this is the one that holds.
        if (error instanceof MongoServerError && error.code === 11000) {
          throw new AppError("email_taken", { cause: error });
        }
        throw error;
      }

      return toSessionUser(document);
    },

    async setPasswordHash(id, passwordHash) {
      const objectId = toObjectId(id);
      if (objectId === null) {
        return false;
      }

      const result = await collection.updateOne(
        { _id: objectId },
        { $set: { passwordHash } },
      );

      return result.matchedCount === 1;
    },

    async addLinkedProvider(id, provider) {
      const objectId = toObjectId(id);
      if (objectId === null) {
        return false;
      }

      const result = await collection.updateOne(
        { _id: objectId },
        { $addToSet: { linkedProviders: provider } },
      );

      return result.matchedCount === 1;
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
