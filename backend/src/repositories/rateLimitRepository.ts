/**
 * The counters behind the attempt limits, as Mongo keeps them.
 *
 * In Mongo and not in memory, and that is the whole point: a counter in a process
 * is reset by every restart and is invisible to the second process, so whoever is
 * guessing passwords only has to wait for a deploy, or to be routed elsewhere. One
 * row per target, a TTL index to sweep what nobody touches again, and no new
 * dependency.
 *
 * **A key is never a credential.** The caller builds it, and the caller is the one
 * that decides what goes in: an address goes in as it is — it is already in
 * `nv_users` — while a token goes in as its `sha256` fingerprint, so a dump of this
 * collection cannot be spent anywhere.
 */
import type { Collection, Db } from "mongodb";
import { COLLECTIONS } from "./collections.js";
import type { newObjectId } from "./documentId.js";

/** A counter as the collection stores it. */
interface RateLimitDocument {
  _id: ReturnType<typeof newObjectId>;
  /** `scope:target`, built by the caller. Unique. */
  key: string;
  /** How many attempts inside the window that is still open. */
  count: number;
  /** When the window closes. The TTL index reads this one. */
  expiresAt: Date;
}

/** What one attempt left behind. */
export interface RateLimitState {
  /** How many attempts have been made inside the window, this one included. */
  readonly count: number;
  /** When the window closes and the count starts again. */
  readonly expiresAt: Date;
}

/** Everything the limiter does with the counters. */
export interface RateLimitRepository {
  /**
   * Records one attempt against a key and answers where that leaves it.
   *
   * One operation, atomic: the window is opened, extended or started again inside
   * the update itself, so two attempts arriving together cannot both read «zero so
   * far» and both be let through.
   */
  hit(key: string, windowSeconds: number, now?: Date): Promise<RateLimitState>;
  /** Forgets a key. It is what a successful attempt does to its own counter. */
  clear(key: string): Promise<void>;
  count(): Promise<number>;
}

/** The repository of `nv_rate_limits`. */
export function createRateLimitRepository(db: Db): RateLimitRepository {
  const collection: Collection<RateLimitDocument> = db.collection(
    COLLECTIONS.rateLimits,
  );

  return {
    async hit(key, windowSeconds, now = new Date()) {
      const opensUntil = new Date(now.getTime() + windowSeconds * 1000);

      // An aggregation pipeline update rather than `$inc`, because the window has to
      // be told from the document itself: a row whose `expiresAt` is already past is
      // a window that closed, and the attempt that finds it is the first of a new
      // one — not the eleventh of the old. The TTL index sweeps at its own pace and
      // cannot be relied on for that.
      const updated = await collection.findOneAndUpdate(
        { key },
        [
          {
            $set: {
              count: {
                $cond: [
                  { $gt: [{ $ifNull: ["$expiresAt", null] }, now] },
                  { $add: [{ $ifNull: ["$count", 0] }, 1] },
                  1,
                ],
              },
              expiresAt: {
                $cond: [
                  { $gt: [{ $ifNull: ["$expiresAt", null] }, now] },
                  "$expiresAt",
                  opensUntil,
                ],
              },
            },
          },
        ],
        { upsert: true, returnDocument: "after" },
      );

      if (updated === null) {
        // Unreachable with `upsert` and `returnDocument: "after"`. Answered rather
        // than asserted: a limiter that throws would turn a counter into an outage.
        return { count: 1, expiresAt: opensUntil };
      }

      return { count: updated.count, expiresAt: updated.expiresAt };
    },

    async clear(key) {
      await collection.deleteOne({ key });
    },

    async count() {
      return collection.countDocuments({});
    },
  };
}
