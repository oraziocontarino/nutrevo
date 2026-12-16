/**
 * Which cache answers, what goes in it, and for how long.
 *
 * The lifetimes below are the interesting part of this file, and each one carries the
 * reason it is what it is. They keep one proportion, which comes from what the entries
 * cost to rebuild and from what it costs to be wrong about them:
 *
 *   an answer of an external service  long    — it saves a call over the network, and
 *                                               for UPCitemdb it is what makes a
 *                                               budget of a hundred calls a day usable
 *   the product a barcode resolves to long    — a barcode names the same box for years
 *   «nothing found»                   shortest — a product absent today may exist next
 *                                               week, and a long expiry would hide it
 *
 * **What is deliberately not cached: the evaluation itself.** It is the one thing in
 * this chain that gets a new version — an approved proposal creates one, and the old
 * one stays. A cached grade would mean the administration panel approving a change and
 * the product sheet going on showing the old number, which reads as a broken panel.
 * The barcode is cached down to a `productId`; the evaluation in force is read from
 * Mongo through one indexed query, every time. The entries that *are* cached are still
 * dropped when a proposal is approved — see `reviewEditService` — because an approved
 * `recipe` edit changes the product too.
 *
 * And nothing here is ever keyed by a person. No favourite, no history, no session.
 */
import type { AppConfig } from "../../config.js";
import {
  createMemoryCacheStore,
  createNullCacheStore,
  type CacheStore,
} from "./cacheStore.js";
import { createRedisCacheStore } from "./redisCacheStore.js";

export {
  CACHE_PREFIX,
  createMemoryCacheStore,
  createNullCacheStore,
  protectCache,
  readCached,
  writeCached,
  type CacheStore,
} from "./cacheStore.js";
export { createRedisCacheStore } from "./redisCacheStore.js";

/**
 * How long the product a barcode resolves to is remembered: **seven days**.
 *
 * A barcode names one box, and a box is reformulated on the scale of a season, not of
 * a day. A week removes essentially every repeat cost of scanning the same shelf twice
 * while bounding how long a reformulated recipe could be served from the old entry —
 * and the entry only holds an identifier, so the recipe itself is read fresh anyway.
 */
export const BARCODE_TTL_SECONDS = 7 * 24 * 60 * 60;

/**
 * How long the answer of an external service is remembered: **seven days**, empty
 * answers included.
 *
 * Caching the empty answers is the point. Open Pet Food Facts not knowing a barcode is
 * as useful to remember as it knowing one, and UPCitemdb's free tier is about a
 * hundred calls a day for the whole machine: without this, one person rescanning a
 * shelf spends the budget of everybody.
 */
export const EXTERNAL_TTL_SECONDS = 7 * 24 * 60 * 60;

/**
 * How long «nothing found» is remembered **in Redis**: **one hour**. The shortest of
 * the three, and on purpose.
 *
 * This entry saves one indexed read of `nv_lookup_misses`, nothing more: the real
 * memory of a hole is in Mongo, which survives a restart of the container. So it only
 * has to collapse a burst — somebody turning the same unknown box over in their hands
 * — and anything longer would be a second expiry to reason about for no gain.
 */
export const MISS_TTL_SECONDS = 60 * 60;

/** The key of what a barcode resolved to. */
export function barcodeKey(barcode: string): string {
  return `lookup:barcode:${barcode}`;
}

/** The key of what Open Pet Food Facts answered for a barcode. */
export function openPetFoodFactsKey(barcode: string): string {
  return `opff:${barcode}`;
}

/** The key of what the barcode directory answered for a barcode. */
export function barcodeDirectoryKey(barcode: string): string {
  return `directory:${barcode}`;
}

/** Every key that belongs to one barcode, for whoever has to forget it. */
export function keysOfBarcode(barcode: string): string[] {
  return [
    barcodeKey(barcode),
    openPetFoodFactsKey(barcode),
    barcodeDirectoryKey(barcode),
  ];
}

/** What `createCacheStore` needs besides the configuration. */
export interface CacheStoreOptions {
  /** Where a change of state is reported. Never given a URL. */
  readonly onStateChange?: (message: string) => void;
}

/**
 * The cache the configuration asks for, **unwrapped**.
 *
 * No `NUTREVO_REDIS_URL` means the one that remembers nothing, and everything works:
 * that is the default, and it is what the tests get. A URL that cannot even be parsed
 * is the same thing — a cache is never a reason to refuse to boot.
 *
 * It does **not** call `protectCache`, and that is the whole point of the word
 * «unwrapped» above. The guard belongs to the one place that builds the service,
 * `plugins/services.ts`, because it has to wrap a store a test handed over just as
 * much as one built here. Wrapping in both places is not twice as safe: `protectCache`
 * prefixes, so the keys came out as `nv:nv:…`. There is a test on the exact key that
 * reaches Redis so that nobody has to notice it by reading again.
 */
export function createCacheStore(
  config: AppConfig,
  options: CacheStoreOptions = {},
): CacheStore {
  const url = config.redisUrl;
  if (url === undefined) {
    return createNullCacheStore();
  }

  return createRedisCacheStore({
    url,
    ...(options.onStateChange === undefined
      ? {}
      : { onStateChange: options.onStateChange }),
  });
}

/** Re-exported so a test can build a cache that really remembers, without a network. */
export { createMemoryCacheStore as createTestCacheStore };
