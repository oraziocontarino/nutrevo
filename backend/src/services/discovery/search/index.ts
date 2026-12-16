/**
 * Which search answers, if any.
 *
 * `none` is the default and it means step 5 does not happen at all — **silently**. A
 * search nobody configured is not an error to put in front of somebody who scanned a
 * box: the chain goes to step 6 and the lookup ends `not_found`, which is the truth.
 */
import type { AppConfig } from "../../../config.js";
import { createDuckDuckGoSearchProvider } from "./duckDuckGoSearchProvider.js";
import { createExaSearchProvider } from "./exaSearchProvider.js";
import type { SearchProvider } from "./searchProvider.js";

export {
  createDuckDuckGoSearchProvider,
  parseResults,
  resolveHref,
  unescapeHtml,
} from "./duckDuckGoSearchProvider.js";
export { createExaSearchProvider } from "./exaSearchProvider.js";
export {
  MAX_SEARCH_RESULTS,
  SearchHitSchema,
  usableHits,
  type SearchHit,
  type SearchProvider,
} from "./searchProvider.js";

/** What `createSearchProvider` may be handed besides the configuration. */
export interface SearchProviderOptions {
  /** Overridden by every test: no test of this project reaches the network. */
  readonly fetchImpl?: typeof fetch;
}

/**
 * The search the configuration asks for, or `null` for «there is none».
 *
 * `null` rather than a provider that answers nothing, because the difference matters
 * one level up: with no search there is no reason to build a query, to spend a call on
 * the barcode directory, or to reach the model at all.
 */
export function createSearchProvider(
  config: AppConfig,
  options: SearchProviderOptions = {},
): SearchProvider | null {
  const fetchOption =
    options.fetchImpl === undefined ? {} : { fetchImpl: options.fetchImpl };

  switch (config.search.provider) {
    case "none":
      return null;

    case "duckduckgo":
      return createDuckDuckGoSearchProvider(fetchOption);

    case "exa": {
      const apiKey = config.search.apiKey;
      // `parseConfig` already refuses to build a configuration that asks for Exa
      // without a key. This is the second lock: a provider is never built half
      // configured, and a missing key switches the step off instead of throwing.
      return apiKey === undefined
        ? null
        : createExaSearchProvider({ apiKey, ...fetchOption });
    }
  }
}
