/**
 * The taxonomy of ingredients and the rule that puts a label into it.
 *
 * Pure module, shared by frontend and backend: no network, no React, no Fastify, no
 * Mongo, no DOM, no special cases. The backend classifies while it registers a product,
 * the frontend classifies again to explain a score: one implementation, one answer.
 *
 * Labels on a pet food package are routinely bilingual, so every term is listed in
 * Italian and in English. Matching is deterministic: the name is normalised, then the
 * **longest** term that appears in it as a whole word wins, which is what keeps
 * `farina di pollo` (a meal) from being read as `pollo` (fresh meat).
 */

/** Every family an ingredient can belong to. */
export const INGREDIENT_CATEGORIES = [
  "named_meat",
  "meat_meal",
  "animal_by_product",
  "grain",
  "refined_grain",
  "legume",
  "vegetable",
  "fruit",
  "fat_oil",
  "fibre",
  "additive_artificial",
  "additive_natural",
  "vitamin_mineral",
  "preservative_artificial",
  "sweetener",
  "unknown",
] as const;

export type IngredientCategory = (typeof INGREDIENT_CATEGORIES)[number];

/** Whether a string is one of the categories. */
export function isIngredientCategory(
  value: string,
): value is IngredientCategory {
  const categories: readonly string[] = INGREDIENT_CATEGORIES;
  return categories.includes(value);
}

/** The families that bring animal protein to the recipe. */
export const ANIMAL_PROTEIN_CATEGORIES = [
  "named_meat",
  "meat_meal",
  "animal_by_product",
] as const;

/** Whether the family brings animal protein. */
export function isAnimalProteinCategory(category: IngredientCategory): boolean {
  const categories: readonly string[] = ANIMAL_PROTEIN_CATEGORIES;
  return categories.includes(category);
}

/**
 * Whether the family names the animal the protein came from.
 *
 * «Named» means the label says *which* animal: `pollo` is `named_meat`, «derivati
 * di origine animale» is `animal_by_product` and names nothing. The taxonomy has
 * already decided that, so `Ingredient.isNamedSource` is not a second judgement —
 * it follows from `category`, and nobody has to guess it.
 *
 * It lives here, next to `classifyIngredient`, because both sides derive it: the
 * backend while it registers a product (`recipeFromPage`, `ingredientText`,
 * `fakeAiProvider`, the seed, the test factories) and the browser while an
 * administrator edits a recipe (`normalizeRecipe`). Two copies of a rule of the
 * domain drift, which is the same reason the scoring engine lives in `contracts`
 * and not in the backend.
 */
export function isNamedSourceCategory(category: IngredientCategory): boolean {
  return category === "named_meat";
}

/** The families that are mostly carbohydrate. */
export const CARBOHYDRATE_CATEGORIES = [
  "grain",
  "refined_grain",
  "legume",
] as const;

/** Whether the family is mostly carbohydrate. */
export function isCarbohydrateCategory(category: IngredientCategory): boolean {
  const categories: readonly string[] = CARBOHYDRATE_CATEGORIES;
  return categories.includes(category);
}

/**
 * The name as the matcher sees it: no accents, no case, no punctuation, single spaces.
 * `Farina di pollo (26%)` and `FARINA DI POLLO` become the same string.
 */
export function normalizeIngredientName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * The terms of each family, Italian and English together.
 *
 * A longer term always wins over a shorter one, so a specific label can correct a
 * generic one: `olio di salmone` is a fat, `salmone` is meat.
 */
const INGREDIENT_TERMS: Readonly<
  Record<IngredientCategory, readonly string[]>
