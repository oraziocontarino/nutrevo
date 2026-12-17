/**
 * Sample data: a small catalogue of pet food that could exist, with the evaluations
 * the engine computes from it.
 *
 * Two things this script is careful about.
 *
 * **The scores are never written by hand.** Every evaluation comes out of
 * `scoreRecipe` of `@nutrevo/contracts`, the very function the service calls, so the
 * seed cannot drift from the engine: change a weight and the seeded grades change
 * with it.
 *
 * **It is idempotent.** Products are matched on their barcode, evaluations on
 * `productId` plus `version`, additives on `code`. Running it twice leaves exactly
 * what running it once left.
 *
 * **It is a library, not a command.** It opens no connection and exits nothing: the
 * command is `runSeed.ts` next door, which `npm run seed` runs. Keep it that way —
 * the tests import this file, and a module that connects to Mongo when it is imported
 * is a module no test can import safely.
 */
import {
  classifyIngredient,
  isNamedSourceCategory,
  scoreRecipe,
  type AnalyticalConstituents,
  type Additive,
  type Ingredient,
  type LifeStage,
  type ProductCategory,
  type ProductForm,
  type ProductTarget,
  type Recipe,
  type Species,
} from "@nutrevo/contracts";
import type { Db } from "mongodb";
import {
  createRepositories,
  type NewProduct,
  type Repositories,
} from "../repositories/index.js";

/** One line of a label, as the seed writes it. */
interface SeedIngredient {
  readonly name: string;
  readonly percentage?: number;
  /** Set only when the label is generic though the family says otherwise. */
  readonly isNamedSource?: boolean;
}

/** One product of the sample catalogue. */
interface SeedProduct {
  readonly brand: string;
  readonly name: string;
  readonly species: Species;
  readonly form: ProductForm;
  readonly lifeStage: LifeStage;
  readonly category: ProductCategory;
  /** The claims of the label, so the catalogue filters have something to filter. */
  readonly targets: readonly ProductTarget[];
  readonly barcode: string;
  readonly sourceUrl: string;
  readonly ingredients: readonly SeedIngredient[];
  readonly constituents: Omit<AnalyticalConstituents, "basis">;
  readonly rationale: string;
}

/** When the sample pages were read. Fixed, so a rerun writes the same thing. */
const RETRIEVED_AT = "2026-03-14T08:00:00.000Z";

/**
 * The catalogue: ten products that could sit on a shelf, dry and wet, dog and cat,
 * from a label that declares a lot to one that declares almost nothing. The brands
 * are invented on purpose — sample data must not look like a judgement on a real
 * manufacturer.
 */
