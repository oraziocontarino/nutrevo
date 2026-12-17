/**
 * Exa: the search that needs a key, and the one that saves us half of step 5.
 *
 * It is here for two reasons. It is the search Cerebras documents an integration with,
 * and Cerebras is the inference provider — a search our model provider already points
 * at is easier to defend than a choice of our own. And `POST /search` with
 * `contents.text` returns **the text of each page in the same call**, which means the
 * fetch-and-reduce half of step 5 is skipped entirely: no HTML download, no tag
 * stripping, one round trip instead of two.
 *
 * Request and response shapes below are the ones in their OpenAPI specification:
 * `POST https://api.exa.ai/search`, key in the `x-api-key` header, body
 * `{query, type, numResults, contents:{text:{maxCharacters}}}`, answer
 * `{results:[{title, url, text?, …}]}`. Error bodies are `{requestId, error, tag}`
 * and are never read for anything but being an error.
 *
 * Like every other outside service in this chain: the key is written in one header and
 * nowhere else, the answer passes a Zod schema before anything looks at it, and any
 * failure is **no results** rather than something a person has to read.
 */
import { z } from "@nutrevo/contracts";
import type { CallOutcome } from "../../../repositories/index.js";
import {
  usableHits,
  type SearchHit,
  type SearchProvider,
} from "./searchProvider.js";

/** Where Exa lives. */
export const EXA_BASE_URL = "https://api.exa.ai";

/** How long one search may take before it is given up on. */
export const EXA_TIMEOUT_MS = 15_000;

/**
 * How much page text Exa is asked for, per result.
 *
 * Deliberately larger than the window the model is finally given: the crop still runs
 * on what comes back, and asking for a little more means the composition is inside it
 * even when the page puts the panel low.
 */
export const EXA_TEXT_MAX_CHARACTERS = 20_000;

/** The part of the answer we read. Everything else is dropped, not inspected. */
export const ExaResponseSchema = z.object({
  results: z
    .array(
      z.object({
        title: z.string().optional(),
        url: z.string().optional(),
        text: z.string().optional(),
      }),
    )
    .optional(),
});

/** What one call to Exa came to, for the ledger. Never the answer, never the key. */
export interface ExaCallReport {
  readonly durationMs: number;
  readonly outcome: CallOutcome;
  /** The status Exa answered, when it answered one and it was not a success. */
  readonly httpStatus?: number;
}

/** What the provider needs. The key is held here and nowhere else. */
export interface ExaSearchOptions {
  readonly apiKey: string;
  /**
   * Told how every call went, **whatever it came to**.
   *
   * Required, not optional: a search that can be built without a ledger is a search
   * somebody will one day build without one, and the credit Exa gives us is exactly
   * the thing the ledger exists to count. A failure of this callback never reaches
   * the search.
   */
  readonly onCall: (report: ExaCallReport) => Promise<void> | void;
  /** The clock, so a test can hold it still. */
  readonly now?: () => number;
  /** Overridden by every test: no test of this project reaches the network. */
  readonly fetchImpl?: typeof fetch;
  readonly baseUrl?: string;
  readonly timeoutMs?: number;
  readonly textMaxCharacters?: number;
}

/** Builds the provider. Nothing above it ever sees the key. */
export function createExaSearchProvider(
  options: ExaSearchOptions,
): SearchProvider {
  const call = options.fetchImpl ?? fetch;
  const baseUrl = (options.baseUrl ?? EXA_BASE_URL).replace(/\/+$/, "");
  const timeoutMs = options.timeoutMs ?? EXA_TIMEOUT_MS;
  const maxCharacters = options.textMaxCharacters ?? EXA_TEXT_MAX_CHARACTERS;
  const clock = options.now ?? (() => Date.now());

  return {
    name: "exa",

    async search(query, limit) {
      const startedAt = clock();
      let outcome: CallOutcome = "ok";
      let httpStatus: number | undefined;
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, timeoutMs);

      try {
        const response = await call(`${baseUrl}/search`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            accept: "application/json",
            // The one place the key is ever written.
            "x-api-key": options.apiKey,
          },
          body: JSON.stringify({
            query,
            type: "auto",
            numResults: limit,
            // The whole reason this provider is worth a key: the page text arrives
            // with the result, so step 5 never downloads and strips HTML itself.
            contents: { text: { maxCharacters: maxCharacters } },
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          // 401, 402, 429, 5xx — all of them are «nothing found» to the chain. The
          // body of their error is never read into a message of ours. The status is
          // kept for the ledger: a 402 is the provider saying the credit is over.
          outcome = "unavailable";
          httpStatus = response.status;
          return [];
        }

        let body: unknown;
        try {
          body = await response.json();
        } catch {
          outcome = "invalid_response";
          return [];
        }

        const parsed = ExaResponseSchema.safeParse(body);
        if (!parsed.success) {
          outcome = "invalid_response";
          return [];
        }

        const hits: SearchHit[] = [];
        for (const result of parsed.data.results ?? []) {
          if (result.url === undefined) {
            continue;
          }
          hits.push({
            // A result with no title is still a page worth opening; the URL stands
            // in, because the schema wants a title and the title is not load bearing.
            title: result.title ?? result.url,
            url: result.url,
            ...(result.text === undefined ? {} : { text: result.text }),
          });
        }

        return usableHits(hits, []).slice(0, limit);
      } catch {
        // A network failure, an abort, a body that is not json: no status to read.
        outcome = "failed";
        return [];
      } finally {
        clearTimeout(timer);
        try {
          await options.onCall({
            durationMs: clock() - startedAt,
            outcome,
            ...(httpStatus === undefined ? {} : { httpStatus }),
          });
        } catch {
          // The ledger is never a reason for a search to fail; the callback is the
          // one that reports its own failure.
        }
      }
    },
  };
}
