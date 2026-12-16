/**
 * From a web page to the three thousand characters that are worth paying for.
 *
 * This file is where step 5 stops being expensive, and the arithmetic is the whole
 * argument. A product page is eighty thousand characters of markup. Sent to a model as
 * it stands, that is roughly twenty thousand tokens for a question whose answer is one
 * panel on the back of a bag. Stripped of its tags it is maybe eight thousand
 * characters; cropped to the window around the words «Composizione» and «Componenti
 * analitici» it is three thousand, and the answer is still entirely inside it.
 *
 * Two rules follow from that, and both are enforced here rather than trusted to a
 * caller:
 *
 *  - **the model never sees raw HTML.** `htmlToText` runs first, always;
 *  - **if the crop finds nothing relevant, the model is not called at all.**
 *    `cropAroundKeywords` answers `null`, and a call that cannot succeed is pure cost.
 *    A page with no composition on it is a page with no composition on it.
 *
 * There is also a hard ceiling on what is sent, independent of how many windows
 * matched. A page that says «ingredienti» forty times must not turn one call into
 * forty thousand tokens.
 */

/** The most bytes a page may weigh before it is not worth downloading. */
export const MAX_PAGE_BYTES = 1_500_000;

/** How long a page has to arrive before it is given up on. */
export const PAGE_TIMEOUT_MS = 10_000;

/** How this client names itself when it opens a page. Generic, as everywhere else. */
export const PAGE_USER_AGENT = "Nutrevo/0.1.0";

/** How much text is kept before a word that matters. */
export const CROP_BEFORE_CHARS = 200;

/** How much is kept after it: the panel follows the heading, not the other way round. */
export const CROP_AFTER_CHARS = 1_300;

/**
 * The hard ceiling on what reaches the model, in characters.
 *
 * Roughly a thousand tokens of Italian. It is a ceiling and not a target: most pages
 * come in well under it, and the ones that do not are the ones it exists for.
 */
export const MAX_CROP_CHARS = 3_000;

/** What separates two windows that did not touch, so the model sees the gap. */
export const CROP_SEPARATOR = "\n…\n";

/**
 * The words a composition is announced by, in the languages these labels are printed
 * in. Matching any of them is what makes a page worth a call.
 */
export const COMPOSITION_KEYWORDS: readonly string[] = [
  "composizione",
  "ingredienti",
  "ingredients",
  "ingredient",
  "composition",
  "zusammensetzung",
  "samenstelling",
  "componenti analitici",
  "costituenti analitici",
  "analytical constituents",
  "constituants analytiques",
  "analytische bestandteile",
  "additivi",
  "additifs",
  "additives",
  "zusatzstoffe",
];

/** Elements whose contents are never prose, and must not become text. */
const DROPPED_ELEMENTS =
  /<(script|style|noscript|template|svg|head)\b[^>]*>[\s\S]*?<\/\1>/gi;

/** The entities that actually turn up in a product page. */
const ENTITIES: Readonly<Record<string, string>> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#x27;": "'",
  "&#39;": "'",
  "&nbsp;": " ",
  "&eacute;": "é",
  "&egrave;": "è",
  "&agrave;": "à",
  "&ograve;": "ò",
  "&ugrave;": "ù",
  "&deg;": "°",
};

/** One numeric entity, decoded, or a space when it is not one we can read. */
function decodeNumeric(entity: string): string {
  const hex = /^&#x([0-9a-f]+);$/i.exec(entity);
  const decimal = /^&#(\d+);$/.exec(entity);
  const code =
    hex?.[1] !== undefined
      ? Number.parseInt(hex[1], 16)
      : decimal?.[1] !== undefined
        ? Number.parseInt(decimal[1], 10)
        : Number.NaN;

  return Number.isInteger(code) && code > 0 && code <= 0x10ffff
    ? String.fromCodePoint(code)
    : " ";
}

/**
 * A page as a reader would see it: no markup, no scripts, no runs of blank lines.
 *
 * Not a parser, and it does not need to be. What is wanted is the words in the order
 * the page puts them, so the crop can find the panel: a stray angle bracket inside a
 * paragraph costs nothing here, and pulling a DOM implementation in to be exact about
 * it would be a dependency bought for no benefit.
 */