> = {
  named_meat: [
    "pollo",
    "pollame",
    "tacchino",
    "manzo",
    "bovino",
    "agnello",
    "maiale",
    "suino",
    "anatra",
    "coniglio",
    "salmone",
    "tonno",
    "merluzzo",
    "aringa",
    "sgombro",
    "trota",
    "cervo",
    "carne",
    "pesce",
    "uovo",
    "uova",
    "carne fresca di pollo",
    "pesce fresco",
    "chicken",
    "poultry",
    "turkey",
    "beef",
    "lamb",
    "pork",
    "duck",
    "rabbit",
    "salmon",
    "tuna",
    "cod",
    "herring",
    "mackerel",
    "trout",
    "venison",
    "meat",
    "fish",
    "egg",
    "eggs",
    "fresh chicken",
    "deboned chicken",
    "whole salmon",
  ],
  meat_meal: [
    "farina di pollo",
    "farina di pollame",
    "farina di carne",
    "farina di pesce",
    "farina di salmone",
    "farina di agnello",
    "pollo disidratato",
    "carne disidratata",
    "pesce disidratato",
    "proteine disidratate di pollo",
    "proteine animali disidratate",
    "chicken meal",
    "poultry meal",
    "meat meal",
    "fish meal",
    "salmon meal",
    "lamb meal",
    "dehydrated chicken",
    "dehydrated poultry protein",
    "dried chicken protein",
  ],
  animal_by_product: [
    "sottoprodotti di origine animale",
    "sottoprodotti animali",
    "derivati di origine animale",
    "derivati della carne",
    "carni e derivati",
    "carne e derivati",
    "pesce e sottoprodotti",
    "farina di sottoprodotti",
    "animal by products",
    "meat by product meal",
    "poultry by product meal",
    "animal derivatives",
    "meat and animal derivatives",
    "by product meal",
  ],
  grain: [
    "riso integrale",
    "avena",
    "fiocchi di avena",
    "orzo",
    "farro",
    "segale",
    "grano integrale",
    "miglio",
    "quinoa",
    "sorgo",
    "brown rice",
    "oats",
    "oatmeal",
    "barley",
    "spelt",
    "rye",
    "whole grain wheat",
    "whole wheat",
    "millet",
    "sorghum",
  ],
  refined_grain: [
    "frumento",
    "grano",
    "farina di frumento",
    "farina di grano",
    "mais",
    "farina di mais",
    "glutine di mais",
    "glutine di frumento",
    "amido di mais",
    "amido",
    "semola",
    "riso",
    "farina di riso",
    "sottoprodotti di origine vegetale",
    "wheat",
    "wheat flour",
    "wheat gluten",
    "corn",
    "maize",
    "corn gluten",
    "corn gluten meal",
    "corn starch",
    "starch",
    "rice",
    "white rice",
    "rice flour",
    "brewers rice",
  ],
  legume: [
    "piselli",
    "pisello",
    "farina di piselli",
    "proteine di piselli",
    "lenticchie",
    "ceci",
    "fagioli",
    "soia",
    "favino",
    "peas",
    "pea",
    "pea flour",
    "pea protein",
    "lentils",
    "chickpeas",
    "beans",
    "soy",
    "soybean",
    "faba beans",
  ],
  vegetable: [
    "carota",
    "carote",
    "patata",
    "patate",
    "patata dolce",
    "zucca",
    "spinaci",
    "pomodoro",
    "barbabietola",
    "broccoli",
    "carrot",
    "carrots",
    "potato",
    "potatoes",
    "sweet potato",
    "pumpkin",
    "spinach",
    "tomato",
    "beet",
    "broccoli florets",
  ],
  fruit: [
    "mela",
    "mele",
    "polpa di mela",
    "mirtillo",
    "mirtilli",
    "banana",
    "pera",
    "arancia",
    "frutti di bosco",
    "apple",
    "apples",
    "blueberries",
    "cranberries",
    "pear",
    "orange",
    "berries",
  ],
  fat_oil: [
    "olio di pesce",
    "olio di salmone",
    "grasso di pollo",
    "grassi animali",
    "grassi e oli di origine animale",
    "olio di girasole",
    "olio di colza",
    "olio di cocco",
    "olio di semi di lino",
    "grasso",
    "fish oil",
    "salmon oil",
    "chicken fat",
    "poultry fat",
    "animal fat",
    "animal fats",
    "sunflower oil",
    "rapeseed oil",
    "canola oil",
    "coconut oil",
    "linseed oil",
    "flaxseed oil",
    "fat",
  ],
  fibre: [
    "polpa di barbabietola",
    "fibra vegetale",
    "fibre vegetali",
    "inulina",
    "cicoria",
    "radice di cicoria",
    "psillio",
    "crusca",
    "cellulosa",
    "beet pulp",
    "sugar beet pulp",
    "vegetable fibre",
    "vegetable fiber",
    "inulin",
    "chicory",
    "chicory root",
    "psyllium",
    "bran",
    "cellulose",
    "powdered cellulose",
  ],
  additive_artificial: [
    "colorante",
    "coloranti",
    "coloranti artificiali",
    "aroma artificiale",
    "aromi artificiali",
    "esaltatore di sapidita",
    "biossido di titanio",
    "propilenglicole",
    "artificial colour",
    "artificial color",
    "artificial colours",
    "artificial colors",
    "artificial flavour",
    "artificial flavor",
    "colourants",
    "colorants",
    "titanium dioxide",
    "propylene glycol",
  ],
  additive_natural: [
    "aroma naturale",
    "aromi naturali",
    "estratto di rosmarino",
    "tocoferolo",
    "tocoferoli",
    "lievito",
    "lievito di birra",
    "estratto di yucca",
    "yucca",
    "natural flavour",
    "natural flavor",
    "natural flavours",
    "natural flavors",
    "rosemary extract",
    "tocopherols",
    "mixed tocopherols",
    "yeast",
    "brewers yeast",
    "yucca extract",
  ],
  vitamin_mineral: [
    "vitamine",
    "vitamina a",
    "vitamina e",
    "vitamina d3",
    "minerali",
    "sali minerali",
    "oligoelementi",
    "calcio",
    "carbonato di calcio",
    "fosforo",
    "zinco",
    "taurina",
    "cloruro di sodio",
    "sale",
    "vitamins",
    "vitamin a",
    "vitamin e",
    "vitamin d3",
    "minerals",
    "trace elements",
    "calcium",
    "calcium carbonate",
    "phosphorus",
    "zinc",
    "taurine",
    "sodium chloride",
    "salt",
  ],
  preservative_artificial: [
    "bha",
    "bht",
    "etossichina",
    "etossichino",
    "gallato di propile",
    "propile gallato",
    "conservanti artificiali",
    "metabisolfito di sodio",
    "ethoxyquin",
    "propyl gallate",
    "artificial preservatives",
    "butylated hydroxyanisole",
    "butylated hydroxytoluene",
    "sodium metabisulphite",
  ],
  sweetener: [
    "zucchero",
    "saccarosio",
    "sciroppo di glucosio",
    "sciroppo di mais",
    "melassa",
    "caramello",
    "dolcificante",
    "destrosio",
    "fruttosio",
    "sorbitolo",
    "sugar",
    "sucrose",
    "glucose syrup",
    "corn syrup",
    "high fructose corn syrup",
    "molasses",
    "caramel",
    "sweetener",
    "dextrose",
    "fructose",
    "sorbitol",
  ],
  // Nothing is ever matched into `unknown`: it is the answer when no term fits.
  unknown: [],
};

