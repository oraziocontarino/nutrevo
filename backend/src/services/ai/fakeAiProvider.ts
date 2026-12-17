/**
 * The provider that needs no key, and the one development and the tests run on.
 *
 * `NUTREVO_AI_PROVIDER=fake` is what development and the tests run on, so the whole
 * project works before anybody buys a licence, and buying one later changes a variable
 * and not a line of code. It is **not** the default: a catalogue of invented boxes must
 * never be what answers somebody who scanned a real one — that is `none`.
 *
 * It is **deterministic**: the same question gives the same answer, always. No clock,
 * no randomness, no counter — a fake that drifts turns a failing test into a coin toss.
 *
 * It can produce every outcome the lookup has to handle, and the queries that trigger
 * them are exported as constants, so a test imports one instead of copying a string:
 *
 *  - an exact hit, which resolves;
 *  - three similar products, which asks the user;
 *  - nothing at all (`FAKE_NOT_FOUND_QUERY`);
 *  - a provider that cannot be reached (`FAKE_UNAVAILABLE_QUERY`);
 *  - an answer that does not pass its own schema (`FAKE_INVALID_ANSWER_QUERY`), which
 *    is thrown away as `ai_invalid_response` — the fake runs its output through the
 *    very same gate the real provider does, so that path is genuinely exercised.
 */
import {
  classifyIngredient,
  isNamedSourceCategory,
  type Product,
  type ProductCandidate,
  type ScoreResult,
} from "@nutrevo/contracts";
import { AppError } from "../../plugins/errorHandler.js";
import {
  AiExtractionSchema,
  AiRationaleResponseSchema,
  AiSearchResponseSchema,
  parseAiAnswer,
  toCandidates,
  type AiCandidate,
  type AiExtraction,
  type AiProvider,
  type AiSearchQuery,
} from "./aiProvider.js";

/** The instant every source of the fake catalogue was «read» at. Fixed, on purpose. */
export const FAKE_RETRIEVED_AT = "2026-03-14T08:00:00.000Z";

/** A search that finds nothing. */
export const FAKE_NOT_FOUND_QUERY = "prodotto introvabile";

/** A search the provider cannot answer at all. */
export const FAKE_UNAVAILABLE_QUERY = "fornitore non raggiungibile";

/** A search whose extraction comes back malformed, asked by name. */
export const FAKE_INVALID_ANSWER_QUERY = "Marca Dubbia Qualcosa";

/**
 * The same entry, asked by its barcode.
 *
 * It exists because a **name** no longer reaches an extraction at all, however
 * completely it names the candidate: only a barcode identifies a product, and
 * everything else is a proposal the person is shown first
 * (`services/catalogueSearch.ts`). So a test about what happens *after* the
 * extraction has to come in through the code.
 */
export const FAKE_INVALID_ANSWER_BARCODE = "8099999999992";

/** Above this confidence, and alone, a candidate is an exact hit. */
export const FAKE_EXACT_CONFIDENCE = 0.95;

/** One product of the small local catalogue the fake answers from. */
interface FakeEntry {
  /** The words that reach this entry. Matched as «the query contains one of these». */
  readonly triggers: readonly string[];
  readonly barcode: string;
  readonly candidate: AiCandidate;
  /** What `extractRecipe` answers. `null` means «answer something malformed». */
  readonly extraction: AiExtraction | null;
}

/** One line of a label, with its family read off the name by the shared domain. */
function line(
  name: string,
  position: number,
  options: { percentage?: number; isNamedSource?: boolean } = {},
): AiExtraction["recipe"]["ingredients"][number] {
  const category = classifyIngredient(name);

  return {
    name,
    position,
    category,
    isNamedSource: options.isNamedSource ?? isNamedSourceCategory(category),
    ...(options.percentage === undefined
      ? {}
      : { percentage: options.percentage }),
  };
}

/** A source reference, as the fake quotes one. */
function source(url: string, title: string) {
  return {
    url,
    title,
    retrievedAt: FAKE_RETRIEVED_AT,
    kind: "manufacturer" as const,
  };
}

