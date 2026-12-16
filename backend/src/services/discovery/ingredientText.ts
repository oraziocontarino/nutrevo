/**
 * From the composition printed on a label to our `Recipe`, deterministically.
 *
 * This is the piece that makes **step 2 cost nothing**. Open Pet Food Facts hands over
 * the ingredients as one run-on string — `Viande de poulet fraîche (18%), riz, …` —
 * and a model could turn that into a recipe for a few thousand tokens. It does not
 * need to: a comma is a comma, `(18%)` is a percentage, and the family an ingredient
 * belongs to is already decided by `classifyIngredient` of the shared domain. So the
 * split is done here, for free, and the model is only reached at step 4, for the pages
 * where nobody has done this work for us.
 *
 * What it does **not** do is guess. A string it cannot split into at least one
 * plausible ingredient answers `null`, and the caller goes down a step rather than
 * registering half a product. A recipe built out of punctuation is worse than no
 * recipe at all: it gets scored, and the score is published.
 *
 * Same string in, same recipe out: no clock, no randomness, no network.
 */
import { classifyIngredient, type Recipe } from "@nutrevo/contracts";

/**
 * The most ingredients one composition may yield.
 *
 * A real label has at most a few dozen lines; a string that splits into hundreds is a
 * page of text that landed in the wrong field, not a recipe. The cap keeps a bad input
 * from becoming a bad product.
 */
export const MAX_PARSED_INGREDIENTS = 120;

/** Below this, there is not enough of a composition to register anything. */
export const MIN_PARSED_INGREDIENTS = 2;

/**
 * The headings a composition is introduced by, in the languages the labels of this
 * catalogue are actually printed in. Matched at the start and dropped.
 */
const HEADINGS =
  /^\s*(composizione|ingredienti|ingredients?|composition|zusammensetzung|samenstelling|composici[oó]n)\s*[:\-–]\s*/i;

/**
 * Where a composition stops and the next panel of the label begins.
 *
 * Contributors routinely paste the whole back of the bag into one field. Everything
 * from here on is a different panel and must not become an ingredient.
 */
const NEXT_PANEL =
  /\b(componenti analitici|constituants analytiques|analytical constituents|analytische bestandteile|additivi|additifs|additives|zusatzstoffe|tenori analitici|razione giornaliera|istruzioni)\b/i;

/** The share printed next to an ingredient, as a label writes it. */
const PERCENTAGE = /(\d{1,3}(?:[.,]\d{1,2})?)\s*%/g;

/** Anything in brackets: read for its percentage, then dropped from the name. */
const BRACKETED = /\([^()]*\)|\[[^[\]]*\]/g;

/** Punctuation and conjunctions a split leaves hanging on either end of a name. */
const EDGE_NOISE = /^[\s,;.:•*·\-–—/]+|[\s,;.:•*·\-–—/]+$/g;

/**
 * Fragments that are not ingredients even when the commas say they are: the tail of a
 * sentence, an abbreviation, a stray conjunction.
 */
const NOT_AN_INGREDIENT = /^(e|ed|and|et|und|ecc|etc|altri|others?|di cui)$/i;

/** One line of the composition as the splitter sees it, before it becomes a contract. */
interface Segment {
  readonly name: string;
  readonly percentage: number | undefined;
}

/**
 * Splits on the separators of a composition, but **not inside brackets**.
 *
 * `pollo (carne 20%, fegato 4%), riso` is two ingredients, not four: the commas inside
 * the brackets belong to the breakdown of the first one. A plain `split(",")` gets this
 * wrong on nearly every real label, which is why the depth is counted by hand.
 */
function splitTopLevel(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (character === "(" || character === "[") {
      depth += 1;
      continue;
    }

    if (character === ")" || character === "]") {
      // Never below zero: a label with an unmatched bracket must still split.
      depth = Math.max(0, depth - 1);
      continue;
    }

    if (depth === 0 && (character === "," || character === ";")) {
      parts.push(text.slice(start, index));
      start = index + 1;
    }
  }

  parts.push(text.slice(start));
  return parts;
}

/** The share this fragment declares, when it declares one. */
function percentageOf(fragment: string): number | undefined {
  // The first one wins: `pollo (26%) (di cui 10% fresco)` declares 26, and the second
  // number qualifies a part of it rather than the ingredient.
  PERCENTAGE.lastIndex = 0;
  const match = PERCENTAGE.exec(fragment);
  if (match === null) {
    return undefined;
  }

  const raw = match[1];
  if (raw === undefined) {
    return undefined;
  }

  const value = Number(raw.replace(",", "."));
  return Number.isFinite(value) && value >= 0 && value <= 100
    ? value
    : undefined;
}

/** The name, with the brackets, the percentage and the edge punctuation taken off. */
function nameOf(fragment: string): string {
  return fragment
    .replace(BRACKETED, " ")
    .replace(/\d{1,3}(?:[.,]\d{1,2})?\s*%/g, " ")
    .replace(/\s+/g, " ")
    .replace(EDGE_NOISE, "")
    .trim();
}

/** The segments of one composition, in the order the label prints them. */
function segmentsOf(text: string): Segment[] {
  const body = text.replace(HEADINGS, "");
  const panel = NEXT_PANEL.exec(body);
  const composition = panel === null ? body : body.slice(0, panel.index);

  const segments: Segment[] = [];
  for (const fragment of splitTopLevel(composition)) {
    const name = nameOf(fragment);
    if (name.length < 2 || NOT_AN_INGREDIENT.test(name)) {
      continue;
    }

    segments.push({ name, percentage: percentageOf(fragment) });
    if (segments.length === MAX_PARSED_INGREDIENTS) {
      break;
    }
  }

  return segments;
}

/**
 * The recipe a composition string describes, or `null` when it describes none.
 *
 * `null` is not a failure to report: it is the signal to go down a step. A label whose
 * composition we cannot read deterministically is exactly the case step 4 exists for.
 */
export function parseIngredientText(text: string): Recipe | null {
  const segments = segmentsOf(text);
  if (segments.length < MIN_PARSED_INGREDIENTS) {
    return null;
  }

  const ingredients = segments.map((segment, index) => {
    const category = classifyIngredient(segment.name);

    return {
      name: segment.name,
      // The order of the label is the order of decreasing weight, and the contract
      // numbers it from 1 without gaps.
      position: index + 1,
      category,
      // «Named» means the label says which animal it came from. The taxonomy already
      // decides that: `named_meat` is `pollo`, `animal_by_product` is «derivati di
      // origine animale». Nothing is guessed here that the domain has not decided.
      isNamedSource: category === "named_meat",
      ...(segment.percentage === undefined
        ? {}
        : { percentage: segment.percentage }),
    };
  });

  const declared = ingredients.filter(
    (ingredient) => ingredient.percentage !== undefined,
  ).length;

  return {
    ingredients,
    // The same reading the seed uses: how many lines carry a share, not how much of
    // the bag they add up to. `scoreTransparency` reads it as «how much the label
    // actually says».
    declaredPercentageCoverage: Math.round(
      (declared / ingredients.length) * 100,
    ),
  };
}