const SEED_PRODUCTS: readonly SeedProduct[] = [
  {
    brand: "Buona Crocchetta",
    name: "Adult Chicken & Rice",
    species: "dog",
    form: "dry",
    lifeStage: "adult",
    category: "dry_complete",
    targets: [],
    barcode: "8012345678907",
    sourceUrl: "https://example.com/buona-crocchetta/adult-chicken-rice",
    ingredients: [
      { name: "Carne fresca di pollo", percentage: 32 },
      { name: "Farina di pollo", percentage: 18 },
      { name: "Riso integrale", percentage: 15 },
      { name: "Grasso di pollo", percentage: 8 },
      { name: "Polpa di barbabietola", percentage: 3 },
      { name: "Olio di salmone" },
      { name: "Vitamine" },
      { name: "Sali minerali" },
      { name: "Estratto di rosmarino" },
    ],
    constituents: {
      protein: 28,
      fat: 15,
      fibre: 2.5,
      ash: 7,
      moisture: 8,
      energyKcalPer100g: 372,
    },
    rationale:
      "Pollo fresco in prima posizione, una seconda fonte animale nominata e percentuali dichiarate su gran parte della ricetta.",
  },
  {
    brand: "Buona Crocchetta",
    name: "Puppy Agnello & Avena",
    species: "dog",
    form: "dry",
    lifeStage: "puppy_kitten",
    category: "dry_complete",
    targets: [],
    barcode: "8012345678914",
    sourceUrl: "https://example.com/buona-crocchetta/puppy-agnello-avena",
    ingredients: [
      { name: "Agnello fresco", percentage: 30 },
      { name: "Farina di agnello", percentage: 16 },
      { name: "Avena", percentage: 14 },
      { name: "Riso integrale", percentage: 10 },
      { name: "Grassi animali", percentage: 9, isNamedSource: false },
      { name: "Polpa di barbabietola", percentage: 2.5 },
      { name: "Uovo" },
      { name: "Vitamine" },
      { name: "Sali minerali" },
    ],
    constituents: {
      protein: 31,
      fat: 18,
      fibre: 2.2,
      ash: 7.5,
      moisture: 8,
      energyKcalPer100g: 398,
    },
    rationale:
      "Ricetta da crescita: proteina generosa, grassi alti come serve a un cucciolo, cereali integrali al posto dei raffinati.",
  },
  {
    brand: "Valle Verde",
    name: "Senior Salmone & Patate",
    species: "dog",
    form: "dry",
    lifeStage: "senior",
    category: "dry_complete",
    targets: ["joint_support"],
    barcode: "8023456789017",
    sourceUrl: "https://example.com/valle-verde/senior-salmone-patate",
    ingredients: [
      { name: "Salmone fresco", percentage: 26 },
      { name: "Farina di salmone", percentage: 14 },
      { name: "Patate", percentage: 20 },
      { name: "Piselli", percentage: 8 },
      { name: "Olio di salmone", percentage: 5 },
      { name: "Polpa di barbabietola", percentage: 3 },
      { name: "Radice di cicoria" },
      { name: "Vitamine" },
      { name: "Tocoferoli" },
    ],
    constituents: {
      protein: 25,
      fat: 11,
      fibre: 3.5,
      ash: 6.5,
      moisture: 8,
      energyKcalPer100g: 340,
    },
    rationale:
      "Meno grassi e meno calorie, adatto a un cane anziano; il pesce è nominato e la ricetta dichiara quasi tutto.",
  },
  {
    brand: "Valle Verde",
    name: "Adult Manzo in Salsa",
    species: "dog",
    form: "wet",
    lifeStage: "adult",
    category: "wet_complete",
    targets: ["sensitive_digestion"],
    barcode: "8023456789024",
    sourceUrl: "https://example.com/valle-verde/adult-manzo-in-salsa",
    ingredients: [
      { name: "Manzo", percentage: 45 },
      { name: "Brodo di manzo", percentage: 30 },
      { name: "Carote", percentage: 4 },
      { name: "Riso", percentage: 3 },
      { name: "Olio di girasole" },
      { name: "Sali minerali" },
      { name: "Vitamine" },
    ],
    constituents: {
      protein: 10,
      fat: 6,
      fibre: 0.4,
      ash: 2.2,
      moisture: 79,
      energyKcalPer100g: 96,
    },
    rationale:
      "Umido con una sola carne nominata e in quantità dichiarata; l'acqua spiega la proteina bassa sul tal quale.",
  },
  {
    brand: "Casa Felina",
    name: "Adult Pollo & Tacchino",
    species: "cat",
    form: "wet",
    lifeStage: "adult",
    category: "wet_complete",
    targets: ["neutered", "indoor"],
    barcode: "8034567890127",
    sourceUrl: "https://example.com/casa-felina/adult-pollo-tacchino",
    ingredients: [
      { name: "Pollo", percentage: 40 },
      { name: "Tacchino", percentage: 20 },
      { name: "Brodo di pollo", percentage: 25 },
      { name: "Uovo", percentage: 3 },
      { name: "Olio di pesce" },
      { name: "Taurina" },
      { name: "Vitamine" },
      { name: "Sali minerali" },
    ],
    constituents: {
      protein: 12,
      fat: 5.5,
      fibre: 0.3,
      ash: 2,
      moisture: 78,
      energyKcalPer100g: 101,
    },
    rationale:
      "Due fonti animali nominate, niente cereali e la taurina dichiarata: una ricetta adatta a un carnivoro stretto.",
  },
  {
    brand: "Casa Felina",
    name: "Sterilised Tonno & Riso",
    species: "cat",
    form: "dry",
    lifeStage: "adult",
    category: "dry_complete",
    targets: ["neutered", "weight_control", "hairball"],
    barcode: "8034567890134",
    sourceUrl: "https://example.com/casa-felina/sterilised-tonno-riso",
    ingredients: [
      { name: "Farina di pesce", percentage: 24 },
      { name: "Tonno", percentage: 12 },
      { name: "Riso", percentage: 18 },
      { name: "Piselli", percentage: 10 },
      { name: "Grasso di pollo", percentage: 7 },
      { name: "Fibra vegetale", percentage: 4 },
      { name: "Taurina" },
      { name: "Vitamine" },
    ],
    constituents: {
      protein: 34,
      fat: 11,
      fibre: 5,
      ash: 7.5,
      moisture: 8,
      energyKcalPer100g: 348,
    },
    rationale:
      "Proteina alta e calorie contenute, come serve a un gatto sterilizzato; il riso resta un cereale raffinato.",
  },
  {
    brand: "Primo Morso",
    name: "Crocchette Classiche Cane",
    species: "dog",
    form: "dry",
    lifeStage: "all",
    category: "dry_complete",
    targets: [],
    barcode: "8045678901237",
    sourceUrl: "https://example.com/primo-morso/crocchette-classiche-cane",
    ingredients: [
      { name: "Cereali" },
      { name: "Mais" },
      { name: "Carni e derivati" },
      { name: "Sottoprodotti di origine vegetale" },
      { name: "Grassi e oli di origine animale" },
      { name: "Zucchero" },
      { name: "Coloranti" },
      { name: "BHA" },
    ],
    constituents: {
      protein: 21,
      fat: 9,
      ash: 9,
      moisture: 9,
    },
    rationale:
      "Etichetta generica: nessuna carne nominata, cereali raffinati in testa, uno zucchero aggiunto e conservanti artificiali.",
  },
  {
    brand: "Primo Morso",
    name: "Crocchette Classiche Gatto",
    species: "cat",
    form: "dry",
    lifeStage: "adult",
    category: "dry_complete",
    targets: ["indoor"],
    barcode: "8045678901244",
    sourceUrl: "https://example.com/primo-morso/crocchette-classiche-gatto",
    ingredients: [
      { name: "Mais" },
      { name: "Glutine di mais" },
      { name: "Carni e derivati", percentage: 12 },
      { name: "Grassi e oli di origine animale" },
      { name: "Aromi artificiali" },
      { name: "Coloranti" },
      { name: "Sali minerali" },
    ],
    constituents: {
      protein: 26,
      fat: 10,
      ash: 8,
      moisture: 9,
    },
    rationale:
      "Mais in prima e seconda posizione per un carnivoro stretto, carne non nominata, aromi e coloranti artificiali.",
  },
  {
    brand: "Fonte Alpina",
    name: "Grain Free Anatra & Piselli",
    species: "dog",
    form: "dry",
    lifeStage: "adult",
    category: "dry_complete",
    targets: ["hypoallergenic", "sensitive_digestion"],
    barcode: "8056789012347",
    sourceUrl: "https://example.com/fonte-alpina/grain-free-anatra-piselli",
    ingredients: [
      { name: "Anatra fresca", percentage: 30 },
      { name: "Farina di pollame", percentage: 20 },
      { name: "Piselli", percentage: 18 },
      { name: "Patata dolce", percentage: 12 },
      { name: "Grasso di pollo", percentage: 7 },
      { name: "Polpa di mela", percentage: 2 },
      { name: "Mirtilli", percentage: 1 },
      { name: "Vitamine" },
      { name: "Tocoferoli" },
    ],
    constituents: {
      protein: 30,
      fat: 16,
      fibre: 3,
      ash: 7,
      moisture: 8,
      energyKcalPer100g: 385,
    },
    rationale:
      "Senza cereali, con due fonti animali e percentuali su quasi ogni riga; i legumi tengono comunque alti i carboidrati.",
  },
  {
    brand: "Fonte Alpina",
    name: "Kitten Pollo & Uovo",
    species: "cat",
    form: "wet",
    lifeStage: "puppy_kitten",
    category: "wet_complete",
    targets: [],
    barcode: "8056789012354",
    sourceUrl: "https://example.com/fonte-alpina/kitten-pollo-uovo",
    ingredients: [
      { name: "Pollo", percentage: 48 },
      { name: "Brodo di pollo", percentage: 28 },
      { name: "Uovo", percentage: 6 },
      { name: "Olio di salmone", percentage: 1 },
      { name: "Taurina" },
      { name: "Vitamine" },
      { name: "Sali minerali" },
    ],
    constituents: {
      protein: 13,
      fat: 7,
      fibre: 0.2,
      ash: 2.1,
      moisture: 77,
      energyKcalPer100g: 117,
    },
    rationale:
      "Ricetta da crescita per gattino: quasi metà pollo, uovo come seconda fonte animale, niente cereali.",
  },
];

