/**
 * Which provider answers, and the ledger every call is written to.
 *
 * `createAiProvider` reads the configuration and hands back one of three: the one that
 * answers nothing (`none`, the default), the deterministic fake of development and the
 * tests, or the real one. Nothing above this file knows which it is talking to.
 *
 * `withAiCallLedger` wraps whichever it is and writes one row of `nv_ai_calls` per
 * call: provider, model, operation, how long it took, how it went, and the cost when
 * the API declares one. **Never the key, never the body of the answer.**
 */
import type { AppConfig } from "../../config.js";
import { AppError, isAppError } from "../../plugins/errorHandler.js";
import type {
  AiCallRepository,
  AiOperation,
  AiOutcome,
} from "../../repositories/index.js";
import { createFakeAiProvider } from "./fakeAiProvider.js";
import { createHttpAiProvider } from "./httpAiProvider.js";
import { createNoneAiProvider } from "./noneAiProvider.js";
import type { AiProvider } from "./aiProvider.js";
import { rejectedFieldsOf } from "./issues.js";

export type {
  AiCandidate,
  AiExtraction,
  AiProvider,
  AiSearchQuery,
} from "./aiProvider.js";
export { parseAiAnswer, toCandidates } from "./aiProvider.js";
export { rejectedFieldsOf } from "./issues.js";
export { createFakeAiProvider } from "./fakeAiProvider.js";
export { createHttpAiProvider } from "./httpAiProvider.js";
export { createNoneAiProvider, engineRationale } from "./noneAiProvider.js";

/** How a thrown failure is filed in the ledger. */
export function outcomeOf(error: unknown): AiOutcome {
  if (!isAppError(error)) {
    return "failed";
  }

  switch (error.code) {
    case "ai_invalid_response":
      return "invalid_response";
    case "ai_unavailable":
      return "unavailable";
    default:
      return "failed";
  }
}

/** What the ledger needs besides the provider itself. */
export interface LedgerOptions {
  readonly aiCalls: AiCallRepository;
  /** The cost of the call that just finished, when the API declared one. */
  readonly readCost?: () => number | undefined;
  /** The HTTP status of the refusal that just ended the call, when there was one. */
  readonly readHttpStatus?: () => number | undefined;
  /** Where a ledger write that failed is reported. It never fails the call. */
  readonly onLedgerError?: (error: unknown) => void;
  /** The clock, so a test can hold it still. */
  readonly now?: () => number;
}

/** Wraps a provider so that every call leaves a row behind. */
export function withAiCallLedger(
  provider: AiProvider,
  options: LedgerOptions,
): AiProvider {
  const clock = options.now ?? (() => Date.now());

  async function record<Answer>(
    operation: AiOperation,
    run: () => Promise<Answer>,
  ): Promise<Answer> {
    const startedAt = clock();
    let outcome: AiOutcome = "ok";
    let rejectedFields: string[] | undefined;

    try {
      return await run();
    } catch (error) {
      outcome = outcomeOf(error);
      rejectedFields = rejectedFieldsOf(error);
      throw error;
    } finally {
      const costUsd = options.readCost?.();
      const httpStatus = options.readHttpStatus?.();

      try {
        await options.aiCalls.insert({
          provider: provider.name,
          model: provider.model,
          operation,
          durationMs: clock() - startedAt,
          outcome,
          ...(httpStatus === undefined ? {} : { httpStatus }),
          ...(rejectedFields === undefined ? {} : { rejectedFields }),
          ...(costUsd === undefined ? {} : { costUsd }),
        });
      } catch (error) {
        // A ledger that cannot be written must not take a lookup down with it.
        options.onLedgerError?.(error);
      }
    }
  }

  return {
    name: provider.name,
    model: provider.model,
    rationaleSource: provider.rationaleSource,
    searchProduct: async (query) =>
      record("searchProduct", () => provider.searchProduct(query)),
    extractRecipe: async (candidate) =>
      record("extractRecipe", () => provider.extractRecipe(candidate)),
    writeRationale: async (product, scoreResult) =>
      record("writeRationale", () =>
        provider.writeRationale(product, scoreResult),
      ),
  };
}

/**
 * The provider the configuration asks for, already writing to the ledger.
 *
 * `none` and `fake` need nothing. `http` needs a key, and the configuration has
 * already refused to boot without one — the check here is the second lock, so a
 * provider is never built half configured.
 */
export function createAiProvider(
  config: AppConfig,
  aiCalls: AiCallRepository,
  onLedgerError?: (error: unknown) => void,
  fetchImpl?: typeof fetch,
): AiProvider {
  if (config.ai.provider === "none" || config.ai.provider === "fake") {
    const provider =
      config.ai.provider === "none"
        ? createNoneAiProvider()
        : createFakeAiProvider();

    return withAiCallLedger(provider, {
      aiCalls,
      ...(onLedgerError === undefined ? {} : { onLedgerError }),
    });
  }

  const { baseUrl, model, apiKey } = config.ai;
  if (baseUrl === undefined || model === undefined || apiKey === undefined) {
    throw new AppError("ai_unavailable", {
      detail: "The AI provider is not configured",
    });
  }

  // The cost travels in a closure rather than on the interface: `AiProvider` has
  // three operations and nothing else, and the ledger still gets its number.
  let lastCostUsd: number | undefined;
  let lastHttpStatus: number | undefined;

  const provider = createHttpAiProvider({
    baseUrl,
    model,
    apiKey,
    ...(fetchImpl === undefined ? {} : { fetchImpl }),
    onCost: (costUsd) => {
      lastCostUsd = costUsd;
    },
    onHttpStatus: (status) => {
      lastHttpStatus = status;
    },
  });

  return withAiCallLedger(provider, {
    aiCalls,
    readCost: () => {
      const cost = lastCostUsd;
      lastCostUsd = undefined;
      return cost;
    },
    readHttpStatus: () => {
      const status = lastHttpStatus;
      lastHttpStatus = undefined;
      return status;
    },
    ...(onLedgerError === undefined ? {} : { onLedgerError }),
  });
}
