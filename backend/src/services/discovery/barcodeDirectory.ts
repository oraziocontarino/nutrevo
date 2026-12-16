/**
 * Step 4 — from a barcode to a brand and a name, so step 5 has something to search.
 *
 * Step 5 as it would be without this one has a defect that is easy to miss on paper:
 * **it searches thirteen bare digits.** A search engine given a number finds little,
 * and what it finds is usually a price aggregator rather than the page of whoever made
 * the food. The same search given «Monge Adult Chicken 400 g» finds the label. That is
 * the whole job of this step: it does not register anything, it writes the query.
 *
 * **UPCitemdb**, free tier, no key, no account. It gives a title, a brand, sometimes a
 * picture — and never the ingredients, which is why it cannot stand in for step 3.
 *
 * **Why not the directories that cover more.** Barcode Lookup and Go-UPC have far
 * better coverage, and both are excluded — for their licence, not for their price.
 * They forbid redistributing the data and require the cache to be deleted when the
 * subscription ends; we write products into `nv_products` and serve them, which is
 * exactly what that forbids. Adding one «because it covers more» would put the project
 * in breach, so the reason is written here rather than left to be rediscovered.
 *
 * **And why nothing of UPCitemdb is stored either.** Their terms grant a licence «for
 * Customer's operations» and say nothing at all about caching, retention or
 * redistribution, and nothing about what happens to stored data when the agreement
 * ends. That silence is not permission. So the brand and the name they return are used
 * to build a query and are **never written into `nv_products`**: a product registered
 * at step 5 takes its brand and its name from the page the model actually read, and
 * cites that page. Their answer is cached — briefly, to respect their rate limit — and
 * that is all it is ever used for. If the ambiguity is ever resolved in writing, this
 * paragraph is the one to revisit.
 *
 * Rate limits, measured against their own documentation: about a hundred lookups a day
 * and six a minute, counted per IP address for the free tier, `429` past that. A `429`
 * is **not a failure**: the chain carries on without a name, exactly as if the
 * directory were switched off.
 */
import { z } from "@nutrevo/contracts";

/** Where the directory lives. No key: the trial endpoint needs no account. */
export const UPCITEMDB_BASE_URL = "https://api.upcitemdb.com/prod/trial";

/** How this client names itself. Generic, and about the product only. */
export const BARCODE_DIRECTORY_USER_AGENT = "Nutrevo/0.1.0";

/** How long one lookup may take before it is given up on. */
export const BARCODE_DIRECTORY_TIMEOUT_MS = 5_000;

/**
 * The shortest gap this client leaves between two calls, in milliseconds.
 *
 * Their burst allowance is about six lookups a minute. A second between calls stays
 * well inside it, and it is the cheap half of being a good guest: the cache in front
 * of this step is what really protects the daily budget, but an automated client that
 * hammers is the reason endpoints like this one get closed.
 */
export const BARCODE_DIRECTORY_MIN_GAP_MS = 1_000;

/**
 * The most calls this process makes in one run of the clock below.
 *
 * A ceiling rather than an exact budget: the free tier is counted per address and
 * shared with anything else on this machine, so the honest thing is to stay clearly
 * under it rather than to pretend to count it precisely.
 */
export const BARCODE_DIRECTORY_DAILY_CEILING = 80;

/** The window that ceiling is counted over, in milliseconds. */
export const BARCODE_DIRECTORY_WINDOW_MS = 24 * 60 * 60 * 1000;

/** What a name is, once it has passed its schema. */
export const BarcodeNameSchema = z.object({
  brand: z.string().min(1).max(120),
  name: z.string().min(1).max(300),
});

export type BarcodeName = z.infer<typeof BarcodeNameSchema>;

/**
 * The part of their answer we read.
 *
 * `code` is their own status word (`OK`, `INVALID_UPC`, `EXCEEDED`…), not an HTTP
 * status. Everything else of the item is dropped by the schema rather than inspected:
 * the answer is data, and we read the two fields we asked for.
 */
export const UpcItemDbResponseSchema = z.object({
  code: z.string().optional(),
  total: z.number().optional(),
  items: z
    .array(
      z.object({
        title: z.string().optional(),
        brand: z.string().optional(),
      }),
    )
    .optional(),
});

