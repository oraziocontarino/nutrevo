/**
 * What a text search over the catalogue is allowed to conclude.
 *
 * **The rule, and it is the line that decides whether we lie or ask:** a search by
 * free text resolves on its own in exactly one case — the catalogue has **one**
 * product that matches, *and* the text names that product's brand **and** its name,
 * every word of both. In every other case the person is asked, with at most three
 * candidates and the «none of these» that the contract already carries.
 *
 * «Names it in full» is a comparison, not a score: both sides are normalised (lower
 * case, accents and punctuation gone, words split) and every word of
 * `brand + name` must be among the words of the text. Extra words in the text
 * (a pack size, «croccantini») do not matter; a missing word does. «Acme» alone is
 * not «Acme Manzo Adult», however few products carry that brand: the person left out
 * the part that says which one, and guessing it is how a wrong product ends up with
 * a grade next to it. **The same function decides for the AI's candidates**
 * (`lookupService`): a confidence declared by the proposer is an opinion, not a check.
 * When in doubt, ask — three names to somebody who wanted one is
 * an annoyance, the wrong product served as the answer is damage.
 */
import type { Product, ProductCandidate } from "@nutrevo/contracts";

/** The most candidates the contract ever proposes. */
export const MAX_CANDIDATES = 3;

/** Prefix of a candidate that is a product we already have, not a page the AI read. */
const CATALOGUE_PREFIX = "catalogue:";

/** Lower case, no accents, no punctuation: the words of a text. */
export function wordsOf(text: string): string[] {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== "");
}

/** Anything with a brand and a name: a stored product or a candidate of the AI. */
export interface Named {
  readonly brand: string;
  readonly name: string;
}

/** The share of a product's own words (brand and name) that the text contains. */
export function coverage(query: string, product: Named): number {
  const typed = new Set(wordsOf(query));
  const own = [...new Set(wordsOf(`${product.brand} ${product.name}`))];
  if (own.length === 0) {
    return 0;
  }
  return own.filter((word) => typed.has(word)).length / own.length;
}

/** Whether the text names this product's brand and name, every word of both. */
export function namesInFull(query: string, product: Named): boolean {
  return coverage(query, product) === 1;
}

/**
 * Whether the search is answered by the product itself: one match in the whole
 * catalogue, named in full. `total` is the count of matches, not of this page.
 */
export function isUnequivocal(
  query: string,
  matches: readonly Product[],
  total: number,
): boolean {
  const only = matches[0];
  return (
    total === 1 &&
    matches.length === 1 &&
    only !== undefined &&
    namesInFull(query, only)
  );
}

/**
 * The best candidates, at most three. `matches` arrive best first by the text index,
 * and the sort here is stable, so that order breaks a tie in coverage.
 */
export function bestMatches(
  query: string,
  matches: readonly Product[],
): Product[] {
  return matches
    .map((product, position) => ({
      product,
      position,
      score: coverage(query, product),
    }))
    .sort((a, b) => b.score - a.score || a.position - b.position)
    .slice(0, MAX_CANDIDATES)
    .map((entry) => entry.product);
}

/** A product of the catalogue, presented as the candidate it is. */
export function candidateOf(query: string, product: Product): ProductCandidate {
  return {
    candidateId: `${CATALOGUE_PREFIX}${product.id}`,
    brand: product.brand,
    name: product.name,
    species: product.species,
    form: product.form,
    sourceUrl: product.sources[0]?.url ?? `nutrevo://catalogue/${product.id}`,
    confidence: coverage(query, product),
    matchReason: "Already in our catalogue",
  };
}

/** The product a candidate points at, when it is one of the catalogue's. */
export function catalogueProductId(candidateId: string): string | null {
  return candidateId.startsWith(CATALOGUE_PREFIX)
    ? candidateId.slice(CATALOGUE_PREFIX.length)
    : null;
}
