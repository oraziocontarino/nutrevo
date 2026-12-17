/**
 * The chain, in one place, with the order written down.
 *
 * ```
 * 1. Redis: the answer already known for this barcode   → zero tokens
 * 2. nv_products by barcode                             → zero tokens
 * 3. Open Pet Food Facts → the ingredients              → zero tokens
 * 4. UPCitemdb → the brand and the name                 → zero tokens
 * 5. search by name + ONE call to the model             → ~3k tokens
 * 6. nothing → not_found, and we remember it            → zero tokens
 * ```
 *
 * **It stops at the first step that answers.** That is not an optimisation, it is the
 * design: five of the six steps cost nothing, and the one that costs something is
 * last. The practical consequence is the one worth stating plainly — with the AI
 * switched off entirely, which is the default and what runs today, steps 1, 2, 3 and 6
 * all still work. Open Pet Food Facts gives real products, properly attributed, for
 * nothing. The application gets better today, with the model still off.
 *
 * **This is a pipeline, not an agent.** Nobody hands a model a search tool and lets it
 * loop; the reason, and what that loop costs, is written at the top of
 * `recipeFromPage.ts`. The searching here is deterministic, and the model is reached
 * once, at step 5, for the single thing it is better at than a regular expression.
 *
 * ## I tre strati che decidono se è cibo per animali
 *
 * In ordine di costo crescente, e nessuno dei tre sostituisce gli altri:
 *
 * ```
 * 1. la pagina   `petFoodPageEvidence`  prima della chiamata   gratis
 * 2. il modello  `productKind`          dentro la chiamata     pochi token in uscita
 * 3. il prodotto `petFoodEvidence`      in `register()`        gratis
 * ```
 *
 * **Il primo sta prima e vale tutta la chiamata.** Toglierlo per fidarsi del modello
 * vuol dire pagare per scoprire che una pagina di lampadine è una pagina di
 * lampadine.
 *
 * **Il secondo è gratis in pratica**, perché quel testo il modello lo legge comunque:
 * chiedergli anche che roba è costa una manciata di token in uscita, non una seconda
 * chiamata. E serve a non obbligarlo a mentire: con `species` obbligatorio e nessuna
 * altra casella, su una pagina di biscotti doveva per forza scrivere «dog».
 *
 * **Il terzo resta, e non è una ridondanza.** Una pagina di prodotto è un posto dove
 * un estraneo può scrivere «questo è un ottimo mangime completo»: quello che il
 * modello riferisce è **un dato come gli altri**, e `petFoodEvidence` è ciò che resta
 * vero quando quel dato mente.
 *
 * Steps 1 and 2 are the business of `lookupService`, which owns the catalogue and the
 * order it is read in. This service owns 3 to 6, plus the cache entries that make step
 * 1 possible.
 */
import type { CreateLookupRequest } from "@nutrevo/contracts";
import {
  BARCODE_TTL_SECONDS,
  EXTERNAL_TTL_SECONDS,
  MISS_TTL_SECONDS,
  barcodeDirectoryKey,
  barcodeKey,
  keysOfBarcode,
  openPetFoodFactsKey,
  readCached,
  writeCached,
  type CacheStore,
} from "../cache/index.js";
import type { LookupMissRepository } from "../../repositories/index.js";
import {
  BarcodeNameSchema,
  type BarcodeDirectory,
  type BarcodeName,
} from "./barcodeDirectory.js";
import type { OpenPetFoodFacts } from "./openPetFoodFacts.js";
import { fetchPageText } from "./pageText.js";
import { readProductPage } from "./pageReading.js";
import type { RecipeFromPage } from "./recipeFromPage.js";
import { MAX_SEARCH_RESULTS, type SearchProvider } from "./search/index.js";
import type { NewProduct } from "../../repositories/index.js";
import { z } from "@nutrevo/contracts";

/** How many search results are opened before giving up. Opening more rarely helps. */
export const MAX_PAGES_READ = 3;

/** What the cache holds for a barcode that resolved. */
const CachedBarcodeSchema = z.object({ productId: z.string().min(1) });

/** What the cache holds for an external service that answered nothing. */
const CachedEmptySchema = z.object({ empty: z.literal(true) });

/** What the chain is built on. Every outside reach is injected, so a test has none. */
export interface ProductDiscoveryOptions {
  readonly cache: CacheStore;
  readonly misses: LookupMissRepository;
  readonly openPetFoodFacts: OpenPetFoodFacts;
  readonly barcodeDirectory: BarcodeDirectory;
  /** `null` when no search is configured: step 5 is skipped, in silence. */
  readonly search: SearchProvider | null;
  /** `null` when no model is configured: step 5 is skipped, in silence. */
  readonly extractor: RecipeFromPage | null;
  /** Overridden by every test: no test of this project reaches the network. */
  readonly fetchImpl?: typeof fetch;
  /** Where a step reports what it did. Never a key, never a URL with one in it. */
  readonly log?: (
    message: string,
    detail?: Readonly<Record<string, unknown>>,
  ) => void;
}

