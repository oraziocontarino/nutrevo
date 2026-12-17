/**
 * The smallest objects of the contract that are still valid objects of the contract.
 *
 * Built with the Zod schemas in mind and kept deliberately dull: a fixture that
 * carries a surprising number is a fixture that will be blamed for a failure it did
 * not cause. The one exception is `aCriterionScore`, whose whole point is to let a
 * test hand over a strange scale.
 */
import { SCORE_CRITERIA } from "@nutrevo/contracts";
import type {
  CriterionScale,
  CriterionScore,
  Evaluation,
  Pet,
  Product,
  ProductCandidate,
  ScoreCriterion,
} from "@nutrevo/contracts";
import { ingredientLine } from "../admin/productEdit.js";

/** Which half of the sheet each criterion goes in, as `scoring.ts` decides. */
const DIRECTIONS: Readonly<Record<ScoreCriterion, "positive" | "negative">> = {
  ingredientQuality: "positive",
  proteinSource: "positive",
  transparency: "positive",
  nutritionalAdequacy: "positive",
  carbohydrateLoad: "negative",
  additives: "negative",
  energyDensity: "negative",
};

const LABEL_KEYS = {
  ingredientQuality: "ingredientQuality.good",
  proteinSource: "proteinSource.named",
  transparency: "transparency.detailed",
  nutritionalAdequacy: "nutritionalAdequacy.complete",
  carbohydrateLoad: "carbohydrateLoad.low",
  additives: "additives.none",
  energyDensity: "energyDensity.balanced",
} as const satisfies Record<ScoreCriterion, CriterionScore["labelKey"]>;

const WEIGHTS: Readonly<Record<ScoreCriterion, number>> = {
  ingredientQuality: 0.25,
  proteinSource: 0.1875,
  transparency: 0.125,
  nutritionalAdequacy: 0.125,
  carbohydrateLoad: 0.125,
  additives: 0.125,
  energyDensity: 0.0625,
};

export function aCriterionScore(
  criterion: ScoreCriterion,
  overrides: Partial<CriterionScore> = {},
): CriterionScore {
  return {
    criterion,
    direction: DIRECTIONS[criterion],
    level: "good",
    score: 70,
    weight: WEIGHTS[criterion],
    measured: { value: 9, unit: "percent" },
    scale: {
      min: 0,
      max: 100,
      openEnded: false,
      bands: [
        { from: 0, to: 40, level: "bad" },
        { from: 40, to: 70, level: "moderate" },
        { from: 70, to: 100, level: "good" },
      ],
    },
    labelKey: LABEL_KEYS[criterion],
    findings: [],
    ...overrides,
  };
}

/** An axis no threshold written by hand would ever produce. */
export const anOddScale: CriterionScale = {
  min: -40,
  max: 817,
  openEnded: true,
  bands: [
    { from: -40, to: 3.5, level: "good" },
    { from: 3.5, to: 611, level: "bad" },
    { from: 611, to: null, level: "moderate" },
  ],
};

export function anEvaluation(overrides: Partial<Evaluation> = {}): Evaluation {
  return {
    id: "6710f2b1c8a4e2b9d1f0a3c1",
    productId: "6710f2b1c8a4e2b9d1f0a3c2",
    version: 1,
    overallScore: 70,
    grade: "B",
    band: "good",
    criteria: SCORE_CRITERIA.map((criterion) => aCriterionScore(criterion)),
    additives: [],
    flags: [],
    rationale: "A dull but complete recipe.",
    rationaleSource: "ai",
    scoringVersion: "1.0.0",
    createdAt: "2026-03-14T08:00:00.000Z",
    ...overrides,
  };
}

export function aCandidate(
  candidateId: string,
  overrides: Partial<ProductCandidate> = {},
): ProductCandidate {
  return {
    candidateId,
    brand: "Buona Crocchetta",
    name: "Adult Chicken & Rice 12 kg",
    sourceUrl: "https://example.test/buona-crocchetta",
    confidence: 0.82,
    matchReason: "Same brand, the pack size differs",
    ...overrides,
  };
}

/**
 * A product the scoring engine can actually judge.
 *
 * Deliberately a real recipe rather than one ingredient: the tests of the
 * administration form change an ingredient and check that the grade moves, and
 * a recipe of one makes every criterion degenerate.
 */
export function aProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: "6710f2b1c8a4e2b9d1f0a3c2",
    brand: "Buona Crocchetta",
    name: "Adult Chicken & Rice 12 kg",
    species: "dog",
    form: "dry",
    lifeStage: "adult",
    category: "dry_complete",
    barcode: "8012345678907",
    targets: [],
    recipe: {
      ingredients: [
        ingredientLine("Carne fresca di pollo", 1, 32),
        ingredientLine("Riso", 2, 20),
        ingredientLine("Grasso di pollo", 3, 9),
      ],
      declaredPercentageCoverage: 61,
    },
    analyticalConstituents: {
      basis: "per_100g",
      protein: 28,
      fat: 14,
      fibre: 2.5,
      ash: 7,
      moisture: 8,
      energyKcalPer100g: 370,
    },
    sources: [],
    createdAt: "2026-03-14T08:00:00.000Z",
    updatedAt: "2026-03-14T08:00:00.000Z",
    ...overrides,
  };
}

/** A pet of the family, as the server returns it. */
export function aPet(overrides: Partial<Pet> = {}): Pet {
  return {
    id: "6710f2b1c8a4e2b9d1f0a3a1",
    name: "Briciola",
    species: "cat",
    birthDate: "2019-05-14",
    weightKg: 4.2,
    targets: ["neutered"],
    icon: { key: "cat_1", color: "ginger" },
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...overrides,
  };
}