interface IngredientTerm {
  readonly term: string;
  readonly category: IngredientCategory;
}

/**
 * Every term, normalised, longest first. Ties are broken alphabetically with a plain
 * comparison — never `localeCompare`, whose order depends on the machine's locale.
 */
const TERM_INDEX: readonly IngredientTerm[] = INGREDIENT_CATEGORIES.flatMap(
  (category) =>
    INGREDIENT_TERMS[category].map((term) => ({
      term: normalizeIngredientName(term),
      category,
    })),
).sort((left, right) => {
  if (left.term.length !== right.term.length) {
    return right.term.length - left.term.length;
  }
  if (left.term === right.term) {
    return 0;
  }
  return left.term < right.term ? -1 : 1;
});

/**
 * The family a label belongs to, or `unknown` when no term of the taxonomy fits.
 *
 * Deterministic and offline: the same string always gives the same family, on the
 * server and in the browser alike.
 */
export function classifyIngredient(name: string): IngredientCategory {
  const normalized = normalizeIngredientName(name);
  if (normalized.length === 0) {
    return "unknown";
  }

  // Padding both sides turns `includes` into a whole word match, so `sale` is not
  // found inside `salmone`.
  const haystack = ` ${normalized} `;
  for (const entry of TERM_INDEX) {
    if (haystack.includes(` ${entry.term} `)) {
      return entry.category;
    }
  }

  return "unknown";
}