/** The catalogue. Small on purpose: it exists to make the four paths reachable. */
const CATALOGUE: readonly FakeEntry[] = [
  {
    triggers: ["buona crocchetta", "adult chicken", "pollo e riso"],
    barcode: "8012345678907",
    candidate: {
      brand: "Buona Crocchetta",
      name: "Adult Chicken & Rice",
      species: "dog",
      form: "dry",
      sourceUrl: "https://example.com/buona-crocchetta/adult-chicken",
      confidence: FAKE_EXACT_CONFIDENCE,
      matchReason: "Brand and name match the search word for word",
    },
    extraction: {
      brand: "Buona Crocchetta",
      name: "Adult Chicken & Rice",
      species: "dog",
      form: "dry",
      lifeStage: "adult",
      category: "dry_complete",
      barcode: "8012345678907",
      recipe: {
        ingredients: [
          line("Carne fresca di pollo", 1, { percentage: 32 }),
          line("Farina di pollo", 2, { percentage: 18, isNamedSource: true }),
          line("Riso integrale", 3, { percentage: 15 }),
          line("Grasso di pollo", 4, { isNamedSource: true }),
          line("Polpa di barbabietola", 5),
          line("Vitamine e minerali", 6),
        ],
        declaredPercentageCoverage: 65,
      },
      analyticalConstituents: {
        basis: "per_100g",
        protein: 28,
        fat: 15,
        fibre: 2.5,
        ash: 7,
        moisture: 8,
        energyKcalPer100g: 372,
      },
      sources: [
        source(
          "https://example.com/buona-crocchetta/adult-chicken",
          "Adult Chicken & Rice — composizione",
        ),
      ],
    },
  },
  {
    triggers: ["casa felina", "sterilised tonno"],
    barcode: "8034567890134",
    candidate: {
      brand: "Casa Felina",
      name: "Sterilised Tonno",
      species: "cat",
      form: "dry",
      sourceUrl: "https://example.com/casa-felina/sterilised-tonno",
      confidence: FAKE_EXACT_CONFIDENCE,
      matchReason: "Brand and name match the search word for word",
    },
    extraction: {
      brand: "Casa Felina",
      name: "Sterilised Tonno",
      species: "cat",
      form: "dry",
      lifeStage: "adult",
      category: "dry_complete",
      barcode: "8034567890134",
      recipe: {
        ingredients: [
          line("Tonno", 1, { percentage: 30 }),
          line("Carni e derivati", 2),
          line("Mais", 3),
          line("Vitamine e minerali", 4),
        ],
        declaredPercentageCoverage: 30,
      },
      analyticalConstituents: {
        basis: "per_100g",
        protein: 31,
        fat: 11,
        fibre: 3,
        ash: 8,
        moisture: 8,
        energyKcalPer100g: 355,
      },
      sources: [
        source(
          "https://example.com/casa-felina/sterilised-tonno",
          "Sterilised Tonno — composizione",
        ),
      ],
    },
  },
  {
    triggers: [FAKE_INVALID_ANSWER_QUERY.toLowerCase()],
    barcode: "8099999999992",
    candidate: {
      brand: "Marca Dubbia",
      name: "Qualcosa",
      sourceUrl: "https://example.com/marca-dubbia/qualcosa",
      confidence: FAKE_EXACT_CONFIDENCE,
      matchReason: "Looks like the right one, and reads back as nonsense",
    },
    // Null means the extraction comes back malformed: the gate throws it away.
    extraction: null,
  },
];

/** The three products the fake proposes when it is not sure. */
const SIMILAR: readonly AiCandidate[] = [
  {
    brand: "Valle Verde",
    name: "Senior Salmone 12 kg",
    species: "dog",
    form: "dry",
    sourceUrl: "https://example.com/valle-verde/senior-salmone-12",
    confidence: 0.62,
    matchReason: "Same brand, the pack size is the only difference",
  },
  {
    brand: "Valle Verde",
    name: "Senior Salmone 3 kg",
    species: "dog",
    form: "dry",
    sourceUrl: "https://example.com/valle-verde/senior-salmone-3",
    confidence: 0.58,
    matchReason: "Same recipe in a smaller pack",
  },
  {
    brand: "Valle Verde",
    name: "Adult Salmone 12 kg",
    species: "dog",
    form: "dry",
    sourceUrl: "https://example.com/valle-verde/adult-salmone-12",
    confidence: 0.51,
    matchReason: "Same brand and fish, another life stage",
  },
];

