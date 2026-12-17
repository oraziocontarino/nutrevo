/**
 * Cataloguing a product by hand: the rules that do not need a screen.
 *
 * Everything here is pure, so a test is a table. The two that matter most are the
 * ones a person in a shop would otherwise find out by losing their work: that the
 * grade shown is the engine's own, and that what was typed survives being put away.
 */
import { describe, expect, it } from "vitest";
import {
  CreateProductRequestSchema,
  scoreRecipe,
  type ProductDraft,
} from "@nutrevo/contracts";
import {
  decimalFromInput,
  draftFromExtraction,
  emptyProductDraft,
  parseStoredDraft,
  previewDraftScore,
  readyDraft,
  serializeDraft,
  shopSourceUrl,
} from "./productCreate.js";

const NOW = new Date("2026-12-17T10:00:00.000Z");

/** A draft with enough on it to be judged. */
function aFilledDraft() {
  const draft = emptyProductDraft(NOW);
  return {
    ...draft,
    brand: "  Buona Crocchetta ",
    name: "Adult Chicken",
    barcode: "4006381333931",
    recipe: {
      ingredients: [
        {
          name: "Carne fresca di pollo",
          position: 1,
          category: "unknown" as const,
          isNamedSource: false,
          percentage: 30,
        },
        {
          name: "",
          position: 2,
          category: "unknown" as const,
          isNamedSource: false,
        },
        {
          name: "Riso integrale",
          position: 3,
          category: "unknown" as const,
          isNamedSource: false,
        },
      ],
      declaredPercentageCoverage: 0,
    },
    analyticalConstituents: {
      basis: "per_100g" as const,
      protein: 26,
      fat: 14,
    },
    sources: [
      {
        url: "https://shop.example.com/p",
        retrievedAt: NOW.toISOString(),
        kind: "retailer" as const,
      },
    ],
  };
}

describe("previewDraftScore", () => {
  it("has nothing to judge before an ingredient is written", () => {
    expect(previewDraftScore(emptyProductDraft(NOW))).toBeUndefined();
  });

  it("is the grade the engine gives, not an estimate of it", () => {
    const draft = aFilledDraft();
    const ready = readyDraft(draft);

    const expected = scoreRecipe({
      species: ready.species,
      form: ready.form,
      lifeStage: ready.lifeStage,
      recipe: ready.recipe,
      analyticalConstituents: ready.analyticalConstituents,
    });

    const preview = previewDraftScore(draft);
    expect(preview?.overallScore).toBe(expected.overallScore);
    expect(preview?.grade).toBe(expected.grade);
  });

  it("moves when an ingredient changes", () => {
    const draft = aFilledDraft();
    const before = previewDraftScore(draft)?.overallScore;
    const changed = {
      ...draft,
      recipe: {
        ...draft.recipe,
        ingredients: draft.recipe.ingredients.map((line, index) =>
          index === 0 ? { ...line, name: "Mais" } : line,
        ),
      },
    };
    expect(previewDraftScore(changed)?.overallScore).not.toBe(before);
  });
});

describe("readyDraft", () => {
  it("is what the contract accepts", () => {
    expect(
      CreateProductRequestSchema.safeParse(readyDraft(aFilledDraft())).success,
    ).toBe(true);
  });

  it("derives the family of every ingredient and closes the gaps in the order", () => {
    const ready = readyDraft(aFilledDraft());

    // The blank line is dropped and the positions are 1..n again.
    expect(ready.recipe.ingredients.map((line) => line.position)).toEqual([
      1, 2,
    ]);
    expect(ready.recipe.ingredients[0]?.category).toBe("named_meat");
    expect(ready.recipe.declaredPercentageCoverage).toBe(50);
  });

  it("trims what was typed and sends no barcode when the field is empty", () => {
    const ready = readyDraft({ ...aFilledDraft(), barcode: "  " });
    expect(ready.brand).toBe("Buona Crocchetta");
    expect("barcode" in ready).toBe(false);
  });
});

