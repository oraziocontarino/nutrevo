/**
 * The `state` of an authorization in flight.
 *
 * A `state` exists to answer one question at the callback: «did this answer come from
 * the request I started?». It is therefore **single use**, and it is tied to the
 * provider and to the redirect it was opened with — `consume` matches on all three
 * and deletes the row in the same operation, so a `state` that is replayed finds
 * nothing. A reusable `state` is exactly the hole a `state` exists to close.
 *
 * It is not a credential and it is stored as it is: it proves nothing by itself, and
 * it is useless to whoever did not also receive the provider's code.
 */
import type { Collection, Db } from "mongodb";
import type { OAuthProvider } from "@nutrevo/contracts";
import { COLLECTIONS } from "./collections.js";
import { newObjectId } from "./documentId.js";

/** A state as the collection stores it. */
interface OAuthStateDocument {
  _id: ReturnType<typeof newObjectId>;
  state: string;
  provider: OAuthProvider;
  redirectUri: string;
  /** Short: ten minutes. The TTL index reads this one. */
  expiresAt: Date;
  createdAt: Date;
}

/** What a caller hands over to open one. */
export interface NewOAuthState {
  readonly state: string;
  readonly provider: OAuthProvider;
  readonly redirectUri: string;
  readonly expiresAt: Date;
}

/** What `consume` is asked to match. */
export interface OAuthStateClaim {
  readonly state: string;
  readonly provider: OAuthProvider;
  readonly redirectUri: string;
}

/** Everything the service does with the states. */
export interface OAuthStateRepository {
  insert(state: NewOAuthState, now?: Date): Promise<void>;
  /**
   * Spends a state: `true` only the first time, and only for the provider and the
   * redirect it was opened with. The row is gone when this returns.
   */
  consume(claim: OAuthStateClaim, now?: Date): Promise<boolean>;
  count(): Promise<number>;
}

/** The repository of `nv_oauth_states`. */
export function createOAuthStateRepository(db: Db): OAuthStateRepository {
  const collection: Collection<OAuthStateDocument> = db.collection(
    COLLECTIONS.oauthStates,
  );

  return {
    async insert(state, now = new Date()) {
      await collection.insertOne({
        ...state,
        _id: newObjectId(),
        createdAt: now,
      });
    },

    async consume(claim, now = new Date()) {
      // Find and delete in one operation: two callbacks racing with the same state
      // cannot both be served, whatever the order Mongo runs them in.
      const document = await collection.findOneAndDelete({
        state: claim.state,
        provider: claim.provider,
        redirectUri: claim.redirectUri,
        expiresAt: { $gt: now },
      });

      return document !== null;
    },

    async count() {
      return collection.countDocuments({});
    },
  };
}