/** The chain, as `lookupService` uses it. */
export interface ProductDiscovery {
  /** Step 1: the product this barcode is already known to resolve to. */
  cachedProductId(barcode: string): Promise<string | null>;
  /** Step 1, written: this barcode resolves to this product. */
  rememberProduct(barcode: string, productId: string): Promise<void>;
  /** Step 6, read: a hole we already know about, so nothing is searched again. */
  isKnownMiss(barcode: string): Promise<boolean>;
  /** Step 6, written: nothing was found, and next time we will not look again. */
  rememberMiss(barcode: string): Promise<void>;
  /** Steps 3 to 5. `null` is «nothing found», never a failure to report. */
  find(request: CreateLookupRequest): Promise<NewProduct | null>;
  /**
   * Whether a search for this request cannot work **because there is nothing to
   * search for**: a barcode and no name, neither typed nor given by step 4, while step
   * 5 is on. The answer is a request to the person, not a hole in the catalogue.
   *
   * `false` when step 5 is off: asking for a name that nothing could then search with
   * is a promise nobody keeps.
   */
  needsName(request: CreateLookupRequest): Promise<boolean>;
  /** Drops every cached entry of a barcode, because something about it changed. */
  forget(barcode: string): Promise<void>;
}

/**
 * The query step 5 searches for, or `null` when there is nothing worth searching.
 *
 * With a name — from step 4, or typed by the person — it reads like a person would
 * type it; the words that are added are the ones that pull a label page ahead of a
 * price comparison. **Never the bare number**: a semantic search engine given thirteen
 * digits answers a connector, a cosmetics shop and a CD, and a paid search that cannot
 * find the product is only a cost. With no name the answer is `null`, and the caller
 * asks the person for one.
 */
export function searchQueryOf(
  request: CreateLookupRequest,
  name: BarcodeName | null,
): string | null {
  if (name !== null) {
    return `${name.brand} ${name.name} ingredienti composizione`;
  }

  if (request.query !== undefined && request.query.trim() !== "") {
    return `${request.query.trim()} ingredienti composizione`;
  }

  return null;
}

/**
 * A page as the log may name it: host and path, never the query string.
 *
 * A search engine hands back links with whatever tracking the page owner appended,
 * and a log is read by people who were never meant to see it.
 */
function pageOf(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return "(unreadable address)";
  }
}