describe("shopSourceUrl", () => {
  it("is an absolute address the contract accepts, for a shop with no website", () => {
    const url = shopSourceUrl("Zoo Market, via Roma 4", "2026-12-17");
    expect(() => new URL(url)).not.toThrow();
    expect(url).not.toMatch(/\s/);
  });

  it("tells two shops apart, and the same shop on two days", () => {
    expect(shopSourceUrl("Zoo Market", "2026-12-17")).not.toBe(
      shopSourceUrl("Animalia", "2026-12-17"),
    );
    expect(shopSourceUrl("Zoo Market", "2026-12-17")).not.toBe(
      shopSourceUrl("Zoo Market", "2026-12-18"),
    );
  });
});

describe("a draft put away and taken back", () => {
  it("comes back as it was typed", () => {
    const draft = aFilledDraft();
    const back = parseStoredDraft(serializeDraft(draft));

    expect(back?.brand).toBe(draft.brand);
    expect(back?.barcode).toBe(draft.barcode);
    expect(back?.recipe.ingredients.map((line) => line.name)).toEqual(
      draft.recipe.ingredients.map((line) => line.name),
    );
    expect(back?.analyticalConstituents.protein).toBe(26);
  });

  it("is data: anything that is not a draft is nothing", () => {
    expect(parseStoredDraft(null)).toBeNull();
    expect(parseStoredDraft("{")).toBeNull();
    expect(parseStoredDraft('{"brand": 4}')).toBeNull();
    expect(parseStoredDraft('{"species":"horse"}')).toBeNull();
  });
});

describe("draftFromExtraction", () => {
  it("fills the form with what was read, and keeps the address as the source", () => {
    const read: ProductDraft = {
      brand: "Marca",
      name: "Crocchette",
      species: "cat",
      form: "dry",
      lifeStage: "adult",
      category: "dry_complete",
      targets: [],
      recipe: {
        ingredients: [
          {
            name: "Pollo",
            position: 1,
            category: "named_meat",
            isNamedSource: true,
          },
        ],
        declaredPercentageCoverage: 0,
      },
      analyticalConstituents: { basis: "per_100g", protein: 30 },
      sources: [
        {
          url: "https://shop.example.com/x",
          retrievedAt: NOW.toISOString(),
          kind: "other",
        },
      ],
    };

    const values = draftFromExtraction(read);

    expect(values.brand).toBe("Marca");
    expect(values.species).toBe("cat");
    expect(values.sources[0]?.url).toBe("https://shop.example.com/x");
    // Nobody typed a barcode, and the draft invented none.
    expect(values.barcode).toBeUndefined();
  });
});

describe("decimalFromInput", () => {
  it("reads the comma of whoever types in Italian", () => {
    expect(decimalFromInput("12,5")).toBe(12.5);
    expect(decimalFromInput("12.5")).toBe(12.5);
  });

  it("calls an empty field «not declared», which is no field and not a zero", () => {
    expect(decimalFromInput("")).toBeUndefined();
    expect(decimalFromInput("  ")).toBeUndefined();
  });

  it("hands text that is not a number to the schema, which says so", () => {
    expect(decimalFromInput("tanto")).toBe("tanto");
  });
});

describe("a number still being typed", () => {
  it("keeps «12,» as typed instead of swallowing the comma", () => {
    expect(decimalFromInput("12,")).toBe("12,");
    expect(decimalFromInput("12,50")).toBe("12,50");
  });

  it("is read as a number when the draft is made ready", () => {
    const draft = aFilledDraft();
    const typed = {
      ...draft,
      // What the form holds while somebody is still typing: text in a number's
      // place, which a screen cannot tell the type about.
      analyticalConstituents: JSON.parse(
        '{"basis":"per_100g","protein":"26,50","fat":14}',
      ),
    };
    expect(readyDraft(typed).analyticalConstituents.protein).toBe(26.5);
  });
});
