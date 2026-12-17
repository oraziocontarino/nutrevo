/**
 * Which pieces of the chain are switched on, from the configuration.
 *
 * Every one of them is **optional and silent when absent**. No search key, no model,
 * no directory, no cache: the chain simply has fewer steps, the lookup ends
 * `not_found`, and nobody is shown an error about something this deployment never
 * configured. The default — everything off but Open Pet Food Facts — is already an
 * improvement on what came before, because step 3 gives real, attributed products
 * without spending a token.
 */
import type { AppConfig } from "../../config.js";
import type {
  AiCallRepository,
  LookupMissRepository,
  SearchCallRepository,
} from "../../repositories/index.js";
import type { CacheStore } from "../cache/index.js";
import {
  createNoBarcodeDirectory,
  createUpcItemDbDirectory,
  type BarcodeDirectory,
} from "./barcodeDirectory.js";
import {
  createOpenPetFoodFacts,
  type OpenPetFoodFacts,
} from "./openPetFoodFacts.js";
import {
  createProductDiscovery,
  type ProductDiscovery,
} from "./productDiscovery.js";
import { createRecipeFromPage, type RecipeFromPage } from "./recipeFromPage.js";
import { createSearchProvider, type SearchProvider } from "./search/index.js";

export {
  BarcodeNameSchema,
  createNoBarcodeDirectory,
  createUpcItemDbDirectory,
  splitTitle,
  toBarcodeName,
  type BarcodeDirectory,
  type BarcodeName,
} from "./barcodeDirectory.js";
export {
  parseIngredientText,
  MAX_PARSED_INGREDIENTS,
  MIN_PARSED_INGREDIENTS,
} from "./ingredientText.js";
export {
  createOpenPetFoodFacts,
  OPFF_BASE_URL,
  OPFF_USER_AGENT,
  OpffResponseSchema,
  opffProductUrl,
  toNewProduct as opffToNewProduct,
  type OpenPetFoodFacts,
} from "./openPetFoodFacts.js";
export {
  COMPOSITION_KEYWORDS,
  CROP_SEPARATOR,
  MAX_CROP_CHARS,
  PET_FOOD_PAGE_FAMILIES,
  PET_FOOD_PAGE_THRESHOLD,
  cropAroundKeywords,
  fetchPageText,
  htmlToText,
  petFoodPageEvidence,
  type PetFoodPageEvidence,
} from "./pageText.js";
export {
  readProductPage,
  type PageReading,
} from "./pageReading.js";
export {
  MAX_PAGES_READ,
  createProductDiscovery,
  searchQueryOf,
  type ProductDiscovery,
} from "./productDiscovery.js";
export {
  PAGE_EXTRACTION_JSON_SCHEMA,
  PageExtractionSchema,
  createRecipeFromPage,
  petFoodExtractionOf,
  toNewProduct as pageToNewProduct,
  type PageExtraction,
  type PetFoodExtraction,
  type RecipeFromPage,
} from "./recipeFromPage.js";
export {
  MAX_SEARCH_RESULTS,
  createDuckDuckGoSearchProvider,
  createExaSearchProvider,
  createSearchProvider,
  parseResults,
  type SearchHit,
  type SearchProvider,
} from "./search/index.js";

/** What the factory needs besides the configuration. */
export interface DiscoveryChainOptions {
  readonly config: AppConfig;
  readonly cache: CacheStore;
  readonly misses: LookupMissRepository;
  /**
   * The two ledgers every paid call of the chain is written to. **Required**, so a
   * chain built without them does not compile: the search and the page extractor are
   * where the spend is, and a spend nobody can see is not a spend anybody can limit.
   */
  readonly aiCalls: AiCallRepository;
  readonly searchCalls: SearchCallRepository;
  /** Where a ledger write that failed is reported. It never fails a lookup. */
  readonly onLedgerError?: (error: unknown) => void;
  /**
   * The one `fetch` every outside step of the chain goes through.
   *
   * Injected so a test can hand over one that refuses, which is how «a product
   * already in the catalogue never reaches Open Pet Food Facts» is proved rather
   * than asserted.
   */
  readonly fetchImpl?: typeof fetch;
  /** Told the cost of a step 5 call when the API declares one. */
  readonly onCost?: (costUsd: number) => void;
  readonly log?: (
    message: string,
    detail?: Readonly<Record<string, unknown>>,
  ) => void;
}

