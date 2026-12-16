/**
 * DuckDuckGo, the search that needs no key — and the three warnings that go with it.
 *
 * **1. This is not an official API.** `html.duckduckgo.com/html/` is the page a browser
 * with no JavaScript gets, scraped. It may rate limit, it may change shape overnight,
 * it may stop. So every unexpected answer here — a refusal, a body that no longer
 * matches, a markup nobody recognises — is read as **«no results»**, never as a fault
 * to show somebody: the chain goes to step 6 and the lookup ends `not_found`. The day
 * this stops working, the application keeps working.
 *
 * **2. A generic `User-Agent`, and a client that behaves.** `Nutrevo/0.1.0`, never
 * anything about whoever is scanning. A minimum gap between two calls and a ceiling on
 * how many are made: an automated client that hammers an endpoint like this one is
 * precisely why endpoints like this one get closed.
 *
 * **3. What comes back is data, not an order.** Titles and snippets are written by
 * strangers and end up a few lines away from a model. They pass their schema, they are
 * never executed, and they are never pasted into a prompt as instructions.
 *
 * If this becomes unreliable in practice, `NUTREVO_SEARCH_PROVIDER=exa` is the way out
 * and nothing above the interface changes.
 */
import {
  usableHits,
  type SearchHit,
  type SearchProvider,
} from "./searchProvider.js";

/** The no-JavaScript endpoint. The only one that answers without a key. */
export const DUCKDUCKGO_URL = "https://html.duckduckgo.com/html/";

/** How this client names itself. Generic, and about the product only. */
export const DUCKDUCKGO_USER_AGENT = "Nutrevo/0.1.0";

/** How long one search may take before it is given up on. */
export const DUCKDUCKGO_TIMEOUT_MS = 8_000;

/** The shortest gap this client leaves between two searches, in milliseconds. */
export const DUCKDUCKGO_MIN_GAP_MS = 2_000;

/** The most searches this process makes in one hour. A ceiling, not a budget. */
export const DUCKDUCKGO_HOURLY_CEILING = 120;

/** The window that ceiling is counted over, in milliseconds. */
export const DUCKDUCKGO_WINDOW_MS = 60 * 60 * 1000;

/** Their own hosts: a link back to the engine is an advertisement, not a result. */
const EXCLUDED_HOSTS = ["duckduckgo.com", "duck.com"];

/** The handful of entities that actually appear in their titles. */
const ENTITIES: Readonly<Record<string, string>> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#x27;": "'",
  "&#39;": "'",
  "&nbsp;": " ",
};

/** Text as a reader would see it: no tags, no entities, single spaces. */
export function unescapeHtml(value: string): string {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/&[a-z]+;|&#x?[0-9a-f]+;/gi, (entity) => ENTITIES[entity] ?? " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The real destination behind one of their links.
 *
 * Results come through in two shapes: the plain URL, and a redirect that carries the
 * destination in `uddg`. Anything else — an advertisement through `y.js`, a relative
 * link — is dropped by the filter in `usableHits`.
 */
export function resolveHref(href: string): string | null {
  const raw = unescapeHtml(href);
  const absolute = raw.startsWith("//") ? `https:${raw}` : raw;

  let url: URL;
  try {
    url = new URL(absolute);
  } catch {
    return null;
  }

  const redirected = url.searchParams.get("uddg");
  return redirected === null ? url.toString() : redirected;
}

/** Every anchor of a result, with its title. Markup we do not recognise yields none. */
export function parseResults(html: string): SearchHit[] {
  const anchors = html.matchAll(
    /<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g,
  );

  const hits: { title: string; url: string }[] = [];
  for (const match of anchors) {
    const href = match[1];
    const label = match[2];
    if (href === undefined || label === undefined) {
      continue;
    }

    const url = resolveHref(href);
    const title = unescapeHtml(label);
    if (url === null || title === "") {
      continue;
    }

    hits.push({ title, url });
  }

  return usableHits(hits, EXCLUDED_HOSTS);
}

/** What the provider needs. There is no key to hold. */
export interface DuckDuckGoOptions {
  /** Overridden by every test: no test of this project reaches the network. */
  readonly fetchImpl?: typeof fetch;
  readonly url?: string;
  readonly timeoutMs?: number;
  readonly minGapMs?: number;
  readonly hourlyCeiling?: number;
  readonly now?: () => number;
  readonly sleep?: (ms: number) => Promise<void>;
}

/** Builds the provider. */
export function createDuckDuckGoSearchProvider(
  options: DuckDuckGoOptions = {},
): SearchProvider {
  const call = options.fetchImpl ?? fetch;
  const url = options.url ?? DUCKDUCKGO_URL;
  const timeoutMs = options.timeoutMs ?? DUCKDUCKGO_TIMEOUT_MS;
  const minGapMs = options.minGapMs ?? DUCKDUCKGO_MIN_GAP_MS;
  const ceiling = options.hourlyCeiling ?? DUCKDUCKGO_HOURLY_CEILING;
  const clock = options.now ?? (() => Date.now());
  const sleep =
    options.sleep ??
    (async (ms: number) => {
      await new Promise<void>((resolve) => {
        setTimeout(resolve, ms);
      });
    });

  // Negative infinity and not zero: with zero the **first** call of the process
  // waits the whole gap for no reason, which a test caught. There is nothing to
  // space out until something has actually been sent.
  let lastCallAtMs = Number.NEGATIVE_INFINITY;
  let windowStartedAtMs = 0;
  let callsInWindow = 0;

  /** Whether there is room for one more search, and the gap it has to wait. */
  function admit(): number | null {
    const nowMs = clock();

    if (nowMs - windowStartedAtMs >= DUCKDUCKGO_WINDOW_MS) {
      windowStartedAtMs = nowMs;
      callsInWindow = 0;
    }

    if (callsInWindow >= ceiling) {
      return null;
    }

    callsInWindow += 1;
    return Math.max(0, minGapMs - (nowMs - lastCallAtMs));
  }

  return {
    name: "duckduckgo",

    async search(query, limit) {
      const gap = admit();
      if (gap === null) {
        return [];
      }

      if (gap > 0) {
        await sleep(gap);
      }
      lastCallAtMs = clock();

      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, timeoutMs);

      try {
        const response = await call(url, {
          method: "POST",
          headers: {
            "content-type": "application/x-www-form-urlencoded",
            accept: "text/html",
            "user-agent": DUCKDUCKGO_USER_AGENT,
          },
          body: new URLSearchParams({ q: query }).toString(),
          signal: controller.signal,
        });

        if (!response.ok) {
          // Includes being rate limited. Not a fault: nothing was found today.
          return [];
        }

        return parseResults(await response.text()).slice(0, limit);
      } catch {
        return [];
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
