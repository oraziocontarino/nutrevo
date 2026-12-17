/**
 * A product of the catalogue, and a candidate the AI proposes.
 *
 * Valid by default against `ProductSchema`, with partial overrides: a test says the
 * one field it cares about and nothing else. The recipe is numbered from 1 without
 * gaps, which the contract refuses otherwise.
 *
 * A candidate is **not** a product: it has no catalogue identifier, only a
 * `candidateId` that is good for the lookup it belongs to.
 */
import type {
  Ingredient,
  Product,
  ProductCandidate,
  SourceRef,
} from "@nutrevo/contracts";

/** The product every test starts from, by identifier. */
export const A_PRODUCT_ID = "prd-buona-crocchetta-adult";

/** The barcode printed on its package: the one the scanner reads. */
export const A_BARCODE = "8012345678907";

const MANUFACTURER_SOURCE: SourceRef = {
  url: "https://buonacrocchetta.example/adult-chicken-rice",
  title: "Adult Chicken & Rice — composizione",
  retrievedAt: "2026-03-14T08:00:00.000Z",
  kind: "manufacturer",
};

const INGREDIENTS: readonly Ingredient[] = [
  {
    name: "Carne fresca di pollo",
    position: 1,
    percentage: 26,
    category: "named_meat",
    isNamedSource: true,
  },
  {
    name: "Farina di pollo",
    position: 2,
    percentage: 18,
    category: "meat_meal",
    isNamedSource: true,
  },
  { name: "Riso", position: 3, category: "grain", isNamedSource: false },
  {
    name: "Polpa di barbabietola",
    position: 4,
    category: "fibre",
    isNamedSource: false,
  },
  {
    name: "BHA",
    position: 5,
    category: "additive_artificial",
    isNamedSource: false,
  },
];

export function aProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: A_PRODUCT_ID,
    brand: "Buona Crocchetta",
    name: "Adult Chicken & Rice",
    species: "dog",
    form: "dry",
    lifeStage: "adult",
    targets: [],
    category: "dry_complete",
    barcode: A_BARCODE,
    recipe: {
      ingredients: [...INGREDIENTS],
      declaredPercentageCoverage: 44,
    },
    analyticalConstituents: {
      basis: "per_100g",
      protein: 28,
      fat: 16,
      fibre: 2.5,
      ash: 7,
      moisture: 8,
      carbohydrateEstimate: 38.5,
      energyKcalPer100g: 372,
    },
    sources: [MANUFACTURER_SOURCE],
    createdAt: "2026-03-14T08:00:00.000Z",
    updatedAt: "2026-03-14T08:00:00.000Z",
    ...overrides,
  };
}

/** The better product the alternatives point at: same category, a higher grade. */
export const A_BETTER_PRODUCT_ID = "prd-ottima-crocchetta-adult";

export function aBetterProduct(overrides: Partial<Product> = {}): Product {
  return aProduct({
    id: A_BETTER_PRODUCT_ID,
    brand: "Ottima Crocchetta",
    name: "Adult Salmon",
    barcode: "8012345678914",
    ...overrides,
  });
}

export function aProductCandidate(
  overrides: Partial<ProductCandidate> = {},
): ProductCandidate {
  return {
    candidateId: "cnd-1",
    brand: "Buona Crocchetta",
    name: "Adult Chicken & Rice 12 kg",
    species: "dog",
    form: "dry",
    sourceUrl: "https://buonacrocchetta.example/adult-chicken-rice-12kg",
    confidence: 0.82,
    matchReason: "Stessa marca, la confezione differisce solo nel formato",
    ...overrides,
  };
}

/**
 * The three candidates a lookup proposes at most. Distinct names, so a test can click
 * the one it means by its accessible name.
 */
export function threeProductCandidates(): ProductCandidate[] {
  return [
    aProductCandidate({
      candidateId: "cnd-1",
      name: "Adult Chicken & Rice 2 kg",
      confidence: 0.86,
    }),
    aProductCandidate({
      candidateId: "cnd-2",
      name: "Adult Chicken & Rice 12 kg",
      confidence: 0.74,
    }),
    aProductCandidate({
      candidateId: "cnd-3",
      name: "Adult Chicken & Potato 12 kg",
      confidence: 0.51,
      matchReason: "Stessa marca, ricetta diversa",
    }),
  ];
}
