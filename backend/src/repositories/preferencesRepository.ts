/**
 * The dietary preferences, as Mongo keeps them.
 *
 * One row per user — the unique index says so — and the whole set is replaced on a
 * write: what the body leaves out is cleared, which is what `updateDietaryPreferences`
 * promises.
 */
import type { Collection, Db } from "mongodb";
import {
  DietaryPreferencesSchema,
  type DietaryPreferences,
} from "@nutrevo/contracts";
import { COLLECTIONS } from "./collections.js";
import { newObjectId, parseStored } from "./documentId.js";

/** The preferences as the collection stores them. */
interface PreferencesDocument {
  _id: ReturnType<typeof newObjectId>;
  userId: string;
  preferences: DietaryPreferences;
  updatedAt: Date;
}

/** What a user has before they ever said anything: nothing avoided. */
export const EMPTY_PREFERENCES: DietaryPreferences = {
  avoidIngredientCategories: [],
};

/** Everything the service does with the preferences. */
export interface PreferencesRepository {
  /** The preferences in force, or `null` when the user never set any. */
  byUser(userId: string): Promise<DietaryPreferences | null>;
  /** Replaces the whole set and answers it. */
  replace(
    userId: string,
    preferences: DietaryPreferences,
    now?: Date,
  ): Promise<DietaryPreferences>;
  count(): Promise<number>;
}

/** The repository of `nv_preferences`. */
export function createPreferencesRepository(db: Db): PreferencesRepository {
  const collection: Collection<PreferencesDocument> = db.collection(
    COLLECTIONS.preferences,
  );

  return {
    async byUser(userId) {
      const document = await collection.findOne({ userId });
      return document === null
        ? null
        : parseStored(DietaryPreferencesSchema, document.preferences);
    },

    async replace(userId, preferences, now = new Date()) {
      await collection.updateOne(
        { userId },
        {
          // `$set` on the whole sub-document, not field by field: a preference the
          // body left out has to go, not survive.
          $set: { preferences, updatedAt: now },
          $setOnInsert: { _id: newObjectId(), userId },
        },
        { upsert: true },
      );

      return parseStored(DietaryPreferencesSchema, preferences);
    },

    async count() {
      return collection.countDocuments({});
    },
  };
}