/** The composition, with every family read off the label by the shared taxonomy. */
function toRecipe(lines: readonly SeedIngredient[]): Recipe {
  const ingredients: Ingredient[] = lines.map((line, index) => {
    const category = classifyIngredient(line.name);

    return {
      name: line.name,
      position: index + 1,
      category,
      isNamedSource: line.isNamedSource ?? isNamedSourceCategory(category),
      ...(line.percentage === undefined ? {} : { percentage: line.percentage }),
    };
  });

  const declared = ingredients.filter(
    (ingredient) => ingredient.percentage !== undefined,
  ).length;

  return {
    ingredients,
    declaredPercentageCoverage:
      ingredients.length === 0
        ? 0
        : Math.round((declared / ingredients.length) * 100),
  };
}

/** The product, as the repository wants it. */
function toNewProduct(seed: SeedProduct): NewProduct {
  return {
    brand: seed.brand,
    name: seed.name,
    species: seed.species,
    form: seed.form,
    lifeStage: seed.lifeStage,
    category: seed.category,
    targets: [...seed.targets],
    barcode: seed.barcode,
    recipe: toRecipe(seed.ingredients),
    analyticalConstituents: { basis: "per_100g", ...seed.constituents },
    sources: [
      {
        url: seed.sourceUrl,
        title: `${seed.brand} ${seed.name} — composizione`,
        retrievedAt: RETRIEVED_AT,
        kind: "manufacturer",
      },
    ],
  };
}