export function htmlToText(html: string): string {
  return (
    html
      .replace(DROPPED_ELEMENTS, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      // A block that ends is a line that ends: without this the heading and the panel
      // run into one word and the crop lands in the middle of it.
      .replace(/<\/(p|div|li|tr|h[1-6]|section|article|td|th|br)\s*>/gi, "\n")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]*>/g, " ")
      .replace(/&#x?[0-9a-f]+;/gi, decodeNumeric)
      .replace(/&[a-z]+;/gi, (entity) => ENTITIES[entity.toLowerCase()] ?? " ")
      .replace(/[ \t\f\v ]+/g, " ")
      .replace(/\s*\n\s*/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
  );
}

/** One stretch of text worth keeping, as a half-open range. */
interface Window {
  start: number;
  end: number;
}

/** The windows, in order, with the ones that touch merged into one. */
function mergeWindows(windows: readonly Window[]): Window[] {
  const sorted = [...windows].sort((left, right) => left.start - right.start);
  const merged: Window[] = [];

  for (const window of sorted) {
    const last = merged[merged.length - 1];
    if (last !== undefined && window.start <= last.end) {
      last.end = Math.max(last.end, window.end);
      continue;
    }
    merged.push({ ...window });
  }

  return merged;
}

/**
 * The part of a page that is about what the food is made of, or `null`.
 *
 * `null` is the signal **not to call the model**: there is no composition on this
 * page, so there is nothing a call could find. That is the single biggest saving in
 * the whole chain, because the pages a search returns are mostly not product pages.
 */
export function cropAroundKeywords(
  text: string,
  keywords: readonly string[] = COMPOSITION_KEYWORDS,
  maxChars: number = MAX_CROP_CHARS,
): string | null {
  const haystack = text.toLowerCase();
  const windows: Window[] = [];

  for (const keyword of keywords) {
    let from = 0;
    for (;;) {
      const at = haystack.indexOf(keyword, from);
      if (at === -1) {
        break;
      }

      windows.push({
        start: Math.max(0, at - CROP_BEFORE_CHARS),
        end: Math.min(text.length, at + keyword.length + CROP_AFTER_CHARS),
      });

      from = at + keyword.length;
      // One page, one word, a bounded number of windows: a page that repeats a
      // heading in every product card must not produce a hundred of them.
      if (windows.length >= 20) {
        break;
      }
    }
  }

  if (windows.length === 0) {
    return null;
  }

  const pieces: string[] = [];
  let budget = maxChars;

  for (const window of mergeWindows(windows)) {
    if (budget <= 0) {
      break;
    }
    pieces.push(
      text.slice(
        window.start,
        window.start + Math.min(budget, window.end - window.start),
      ),
    );
    budget -= window.end - window.start;
  }

  const cropped = pieces.join(CROP_SEPARATOR).trim();
  return cropped === "" ? null : cropped.slice(0, maxChars);
}

/** What the downloader needs. */
export interface FetchPageTextOptions {
  /** Overridden by every test: no test of this project reaches the network. */
  readonly fetchImpl?: typeof fetch;
  readonly timeoutMs?: number;
  readonly maxBytes?: number;
}

/**
 * The text of one page, or `null`.
 *
 * `null` for everything alike — refused, too big, not HTML, never answered. The caller
 * tries the next result; none of it is anybody's problem but ours.
 */
export async function fetchPageText(
  url: string,
  options: FetchPageTextOptions = {},
): Promise<string | null> {
  const call = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? PAGE_TIMEOUT_MS;
  const maxBytes = options.maxBytes ?? MAX_PAGE_BYTES;

  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const response = await call(url, {
      headers: {
        accept: "text/html,application/xhtml+xml",
        "user-agent": PAGE_USER_AGENT,
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      return null;
    }

    const type = response.headers.get("content-type") ?? "";
    if (type !== "" && !/text\/html|application\/xhtml/i.test(type)) {
      // A PDF, a picture, a download. Not something `htmlToText` can read.
      return null;
    }

    const declared = Number(response.headers.get("content-length") ?? "");
    if (Number.isFinite(declared) && declared > maxBytes) {
      return null;
    }

    const body = await response.text();
    // The ceiling again, for a server that declared no length. Cutting the tail of a
    // page is harmless: the composition is in the body, not in the footer.
    const text = htmlToText(body.slice(0, maxBytes));
    return text === "" ? null : text;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * ## The second gate: is this page about food for animals at all?
 *
 * `cropAroundKeywords` answers «there is a composition panel here». That is not the
 * same question as «this is pet food», and the difference is where the money and the
 * lies both live. A page of biscuits has a perfect ingredient list; a tin of tuna has
 * a better one than most kibble. Sent to the model they come back as a `NewProduct`
 * with `species: "dog"` on it, because the extraction schema makes `species`
 * mandatory and so the model has no way to say «this is not for a dog».
 *
 * The cheapest place to stop that is here, before the call: a page that carries no
 * trace of animal feed cannot produce a legitimate product, so the call is pure cost.
 *
 * ### Why two proofs, and not one
 *
 * `gatto` turns up on a page of food for people by accident — a brand, a street, a
 * recipe name — and a gate that fires on one coincidence refuses nothing while
 * pretending to. So a family of words is counted **once**, and a page needs either
 * one strong proof or two independent weak ones. The strong ones are the words that
 * only an animal feed label prints: `mangime` and `alimento completo` are reserved by
 * the labelling rules, `componenti analitici` is the name of a panel that no food for
 * people carries, `crocchette` and `kibble` mean nothing outside it.
 */

/** A family of words, counted once however many of its members appear. */
interface EvidenceFamily {
  readonly key: string;
  /** Strong families carry the verdict alone; weak ones need company. */
  readonly points: number;
  readonly pattern: RegExp;
}

/** How much evidence a page needs before the model is worth calling. */
export const PET_FOOD_PAGE_THRESHOLD = 2;

/**
 * The families, in both languages these labels are printed in.
 *
 * Each pattern is anchored on word boundaries, because the substring versions are all
 * traps: `cat` is inside `catalogo` and `delicato`, `cane` inside `canestro`, `pet`
 * inside `petto di pollo` — which is on precisely the pages this gate exists to stop.
 */
export const PET_FOOD_PAGE_FAMILIES: readonly EvidenceFamily[] = [
  // Strong: the words a feed label is legally obliged to, or only ever, print.
  {
    key: "feed_noun",
    points: 2,
    pattern:
      /\b(mangimi?|crocchett[ae]|kibble|pet ?food|alimento (completo|complementare)|complete (pet )?food|complementary (pet )?food)\b/u,
  },
  {
    key: "analytical_panel",
    points: 2,
    pattern:
      /\b(componenti analitici|costituenti analitici|analytical constituents|constituants analytiques|analytische bestandteile)\b/u,
  },
  // Weak: true of a feed page, and true by accident of a page about anything.
  {
    key: "dog",
    points: 1,
    pattern: /\b(cane|cani|cagnolin[oi]|cuccioli?|dogs?|pupp(y|ies)|canine)\b/u,
  },
  {
    key: "cat",
    points: 1,
    pattern: /\b(gatt[oi]|gattin[oi]|mici[oi]?|cats?|kittens?|felin[oe])\b/u,
  },
  {
    key: "pets",
    points: 1,
    pattern: /\b(animali domestici|per animali|veterinari[oa]|veterinary)\b/u,
  },
  {
    key: "feed_habits",
    points: 1,
    pattern:
      /\b(senza cereali|grain[- ]free|monoproteico|razione giornaliera|daily ration|sterilizzat[oi])\b/u,
  },
];

/** What the gate found, so the log can say what it refused and why. */
export interface PetFoodPageEvidence {
  readonly looksLikePetFood: boolean;
  readonly score: number;
  /** The families that matched, each once, in the order they are declared. */
  readonly matched: readonly string[];
}

/**
 * Whether a page carries enough evidence of animal feed to be worth one call.
 *
 * Read on the **whole** text of the page and not only on the crop, deliberately. The
 * crop is 200 characters before a heading and 1300 after it, and the word that says
 * what the product is for is as often in the title, the breadcrumb or the first
 * paragraph as it is in the panel. Reading the whole page lets fewer real feeds be
 * refused, which is the error that costs the most, and the two-proof threshold is
 * what keeps the page of biscuits out all the same.
 */
export function petFoodPageEvidence(text: string): PetFoodPageEvidence {
  const haystack = text.toLowerCase();
  const matched: string[] = [];
  let score = 0;

  for (const family of PET_FOOD_PAGE_FAMILIES) {
    if (family.pattern.test(haystack)) {
      matched.push(family.key);
      score += family.points;
    }
  }

  return {
    looksLikePetFood: score >= PET_FOOD_PAGE_THRESHOLD,
    score,
    matched,
  };
}