/** Builds the chain. */
export function createProductDiscovery(
  options: ProductDiscoveryOptions,
): ProductDiscovery {
  const {
    cache,
    misses,
    openPetFoodFacts,
    barcodeDirectory,
    search,
    extractor,
  } = options;
  const log = options.log ?? (() => undefined);

  /** Step 3, with the cache in front of it — the empty answers included. */
  async function fromOpenPetFoodFacts(
    barcode: string,
  ): Promise<NewProduct | null> {
    const key = openPetFoodFactsKey(barcode);
    // Only the empty answers are cached here, and that is the whole point of the
    // entry: remembering that they do **not** know a barcode saves exactly the same
    // network call as remembering that they do, and a barcode they do know ends up
    // in `nv_products` on the first pass, where steps 1 and 2 answer it for free.
    const empty = await readCached(cache, key, (candidate) =>
      CachedEmptySchema.safeParse(candidate).success ? true : null,
    );
    if (empty === true) {
      log("step 3: Open Pet Food Facts had nothing (remembered)", { barcode });
      return null;
    }

    const product = await openPetFoodFacts.byBarcode(barcode);
    if (product === null) {
      await writeCached(cache, key, { empty: true }, EXTERNAL_TTL_SECONDS);
      log("step 3: Open Pet Food Facts had nothing", { barcode });
      return null;
    }

    log("step 3: Open Pet Food Facts answered", { barcode });
    return product;
  }

  /** Step 4, with the cache in front of it, which is what makes it usable at all. */
  async function nameOf(barcode: string): Promise<BarcodeName | null> {
    const key = barcodeDirectoryKey(barcode);

    const cached = await readCached(cache, key, (candidate) => {
      if (CachedEmptySchema.safeParse(candidate).success) {
        return { empty: true } as const;
      }
      const name = BarcodeNameSchema.safeParse(candidate);
      return name.success ? name.data : null;
    });

    if (cached !== null) {
      if ("empty" in cached) {
        log("step 4: the directory did not know the barcode (remembered)", {
          barcode,
        });
        return null;
      }
      return cached;
    }

    const name = await barcodeDirectory.byBarcode(barcode);
    await writeCached(
      cache,
      key,
      name ?? { empty: true },
      EXTERNAL_TTL_SECONDS,
    );

    if (name !== null) {
      log("step 4: the directory named the barcode", { barcode });
    } else {
      log("step 4: the directory did not know the barcode", { barcode });
    }

    return name;
  }

  /** Step 5: search, crop, and one call — or nothing at all. */
  async function fromWeb(
    request: CreateLookupRequest,
  ): Promise<NewProduct | null> {
    // Switched off is switched off, and it is **silent**. Nobody who scanned a box
    // should read an error about a search this deployment never configured.
    if (search === null || extractor === null) {
      log("step 5: switched off", {
        search: search !== null,
        model: extractor !== null,
      });
      return null;
    }

    const name =
      request.barcode === undefined ? null : await nameOf(request.barcode);
    const query = searchQueryOf(request, name);
    if (query === null) {
      log("step 5: nothing to search for", {});
      return null;
    }

    const hits = await search.search(query, MAX_SEARCH_RESULTS);
    if (hits.length === 0) {
      log("step 5: the search found no page", { search: search.name });
    }
    let read = 0;

    for (const hit of hits) {
      if (read >= MAX_PAGES_READ) {
        break;
      }

      // Exa hands the text over with the result; DuckDuckGo does not, so the page is
      // fetched and reduced here. Either way the model never sees HTML.
      const text =
        hit.text ??
        (await fetchPageText(hit.url, {
          ...(options.fetchImpl === undefined
            ? {}
            : { fetchImpl: options.fetchImpl }),
        }));

      if (text === null) {
        continue;
      }

      read += 1;

      // The crop, the page gate and the one call are `readProductPage`: the same
      // sequence the administration panel runs on a page somebody pasted. Each of the
      // first two saves the call whole, and says so here in the log.
      const reading = await readProductPage({
        extractor,
        pageUrl: hit.url,
        pageTitle: hit.title,
        text,
      });

      switch (reading.kind) {
        case "no_composition":
          // No composition anywhere on this page. **The model is not called**: a
          // call that cannot succeed is pure cost.
          log("step 5: no composition on the page, not calling the model", {
            url: pageOf(hit.url),
          });
          break;
        case "not_pet_food":
          // A composition is not the same thing as a composition of pet food: a
          // page of biscuits has a perfect one. **The model is not called** either.
          log("step 5: the page is not about pet food, not calling the model", {
            url: pageOf(hit.url),
            matched: reading.matched,
          });
          break;
        case "no_product":
          log("step 5: the model did not give a product for the page", {
            url: pageOf(hit.url),
          });
          break;
        case "product":
          log("step 5: the model read the label", { url: pageOf(hit.url) });
          return reading.product;
      }
    }

    if (hits.length > 0) {
      log("step 5: no page gave a product", {
        hits: hits.length,
        pagesRead: read,
      });
    }

    return null;
  }

  return {
    async cachedProductId(barcode) {
      const cached = await readCached(
        cache,
        barcodeKey(barcode),
        (candidate) => {
          const parsed = CachedBarcodeSchema.safeParse(candidate);
          return parsed.success ? parsed.data.productId : null;
        },
      );

      return cached;
    },

    async rememberProduct(barcode, productId) {
      await writeCached(
        cache,
        barcodeKey(barcode),
        { productId },
        BARCODE_TTL_SECONDS,
      );
      // A hole that has been filled is not a hole. Forgetting it here, rather than
      // waiting for its expiry, is what stops a product registered today from being
      // invisible for the next fortnight.
      await misses.forget(barcode);
    },

    async isKnownMiss(barcode) {
      const known = await readCached(cache, barcodeKey(barcode), (candidate) =>
        CachedEmptySchema.safeParse(candidate).success ? true : null,
      );
      if (known === true) {
        return true;
      }

      // Redis is the fast lane; Mongo is the memory. A restart of the container must
      // not make us pay for the same «no» again, so the slow lane always runs too.
      return misses.isRemembered(barcode);
    },

    async rememberMiss(barcode) {
      await misses.remember(barcode);
      await writeCached(
        cache,
        barcodeKey(barcode),
        { empty: true },
        MISS_TTL_SECONDS,
      );
    },

    async find(request) {
      if (request.barcode !== undefined) {
        const fromDatabase = await fromOpenPetFoodFacts(request.barcode);
        if (fromDatabase !== null) {
          return fromDatabase;
        }
      }

      return fromWeb(request);
    },

    async needsName(request) {
      if (
        search === null ||
        extractor === null ||
        request.barcode === undefined
      ) {
        return false;
      }

      const name = await nameOf(request.barcode);
      return searchQueryOf(request, name) === null;
    },

    async forget(barcode) {
      await cache.delete(keysOfBarcode(barcode));
    },
  };
}
