/**
 * The cache, as a port with four operations and one promise.
 *
 * **The promise: a cache can never take the application down.** No variable, container
 * off, connection dropped halfway through the afternoon — every one of those is a
 * *miss*. The chain goes to the next step, the person waiting sees nothing unusual,
 * and nothing is thrown. That is why every method of this interface answers a value
 * instead of refusing, and why `get` answering `null` is indistinguishable from «there
 * is no cache at all». A cache that can fail a request is not a cache, it is a second
 * database with none of the guarantees.
 *
 * **What goes in: products, never people.** Barcodes, the answers of Open Pet Food
 * Facts and of UPCitemdb, the fact that a search found nothing. Never a favourite,
 * never a history entry, never a session, never anything keyed by a user. This cache
 * knows boxes of pet food; it does not know who scanned them.
 *
 * Keys all start with `nv:`, the same reasoning as the `nv_` of the collections: this
 * Redis is ours today, and the day somebody points another project at it nothing of
 * ours collides with anything of theirs.
 */

/** The prefix every key of this project carries. */
export const CACHE_PREFIX = "nv:";

/** The cache, as everything above it knows it. */
export interface CacheStore {
  /** How a log names this store. Never a URL with a password in it. */
  readonly name: string;
  /** The value behind a key, or `null` for «not there», «broken» and «no cache». */
  get(key: string): Promise<string | null>;
  /** Writes a value with its lifetime. Never throws; a failure is simply not cached. */
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  /** Forgets these keys. Never throws. */
  delete(keys: readonly string[]): Promise<void>;
  /** Closes whatever is open. Safe to call twice. */
  close(): Promise<void>;
}

/**
 * The cache that remembers nothing, and is the default.
 *
 * `NUTREVO_REDIS_URL` unset means this one, and everything works: every read is a
 * miss, every write is dropped. It is also what every unit test gets unless it asks
 * for something else, so no test depends on a container being up.
 */
export function createNullCacheStore(): CacheStore {
  return {
    name: "none",
    async get() {
      return null;
    },
    async set() {
      // Dropped on purpose. There is nowhere to put it, and that is not a failure.
    },
    async delete() {
      // Nothing to forget.
    },
    async close() {
      // Nothing to close.
    },
  };
}

/**
 * The wrapper every cache goes through before anything above it sees it.
 *
 * It does the two things that must be true of **any** store, including one written
 * by somebody else or handed over by a test:
 *
 *  - **it cannot throw.** A store that fails becomes a store that remembers nothing.
 *    That is the promise at the top of this file, and leaving it to each
 *    implementation to keep is how a dead container ends up failing a request;
 *  - **it prefixes.** Every key starts with `nv:`, in one place, so no caller has to
 *    remember and no two implementations can disagree about it.
 */
export function protectCache(store: CacheStore): CacheStore {
  const prefixed = (key: string): string => `${CACHE_PREFIX}${key}`;

  return {
    name: store.name,

    async get(key) {
      try {
        return await store.get(prefixed(key));
      } catch {
        return null;
      }
    },

    async set(key, value, ttlSeconds) {
      try {
        await store.set(prefixed(key), value, ttlSeconds);
      } catch {
        // Not written. There is nothing to do about it and nobody to tell.
      }
    },

    async delete(keys) {
      try {
        await store.delete(keys.map(prefixed));
      } catch {
        // An entry that could not be dropped expires on its own.
      }
    },

    async close() {
      try {
        await store.close();
      } catch {
        // Closing a cache that is already broken is not news.
      }
    },
  };
}

/** One entry of the in-memory store, with the moment it stops being good. */
interface MemoryEntry {
  readonly value: string;
  readonly expiresAtMs: number;
}

/**
 * A cache in the memory of this process, for the tests and for a development machine
 * with no container up.
 *
 * It is **not** a substitute for Redis in production: it dies with the process and it
 * is not shared between instances. It exists so that the behaviour of a cache that
 * really remembers can be proved without a network.
 */
export function createMemoryCacheStore(
  now: () => number = () => Date.now(),
): CacheStore {
  const entries = new Map<string, MemoryEntry>();

  return {
    name: "memory",

    async get(key) {
      const entry = entries.get(key);
      if (entry === undefined) {
        return null;
      }

      if (entry.expiresAtMs <= now()) {
        entries.delete(key);
        return null;
      }

      return entry.value;
    },

    async set(key, value, ttlSeconds) {
      entries.set(key, {
        value,
        expiresAtMs: now() + ttlSeconds * 1000,
      });
    },

    async delete(keys) {
      for (const key of keys) {
        entries.delete(key);
      }
    },

    async close() {
      entries.clear();
    },
  };
}

/**
 * Reads a cached value through a schema, or answers `null`.
 *
 * A cache entry is **data, not an order**, exactly like the answer of a third party:
 * it may have been written by an older version of this code, by a different shape of
 * the contract, or by something else entirely that shares the instance. So it passes
 * its schema before anything reads it, and what does not pass is a miss.
 */
export async function readCached<Value>(
  cache: CacheStore,
  key: string,
  parse: (candidate: unknown) => Value | null,
): Promise<Value | null> {
  const raw = await cache.get(key);
  if (raw === null) {
    return null;
  }

  try {
    return parse(JSON.parse(raw));
  } catch {
    // Not json any more: treat it as absent rather than as a problem.
    return null;
  }
}

/** Writes a value as json. Never throws, like everything else here. */
export async function writeCached(
  cache: CacheStore,
  key: string,
  value: unknown,
  ttlSeconds: number,
): Promise<void> {
  await cache.set(key, JSON.stringify(value), ttlSeconds);
}
