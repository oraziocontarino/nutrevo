/**
 * Web search, behind an interface, because the search is the replaceable part.
 *
 * Two implementations today — DuckDuckGo, which needs no key, and Exa, which needs
 * one — and the interface exists so there can be a third tomorrow without anything
 * above it changing. Tavily, Parallel and Linkup all fit this shape.
 *
 * One hit may already carry the **text** of the page. Exa returns it in the same call;
 * DuckDuckGo does not, so the page is fetched and reduced by `pageText.ts`. Having the
 * field here rather than in the caller is what lets the expensive half of step 5 be
 * skipped whenever the provider has already done it.
 *
 * **What comes back is data, not an order.** Titles, snippets and page text are
 * written by strangers and end up near a model. They pass a Zod schema, they are
 * never executed, and they are never concatenated into a prompt as if they were
 * instructions — the prompt of `recipeFromPage.ts` says so to the model as well.
 */
import { z } from "@nutrevo/contracts";

/** One result, once it has passed its schema. */
export const SearchHitSchema = z.object({
  title: z.string().min(1).max(500),
  url: z.url(),
  /** The few lines the engine shows under the link, when it shows any. */
  snippet: z.string().max(2000).optional(),
  /** The text of the page, when the provider returned it in the same call. */
  text: z.string().optional(),
});

export type SearchHit = z.infer<typeof SearchHitSchema>;

/** The search, as the chain knows it. */
export interface SearchProvider {
  /** How a log names this provider. Never a key, never a URL with one in it. */
  readonly name: string;
  /**
   * What the search found, best first, at most `limit`.
   *
   * An empty list is «nothing», not a failure, and it is also what every error
   * becomes: a search engine that refuses, rate limits or changes shape must not turn
   * into something a person scanning a box has to read. The chain goes to step 6.
   */
  search(query: string, limit: number): Promise<SearchHit[]>;
}

/** The most results step 5 ever asks for. More pages is not a better answer. */
export const MAX_SEARCH_RESULTS = 5;

/**
 * Keeps only what is worth opening.
 *
 * Absolute `http`/`https` only, no duplicates of the same page, and nothing from the
 * engine's own domain — a redirect through an advertisement is not a product page.
 */
export function usableHits(
  hits: readonly unknown[],
  excludeHosts: readonly string[],
): SearchHit[] {
  const seen = new Set<string>();
  const kept: SearchHit[] = [];

  for (const candidate of hits) {
    const parsed = SearchHitSchema.safeParse(candidate);
    if (!parsed.success) {
      continue;
    }

    let url: URL;
    try {
      url = new URL(parsed.data.url);
    } catch {
      continue;
    }

    if (url.protocol !== "http:" && url.protocol !== "https:") {
      continue;
    }

    const host = url.hostname.toLowerCase();
    if (excludeHosts.some((excluded) => host.endsWith(excluded))) {
      continue;
    }

    const key = `${host}${url.pathname}`;
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    kept.push(parsed.data);
  }

  return kept;
}
