/**
 * The test that justifies the package.
 *
 * For every closed list of `@nutrevo/contracts` that the interface translates, the
 * dictionary must hold **one entry per value and no orphan entries**. The lists are
 * read from the schemas themselves (`…Schema.options`), never retyped here: a value
 * added to a contract fails this test the same day, instead of showing a raw key on
 * somebody's screen months later.
 *
 * `Record<Enum, string>` already makes the compiler ask for every value. This test
 * catches what the compiler cannot: an entry that outlived the value it named, and
 * the records whose key is a template literal or an open string.
 */
import { describe, expect, it as test } from "vitest";
import {
  ADDITIVE_RISK_ORDER,
  AdditiveCategorySchema,
  AdditiveRiskSchema,
  AlternativeReasonSchema,
  CriterionLabelKeySchema,
  CriterionLevelSchema,
  FlagSeveritySchema,
  GRADE_THRESHOLDS,
  GradeSchema,
  HistorySourceSchema,
  INGREDIENT_CATEGORIES,
  IngredientFlagCodeSchema,
  LifeStageSchema,
  ProductTargetSchema,
  LookupFailureReasonSchema,
  LookupNotFoundReasonSchema,
  MeasureUnitSchema,
  PetCoatColorSchema,
  PetIconKeySchema,
  ProblemCodeSchema,
  ProductCategorySchema,
  ProductChangeActionSchema,
  ProductFormSchema,
  ProductReportStatusSchema,
  ProductReportTransitionSchema,
  SCORE_CRITERIA,
  ScoreBandSchema,
  ScoreCriterionSchema,
  SpeciesSchema,
  VALIDATION_MESSAGE_KEYS,
} from "@nutrevo/contracts";
import { it as words } from "./it.js";
import { apiErrors } from "./lexicon/apiErrors.js";
import { validationMessages } from "./lexicon/validation.js";
import {
  bands,
  criterionLabels,
  criterionNames,
  levels,
  unitNames,
  unitSuffixes,
} from "./lexicon/criteria.js";
import {
  categories,
  flagMarks,
  ingredientCategories,
  ingredientFlags,
  lifeStages,
  productForms,
  productTargets,
  species,
} from "./lexicon/product.js";
import { additiveCategories, additiveRisks } from "./lexicon/additives.js";
import { alternativeReasons, historySources } from "./lexicon/discovery.js";
import { petCoatColors, petIcons } from "./lexicon/pets.js";
import {
  productChangeActions,
  productReportStatuses,
  productReportTransitions,
} from "./lexicon/productReports.js";
import {
  ADDITIVE_RISK_ITEMS,
  CRITERION_ITEMS,
  INGREDIENT_CATEGORY_ITEMS,
  LIFE_STAGE_ITEMS,
  PRODUCT_CATEGORY_ITEMS,
  PRODUCT_FORM_ITEMS,
  PET_COAT_COLOR_ITEMS,
  PET_ICON_ITEMS,
  PRODUCT_TARGET_ITEMS,
  SPECIES_ITEMS,
} from "./options.js";