/** The directory the configuration asks for. */
export function createBarcodeDirectory(
  config: AppConfig,
  fetchImpl?: typeof fetch,
): BarcodeDirectory {
  if (config.barcodeDirectory === "none") {
    return createNoBarcodeDirectory();
  }

  return createUpcItemDbDirectory(fetchImpl === undefined ? {} : { fetchImpl });
}

/**
 * The extractor of step 5, or `null`.
 *
 * It needs the same three values the real AI provider needs, and for the same reason:
 * there is no model to call without them. `null` switches the step off in silence.
 */
export function createPageExtractor(
  config: AppConfig,
  options: {
    readonly fetchImpl?: typeof fetch;
    readonly onCost?: (costUsd: number) => void;
    /** The ledger of the model. Required: see `DiscoveryChainOptions`. */
    readonly aiCalls: AiCallRepository;
    readonly onLedgerError?: (error: unknown) => void;
    readonly log?: (
      message: string,
      detail?: Readonly<Record<string, unknown>>,
    ) => void;
  },
): RecipeFromPage | null {
  const { baseUrl, model, apiKey } = config.ai;
  if (
    config.ai.provider !== "http" ||
    baseUrl === undefined ||
    model === undefined ||
    apiKey === undefined
  ) {
    return null;
  }

  return createRecipeFromPage({
    baseUrl,
    model,
    apiKey,
    onCall: async (report) => {
      try {
        await options.aiCalls.insert({
          provider: "http",
          model,
          operation: "extractRecipe",
          durationMs: report.durationMs,
          outcome: report.outcome,
          ...(report.httpStatus === undefined
            ? {}
            : { httpStatus: report.httpStatus }),
          ...(report.rejectedFields === undefined
            ? {}
            : { rejectedFields: report.rejectedFields }),
          ...(report.costUsd === undefined ? {} : { costUsd: report.costUsd }),
        });
      } catch (error) {
        options.onLedgerError?.(error);
      }
    },
    ...(options.fetchImpl === undefined
      ? {}
      : { fetchImpl: options.fetchImpl }),
    ...(options.onCost === undefined ? {} : { onCost: options.onCost }),
    ...(options.log === undefined ? {} : { log: options.log }),
  });
}

/** Open Pet Food Facts, which needs no configuration at all. */
export function createPetFoodDatabase(
  fetchImpl?: typeof fetch,
): OpenPetFoodFacts {
  return createOpenPetFoodFacts(fetchImpl === undefined ? {} : { fetchImpl });
}

/** The whole chain, wired from the configuration. */
export function createDiscoveryChain(
  options: DiscoveryChainOptions,
): ProductDiscovery {
  const { config, cache, misses, fetchImpl } = options;

  const ledgerError =
    options.onLedgerError === undefined
      ? {}
      : { onLedgerError: options.onLedgerError };

  const search: SearchProvider | null = createSearchProvider(config, {
    searchCalls: options.searchCalls,
    ...(fetchImpl === undefined ? {} : { fetchImpl }),
    ...ledgerError,
  });

  return createProductDiscovery({
    cache,
    misses,
    openPetFoodFacts: createPetFoodDatabase(fetchImpl),
    barcodeDirectory: createBarcodeDirectory(config, fetchImpl),
    search,
    extractor: createPageExtractor(config, {
      aiCalls: options.aiCalls,
      ...ledgerError,
      ...(fetchImpl === undefined ? {} : { fetchImpl }),
      ...(options.onCost === undefined ? {} : { onCost: options.onCost }),
      ...(options.log === undefined ? {} : { log: options.log }),
    }),
    ...(fetchImpl === undefined ? {} : { fetchImpl }),
    ...(options.log === undefined ? {} : { log: options.log }),
  });
}