/** What a run of the seed wrote. */
export interface SeedSummary {
  readonly products: number;
  readonly evaluations: number;
  readonly additives: number;
}

/**
 * Writes the sample catalogue and its evaluations.
 *
 * Idempotent: every write is an upsert on the natural key of the thing, so the
 * second run changes nothing and answers the same counts.
 */
export async function seed(
  repositories: Repositories,
  now: Date = new Date(RETRIEVED_AT),
): Promise<SeedSummary> {
  const additives = new Map<string, Additive>();

  for (const entry of SEED_PRODUCTS) {
    const product = await repositories.products.upsertByIdentity(
      toNewProduct(entry),
      now,
    );

    // `null` only when that identity belongs to a product an administrator
    // withdrew. The seed does not undo a withdrawal: it skips the row and leaves
    // the decision standing.
    if (product === null) {
      continue;
    }

    const scored = scoreRecipe({
      species: product.species,
      form: product.form,
      lifeStage: product.lifeStage,
      recipe: product.recipe,
      analyticalConstituents: product.analyticalConstituents,
    });

    await repositories.evaluations.upsertFirstVersion(
      {
        productId: product.id,
        version: 1,
        overallScore: scored.overallScore,
        grade: scored.grade,
        band: scored.band,
        criteria: scored.criteria,
        additives: scored.additives,
        flags: scored.flags,
        rationale: entry.rationale,
        rationaleSource: "human",
        scoringVersion: scored.scoringVersion,
      },
      now,
    );

    // The additives an evaluation names are entities of their own: the card the user
    // opens comes from `nv_additives`, not from the evaluation.
    for (const additive of scored.additives) {
      additives.set(additive.code, additive);
    }
  }

  for (const additive of [...additives.values()].sort((left, right) =>
    left.code < right.code ? -1 : 1,
  )) {
    await repositories.additives.upsert(additive);
  }

  return {
    products: SEED_PRODUCTS.length,
    evaluations: SEED_PRODUCTS.length,
    additives: additives.size,
  };
}

/** The seed on a database, for whoever has one open. */
export async function seedDatabase(db: Db): Promise<SeedSummary> {
  return seed(createRepositories(db));
}

/** The sample catalogue, for the tests that want to look at it. */
export { SEED_PRODUCTS };