/** Step 4, as the chain uses it. */
export interface BarcodeDirectory {
  /** How a log names this directory. */
  readonly name: string;
  /**
   * The brand and the name this barcode is sold under, or `null`.
   *
   * `null` covers «switched off», «they do not know it», «rate limited» and «the
   * answer did not parse» alike, because the chain does the same thing in all four:
   * it searches the number instead of a name. A worse search, not a broken one.
   */
  byBarcode(barcode: string): Promise<BarcodeName | null>;
}

/** The directory that is switched off, and is the default. */
export function createNoBarcodeDirectory(): BarcodeDirectory {
  return {
    name: "none",
    async byBarcode() {
      return null;
    },
  };
}

/** What the UPCitemdb client needs. */
export interface UpcItemDbOptions {
  /** Overridden by every test: no test of this project reaches the network. */
  readonly fetchImpl?: typeof fetch;
  readonly baseUrl?: string;
  readonly timeoutMs?: number;
  readonly minGapMs?: number;
  readonly dailyCeiling?: number;
  /** The clock, so the rate limiter can be proved without waiting. */
  readonly now?: () => number;
  /** Waits. Replaced by a test, so nothing sleeps for real. */
  readonly sleep?: (ms: number) => Promise<void>;
}

/**
 * The title, with the brand taken off the front when it is repeated there.
 *
 * Their titles usually read «Orijen Cat And Kitten Food, 5.4 Kg», brand included. A
 * query that says the brand twice is a worse query, so it is said once.
 */
export function splitTitle(
  title: string,
  brand: string,
): { brand: string; name: string } | null {
  const cleanBrand = brand.trim();
  const cleanTitle = title.trim();
  if (cleanBrand === "" || cleanTitle === "") {
    return null;
  }

  const lowerTitle = cleanTitle.toLowerCase();
  const lowerBrand = cleanBrand.toLowerCase();
  const name = lowerTitle.startsWith(lowerBrand)
    ? cleanTitle
        .slice(cleanBrand.length)
        .replace(/^[\s,:\-–—]+/, "")
        .trim()
    : cleanTitle;

  return {
    brand: cleanBrand,
    // A title that was nothing but the brand leaves no name: the brand stands in for
    // both rather than the whole thing being thrown away.
    name: name === "" ? cleanBrand : name,
  };
}

/** The name an answer describes, or `null` when it describes none. */
export function toBarcodeName(payload: unknown): BarcodeName | null {
  const parsed = UpcItemDbResponseSchema.safeParse(payload);
  if (!parsed.success || parsed.data.code !== "OK") {
    return null;
  }

  for (const item of parsed.data.items ?? []) {
    if (item.title === undefined || item.brand === undefined) {
      continue;
    }

    const split = splitTitle(item.title, item.brand);
    if (split === null) {
      continue;
    }

    const name = BarcodeNameSchema.safeParse(split);
    if (name.success) {
      return name.data;
    }
  }

  return null;
}

/** Builds the UPCitemdb directory. */
export function createUpcItemDbDirectory(
  options: UpcItemDbOptions = {},
): BarcodeDirectory {
  const call = options.fetchImpl ?? fetch;
  const baseUrl = (options.baseUrl ?? UPCITEMDB_BASE_URL).replace(/\/+$/, "");
  const timeoutMs = options.timeoutMs ?? BARCODE_DIRECTORY_TIMEOUT_MS;
  const minGapMs = options.minGapMs ?? BARCODE_DIRECTORY_MIN_GAP_MS;
  const ceiling = options.dailyCeiling ?? BARCODE_DIRECTORY_DAILY_CEILING;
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

  /** Whether there is room for one more call, and the gap it has to wait. */
  function admit(): number | null {
    const nowMs = clock();

    if (nowMs - windowStartedAtMs >= BARCODE_DIRECTORY_WINDOW_MS) {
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
    name: "upcitemdb",

    async byBarcode(barcode) {
      const gap = admit();
      if (gap === null) {
        // The budget for the day is spent. Not an error: the chain searches the
        // number, which is what it did before this step existed.
        return null;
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
        const response = await call(
          `${baseUrl}/lookup?upc=${encodeURIComponent(barcode)}`,
          {
            headers: {
              accept: "application/json",
              "user-agent": BARCODE_DIRECTORY_USER_AGENT,
            },
            signal: controller.signal,
          },
        );

        // A `429` lands here with everything else, which is the point: being rate
        // limited is a normal day, not an incident.
        if (!response.ok) {
          return null;
        }

        return toBarcodeName(await response.json());
      } catch {
        return null;
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
