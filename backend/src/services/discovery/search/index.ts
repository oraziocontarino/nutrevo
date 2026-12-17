/**
 * Which search answers, if any.
 *
 * `none` is the default and it means step 5 does not happen at all — **silently**. A
 * search nobody configured is not an error to put in front of somebody who scanned a
 * box: the chain goes to step 6 and the lookup ends `not_found`, which is the truth.
 */
import type { AppConfig } from "../../../config.js";
import type { SearchCallRepository } from "../../../repositories/index.js";
import { createDuckDuckGoSearchProvider } from "./duckDuckGoSearchProvider.js";
import { createExaSearchProvider } from "./exaSearchProvider.js";
import type { SearchProvider } from "./searchProvider.js";

export {
  createDuckDuckGoSearchProvider,
  parseResults,
  resolveHref,
  unescapeHtml,
} from "./duckDuckGoSearchProvider.js";
export {
  createExaSearchProvider,
  type ExaCallReport,
} from "./exaSearchProvider.js";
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
  /**
   * The ledger every call of a paid provider is written to. **Required**: leaving it
   * out does not compile, which is the only kind of «you forgot» that is certain to
   * be heard.
   */
  readonly searchCalls: SearchCallRepository;
  /** Where a ledger write that failed is reported. It never fails the search. */
  readonly onLedgerError?: (error: unknown) => void;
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
  options: SearchProviderOptions,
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
      if (apiKey === undefined) {
        return null;
      }

      const { costPerRequestUsd } = config.search;

      return createExaSearchProvider({
        apiKey,
        ...fetchOption,
        // Exa declares no cost in its answer, so the number written here is ours:
        // the tariff of the configuration, kept in `estimatedCostUsd` and never in
        // `costUsd`. With no tariff there is no number at all, not a zero.
        onCall: async (report) => {
          try {
            await options.searchCalls.insert({
              provider: "exa",
              model: "auto",
              operation: "search",
              durationMs: report.durationMs,
              outcome: report.outcome,
              ...(report.httpStatus === undefined
                ? {}
                : { httpStatus: report.httpStatus }),
              ...(costPerRequestUsd === undefined
                ? {}
                : { estimatedCostUsd: costPerRequestUsd }),
            });
          } catch (error) {
            options.onLedgerError?.(error);
          }
        },
      });
    }
  }
}