/** The extraction of a candidate the fake has no catalogue entry for. */
function genericExtraction(candidate: ProductCandidate): AiExtraction {
  return {
    brand: candidate.brand,
    name: candidate.name,
    species: candidate.species ?? "dog",
    form: candidate.form ?? "dry",
    lifeStage: "adult",
    category: "dry_complete",
    recipe: {
      ingredients: [
        line("Salmone fresco", 1, { percentage: 26 }),
        line("Riso", 2, { percentage: 20 }),
        line("Olio di pesce", 3, { isNamedSource: true }),
        line("Vitamine e minerali", 4),
      ],
      declaredPercentageCoverage: 46,
    },
    analyticalConstituents: {
      basis: "per_100g",
      protein: 26,
      fat: 14,
      fibre: 2,
      ash: 7,
      moisture: 9,
      energyKcalPer100g: 360,
    },
    sources: [source(candidate.sourceUrl, `${candidate.name} — composizione`)],
  };
}

/** The query as it is matched: lower case, with the spacing squeezed. */
function normalise(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

/** The entry a query reaches, or `null`. */
function entryFor(query: AiSearchQuery): FakeEntry | null {
  if (query.barcode !== undefined) {
    const byBarcode = CATALOGUE.find(
      (entry) => entry.barcode === query.barcode,
    );
    if (byBarcode !== undefined) {
      return byBarcode;
    }
  }

  if (query.query === undefined) {
    return null;
  }

  const text = normalise(query.query);
  return (
    CATALOGUE.find((entry) =>
      entry.triggers.some((trigger) => text.includes(trigger)),
    ) ?? null
  );
}

/** Builds the provider. It takes nothing: there is nothing to configure. */
export function createFakeAiProvider(): AiProvider {
  /** The catalogue entry a candidate came from, matched on its source. */
  function entryOfCandidate(candidate: ProductCandidate): FakeEntry | null {
    return (
      CATALOGUE.find(
        (entry) => entry.candidate.sourceUrl === candidate.sourceUrl,
      ) ?? null
    );
  }

  return {
    name: "fake",
    model: "fake-catalogue",
    // It stands in for an AI, sentence included, so that is what it credits.
    rationaleSource: "ai",

    async searchProduct(query) {
      const text = query.query === undefined ? "" : normalise(query.query);

      if (text.includes(FAKE_UNAVAILABLE_QUERY)) {
        throw new AppError("ai_unavailable", {
          detail: "The AI provider did not answer",
        });
      }

      if (text.includes(FAKE_NOT_FOUND_QUERY)) {
        return [];
      }

      const entry = entryFor(query);
      const found: AiCandidate[] =
        entry === null ? [...SIMILAR] : [entry.candidate];

      // Its own answer goes through the gate too: the fake must not be able to
      // produce something the real provider could not.
      const answer = parseAiAnswer(AiSearchResponseSchema, "searchProduct", {
        candidates: found,
      });

      return toCandidates(answer.candidates);
    },

    async extractRecipe(candidate) {
      const entry = entryOfCandidate(candidate);
      const answer =
        entry === null
          ? genericExtraction(candidate)
          : // `null` is the malformed answer: it does not pass the schema, and the
            // gate turns it into `ai_invalid_response`.
            entry.extraction;

      return parseAiAnswer(AiExtractionSchema, "extractRecipe", answer);
    },

    async writeRationale(product, scoreResult) {
      const answer = parseAiAnswer(
        AiRationaleResponseSchema,
        "writeRationale",
        { rationale: fakeRationale(product, scoreResult) },
      );

      return answer.rationale;
    },
  };
}

/** A sentence built from the score, never one that invents a number of its own. */
function fakeRationale(
  product: Pick<Product, "brand" | "name" | "species" | "form">,
  scoreResult: ScoreResult,
): string {
  const strongest = [...scoreResult.criteria].sort(
    (left, right) => right.score - left.score,
  )[0];

  return (
    `${product.brand} ${product.name} ottiene ${String(scoreResult.overallScore)}/100 ` +
    `(${scoreResult.grade}). Il criterio migliore è ${strongest?.criterion ?? "nessuno"}.`
  );
}
