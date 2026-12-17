/**
 * What an identification is worth, and therefore whether we may act on it alone.
 *
 * **The rule, and it is the line that decides whether we lie or ask:**
 *
 * | da dove viene | quanto vale |
 * |---|---|
 * | **codice a barre** | è *quel* prodotto. Nessuna conferma |
 * | OCR, foto, testo, nome scritto | è una **proposta**. Si chiede sempre |
 *
 * A barcode is printed on the tin in somebody's hand and means one product in the
 * world. Everything else is words about a tin: a name typed, a photograph, a
 * reading taken off the front by an optical recogniser. Words can name a product
 * perfectly and still be about a different one — there is a single catalogue
 * behind a search and several hundred thousand tins on the shelves, so «the only
 * one we have that is called this» is a fact about us, not about the tin.
 *
 * This file used to stop one step short of that. It let a text search resolve on
 * its own when the catalogue held **one** product and the text named its brand and
 * its name in full, every word of both — which was a real improvement on «serve
 * the first match», and still the wrong side of the line. The rule is now the
 * simple one, and simple is what makes it hold: only a barcode resolves.
 *
 * What is left when a text does not resolve is not a dead end. It is `candidates`,
 * which the contract already carries, with at most three products and the «non è
 * tra questi» that reopens the search. Three names to somebody who wanted one is
 * an annoyance; the wrong product served as the answer, with a grade beside it, is
 * damage — and damage nobody rechecks, because an answer looks like an answer.
 *
 * `coverage` survives all of this and is still what orders the candidates: knowing
 * which of three proposals is closest is useful precisely because none of them is
 * being served unasked.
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

/** How a lookup says what it is looking for. */
export interface Asked {
  readonly barcode?: string | undefined;
  readonly query?: string | undefined;
}

/**
 * Where the identification came from, which is the only thing that decides
 * whether it may stand without being confirmed. See the note at the top.
 */
export type Provenance = "barcode" | "proposal";

/**
 * A code and nothing else is a certainty. A code **with** words is not.
 *
 * The second half of that surprises people, so it is worth the line. A request
 * carrying both is `retryWithName`: the camera read a code nobody could resolve,
 * and the person typed the name off the box so the search could work. The code is
 * then what the product will be **filed under**, which is a different job from
 * saying which product this is — and which product this is came from the words.
 * So it is asked, and the code follows the answer.
 */
export function provenanceOf(request: Asked): Provenance {
  return request.barcode !== undefined && request.query === undefined
    ? "barcode"
    : "proposal";
}

/**
 * Whether this identification may be acted on without asking the person.
 *
 * The **one** place the rule is written. Both the catalogue path and the chain
 * behind the AI consult it, because two copies of a rule of this kind agree right
 * up until somebody relaxes one of them.
 */
export function isCertain(request: Asked): boolean {
  return provenanceOf(request) === "barcode";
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
