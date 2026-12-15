/**
 * The link between an account of ours and an account of a provider.
 *
 * One row per (provider, providerUserId), and that pair is unique: an identity of
 * Google belongs to one user of Nutrevo and to no other. The email is kept beside it
 * as it was at the time of the link — it is history, not identity: a person who
 * changes the address of their Google account keeps this link, because what ties the
 * two accounts together is `providerUserId`, which never changes.
 */
import type { Collection, Db } from "mongodb";
import { MongoServerError } from "mongodb";
import type { OAuthProvider } from "@nutrevo/contracts";
import { AppError } from "../plugins/errorHandler.js";
import { COLLECTIONS } from "./collections.js";
import { idOf, newObjectId } from "./documentId.js";

/** An identity as the collection stores it. */
interface IdentityDocument {
  _id: ReturnType<typeof newObjectId>;
  userId: string;
  provider: OAuthProvider;
  /** The identifier the provider gives the person, stable across their renames. */
  providerUserId: string;
  /** The address the provider declared when the link was made. */
  email: string;
  createdAt: Date;
}

/** An identity, as the service reads it back. */
export interface Identity {
  readonly id: string;
  readonly userId: string;
  readonly provider: OAuthProvider;
  readonly providerUserId: string;
  readonly email: string;
  readonly createdAt: Date;
}

/** What a caller hands over to link one. */
export interface NewIdentity {
  readonly userId: string;
  readonly provider: OAuthProvider;
  readonly providerUserId: string;
  readonly email: string;
}

/** The document as the service wants it. */
function toIdentity(document: IdentityDocument): Identity {
  return {
    id: idOf(document),
    userId: document.userId,
    provider: document.provider,
    providerUserId: document.providerUserId,
    email: document.email,
    createdAt: document.createdAt,
  };
}

/** Everything the service does with the links. */
export interface IdentityRepository {
  /** The link of one account of a provider, or `null` when there is none. */
  byProviderUser(
    provider: OAuthProvider,
    providerUserId: string,
  ): Promise<Identity | null>;
  /**
   * Writes the link. The unique index is what refuses a second one, so two callbacks
   * arriving at once cannot both create an account for the same provider identity.
   */
  link(identity: NewIdentity, now?: Date): Promise<Identity>;
  /** Which providers an account is linked to. */
  providersOf(userId: string): Promise<OAuthProvider[]>;
  count(): Promise<number>;
}

/** The repository of `nv_identities`. */
export function createIdentityRepository(db: Db): IdentityRepository {
  const collection: Collection<IdentityDocument> = db.collection(
    COLLECTIONS.identities,
  );

  return {
    async byProviderUser(provider, providerUserId) {
      const document = await collection.findOne({ provider, providerUserId });
      return document === null ? null : toIdentity(document);
    },

    async link(identity, now = new Date()) {
      const document: IdentityDocument = {
        ...identity,
        _id: newObjectId(),
        createdAt: now,
      };

      try {
        await collection.insertOne(document);
      } catch (error) {
        // 11000 is the duplicate key of the unique index: somebody else linked this
        // very provider identity between our read and our write. The race is lost on
        // purpose rather than papered over with an upsert, because «who owns this
        // identity» is not a question two writers may answer differently.
        if (error instanceof MongoServerError && error.code === 11000) {
          throw new AppError("conflict", { cause: error });
        }
        throw error;
      }

      return toIdentity(document);
    },

    async providersOf(userId) {
      const documents = await collection
        .find({ userId }, { projection: { provider: 1 } })
        .toArray();

      return documents.map((document) => document.provider);
    },

    async count() {
      return collection.countDocuments({});
    },
  };
}
