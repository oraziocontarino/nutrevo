/**
 * Step 6 — the memory of the holes: the barcodes nobody could find.
 *
 * Without it, turning the same unknown box over in your hands twice costs two complete
 * searches: Open Pet Food Facts, the directory, the search engine and a call to the
 * model, all of it to arrive at «no» a second time. The first «no» is worth
 * remembering, and this is where it is remembered.
 *
 * **It is in Mongo and not only in Redis on purpose.** Redis is the fast lane and it
 * empties every time the container restarts; the memory of a hole must not evaporate
 * with it, or an afternoon of restarts means paying for the same «no» all over again.
 * Redis holds this for an hour, Mongo for a fortnight, and Mongo is the one that
 * decides.
 *
 * **It expires, and the duration is the whole design.** A product that does not exist
 * today may exist next month: somebody adds it to Open Pet Food Facts, a manufacturer
 * publishes a page. A memory that never expired would make that product permanently
 * invisible to us — the worst failure this chain can have, because it is silent. Two
 * weeks is long enough that re-scanning the same shelf over several weeks costs
 * nothing, and short enough that a product catalogued this month is found this month.
 *
 * Nothing here is about a person. A row says a barcode was not found; it does not say
 * who was holding it.
 */
import type { Collection, Db } from "mongodb";
import { COLLECTIONS } from "./collections.js";
import type { newObjectId } from "./documentId.js";

/**
 * How long a «not found» is remembered in Mongo, in days.
 *
 * See the reasoning above: long enough to stop paying for the same answer, short
 * enough that a product added to the open databases this month becomes visible this
 * month rather than in six.
 */
export const LOOKUP_MISS_TTL_DAYS = 14;

/** The same duration in seconds, which is what a window is built from. */
export const LOOKUP_MISS_TTL_SECONDS = LOOKUP_MISS_TTL_DAYS * 24 * 60 * 60;

/** A hole as the collection stores it. */
interface LookupMissDocument {
  _id: ReturnType<typeof newObjectId>;
  /** The barcode nobody could find. Unique. */
  barcode: string;
  /** The first time the chain came up empty on it. */
  firstMissedAt: Date;
  /** The last time. Kept because it is what makes the expiry mean something. */
  lastMissedAt: Date;
  /** How many times somebody has asked. Useful to know what to go and add by hand. */
  misses: number;
  /** When Mongo drops the row. The TTL index reads this one. */
  expiresAt: Date;
}

/** Everything step 6 does with the collection. */
export interface LookupMissRepository {
  /**
   * Whether this barcode is a hole we already know about.
   *
   * The expiry is checked here as well as by the index: the TTL sweep runs at its own
   * pace, and a row a minute past its time must already read as forgotten.
   */
  isRemembered(barcode: string, now?: Date): Promise<boolean>;
  /**
   * Remembers that nothing was found. Running it twice counts twice and pushes the
   * expiry out, which is the right behaviour: a barcode people keep asking for is one
   * worth remembering for longer.
   */
  remember(barcode: string, now?: Date): Promise<void>;
  /**
   * Forgets a barcode. Called the moment a product with that barcode is registered,
   * so the hole does not outlive the thing that filled it.
   */
  forget(barcode: string): Promise<void>;
  count(): Promise<number>;
}

/** The repository of `nv_lookup_misses`. */
export function createLookupMissRepository(db: Db): LookupMissRepository {
  const collection: Collection<LookupMissDocument> = db.collection(
    COLLECTIONS.lookupMisses,
  );

  return {
    async isRemembered(barcode, now = new Date()) {
      const found = await collection.findOne({
        barcode,
        expiresAt: { $gt: now },
      });

      return found !== null;
    },

    async remember(barcode, now = new Date()) {
      const expiresAt = new Date(
        now.getTime() + LOOKUP_MISS_TTL_SECONDS * 1000,
      );

      await collection.updateOne(
        { barcode },
        {
          $set: { lastMissedAt: now, expiresAt },
          $setOnInsert: { firstMissedAt: now },
          $inc: { misses: 1 },
        },
        { upsert: true },
      );
    },

    async forget(barcode) {
      await collection.deleteOne({ barcode });
    },

    async count() {
      return collection.countDocuments({});
    },
  };
}