/** Every enum of the contract that becomes a word, with the record that words it. */
const DICTIONARIES: ReadonlyArray<{
  readonly name: string;
  readonly values: readonly string[];
  readonly entries: Readonly<Record<string, string>>;
  /** `unitSuffixes` words `count` and `ratio` as nothing at all, on purpose. */
  readonly allowEmpty?: true;
}> = [
  {
    name: "ScoreCriterion",
    values: ScoreCriterionSchema.options,
    entries: criterionNames,
  },
  {
    name: "CriterionLabelKey",
    values: CriterionLabelKeySchema.options,
    entries: criterionLabels,
  },
  {
    name: "CriterionLevel",
    values: CriterionLevelSchema.options,
    entries: levels,
  },
  { name: "ScoreBand", values: ScoreBandSchema.options, entries: bands },
  {
    name: "MeasureUnit",
    values: MeasureUnitSchema.options,
    entries: unitNames,
  },
  {
    name: "MeasureUnit (suffissi)",
    values: MeasureUnitSchema.options,
    entries: unitSuffixes,
    allowEmpty: true,
  },
  { name: "Species", values: SpeciesSchema.options, entries: species },
  {
    name: "ProductForm",
    values: ProductFormSchema.options,
    entries: productForms,
  },
  { name: "LifeStage", values: LifeStageSchema.options, entries: lifeStages },
  {
    name: "ProductTarget",
    values: ProductTargetSchema.options,
    entries: productTargets,
  },
  {
    name: "ProductCategory",
    values: ProductCategorySchema.options,
    entries: categories,
  },
  {
    name: "AdditiveRisk",
    values: AdditiveRiskSchema.options,
    entries: additiveRisks,
  },
  {
    name: "AdditiveCategory",
    values: AdditiveCategorySchema.options,
    entries: additiveCategories,
  },
  {
    name: "IngredientCategory",
    values: INGREDIENT_CATEGORIES,
    entries: ingredientCategories,
  },
  {
    name: "IngredientFlagCode",
    values: IngredientFlagCodeSchema.options,
    entries: ingredientFlags,
  },
  {
    name: "FlagSeverity",
    values: FlagSeveritySchema.options,
    entries: flagMarks,
  },
  {
    name: "AlternativeReason",
    values: AlternativeReasonSchema.options,
    entries: alternativeReasons,
  },
  {
    name: "HistorySource",
    values: HistorySourceSchema.options,
    entries: historySources,
  },
  { name: "PetIconKey", values: PetIconKeySchema.options, entries: petIcons },
  {
    name: "PetCoatColor",
    values: PetCoatColorSchema.options,
    entries: petCoatColors,
  },
  {
    name: "ProductReportStatus",
    values: ProductReportStatusSchema.options,
    entries: productReportStatuses,
  },
  {
    name: "ProductReportTransition",
    values: ProductReportTransitionSchema.options,
    entries: productReportTransitions,
  },
  {
    name: "ProductChangeAction",
    values: ProductChangeActionSchema.options,
    entries: productChangeActions,
  },
];

describe("il dizionario copre gli enum dei contratti", () => {
  for (const { name, values, entries, allowEmpty } of DICTIONARIES) {
    test(`${name}: una voce per valore, nessuna voce orfana`, () => {
      expect(Object.keys(entries).sort()).toEqual([...values].sort());
      if (allowEmpty === undefined) {
        for (const value of values) {
          expect(entries[value], `${name}.${value} è vuoto`).toBeTruthy();
        }
      }
    });
  }

  test("ProblemCode: una frase per codice, nessuna frase orfana", () => {
    const prefix = "apiError.code.";
    const translated = Object.keys(apiErrors)
      .filter((key) => key.startsWith(prefix))
      .map((key) => key.slice(prefix.length));
    expect(translated.sort()).toEqual([...ProblemCodeSchema.options].sort());

    // The three keys that are not a code of the contract, and no fourth one.
    const generic = Object.keys(apiErrors).filter(
      (key) => !key.startsWith(prefix),
    );
    expect(generic.sort()).toEqual([
      "apiError.generic",
      "apiError.offline",
      "apiError.sessionEnded",
    ]);
  });

  test("LookupFailureReason: un titolo per motivo, più il ripiego", () => {
    expect(Object.keys(words.lookup.failed).sort()).toEqual(
      [...LookupFailureReasonSchema.options, "unknown"].sort(),
    );
    for (const view of Object.values(words.lookup.failed)) {
      expect(view.title).toBeTruthy();
      expect(view.description).toBeTruthy();
    }
  });

  test("LookupNotFoundReason: una frase per motivo, nessuna orfana", () => {
    expect(Object.keys(words.lookup.notFound).sort()).toEqual(
      [...LookupNotFoundReasonSchema.options].sort(),
    );
    for (const view of Object.values(words.lookup.notFound)) {
      expect(view.title).toBeTruthy();
      expect(view.description).toBeTruthy();
      expect(view.scanDescription).toBeTruthy();
    }
  });

  test("Grade: ogni lettera ha la sua fascia, e la fascia ha la sua parola", () => {
    const graded = GRADE_THRESHOLDS.map((threshold) => threshold.grade);
    expect([...graded].sort()).toEqual([...GradeSchema.options].sort());
    for (const threshold of GRADE_THRESHOLDS) {
      expect(
        bands[threshold.band],
        `${threshold.grade} senza parola`,
      ).toBeTruthy();
    }
  });
});

describe("gli elenchi di opzioni seguono l'ordine del contratto", () => {
  const LISTS = [
    {
      name: "SPECIES_ITEMS",
      items: SPECIES_ITEMS,
      values: SpeciesSchema.options,
    },
    {
      name: "LIFE_STAGE_ITEMS",
      items: LIFE_STAGE_ITEMS,
      values: LifeStageSchema.options,
    },
    {
      name: "ADDITIVE_RISK_ITEMS",
      items: ADDITIVE_RISK_ITEMS,
      values: ADDITIVE_RISK_ORDER,
    },
    {
      name: "INGREDIENT_CATEGORY_ITEMS",
      items: INGREDIENT_CATEGORY_ITEMS,
      values: INGREDIENT_CATEGORIES,
    },
    { name: "CRITERION_ITEMS", items: CRITERION_ITEMS, values: SCORE_CRITERIA },
    {
      name: "PRODUCT_TARGET_ITEMS",
      items: PRODUCT_TARGET_ITEMS,
      values: ProductTargetSchema.options,
    },
    {
      name: "PRODUCT_FORM_ITEMS",
      items: PRODUCT_FORM_ITEMS,
      values: ProductFormSchema.options,
    },
    {
      name: "PET_ICON_ITEMS",
      items: PET_ICON_ITEMS,
      values: PetIconKeySchema.options,
    },
    {
      name: "PET_COAT_COLOR_ITEMS",
      items: PET_COAT_COLOR_ITEMS,
      values: PetCoatColorSchema.options,
    },
    {
      name: "PRODUCT_CATEGORY_ITEMS",
      items: PRODUCT_CATEGORY_ITEMS,
      values: ProductCategorySchema.options,
    },
  ];

  for (const { name, items, values } of LISTS) {
    test(`${name}: le stesse chiavi, nello stesso ordine, tutte etichettate`, () => {
      expect(items.map((item) => item.id)).toEqual([...values]);
      for (const item of items) {
        expect(item.label, `${name}.${item.id} senza etichetta`).toBeTruthy();
      }
    });
  }
});

/**
 * I messaggi di validazione.
 *
 * `Record<ValidationMessageKey, …>` fa già chiedere al compilatore una voce per
 * chiave; questo prova che la voce **dice qualcosa**, e che le due frasi che un
 * limite distingue non sono la stessa frase — una «troppo corto» e una «troppo
 * lungo» identiche passerebbero il compilatore e non direbbero niente a nessuno.
 */
describe("il dizionario copre i messaggi di validazione", () => {
  test("una frase per chiave, nessuna frase orfana", () => {
    expect(Object.keys(validationMessages).sort()).toEqual(
      [...VALIDATION_MESSAGE_KEYS].sort(),
    );
  });

  test.each([...VALIDATION_MESSAGE_KEYS])(
    "%s dice qualcosa in italiano",
    (key) => {
      const phrase = validationMessages[key]({ minimum: 8, maximum: 120 });
      expect(phrase.length).toBeGreaterThan(8);
      expect(phrase).toMatch(/[a-zà-ù]/);
      // Una frase che contiene la propria chiave è una chiave non tradotta.
      expect(phrase).not.toContain(key);
    },
  );

  test("il minimo e il massimo finiscono dentro la frase, e non sono la stessa", () => {
    const short = validationMessages["string.tooShort"]({ minimum: 8 });
    const long = validationMessages["string.tooLong"]({ maximum: 120 });
    expect(short).toContain("8");
    expect(long).toContain("120");
    expect(short).not.toEqual(long);
  });
});
