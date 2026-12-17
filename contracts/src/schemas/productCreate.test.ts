/**
 * Cataloguing a product by hand: what the contract accepts and what it refuses.
 *
 * The two rules that matter are the ones a person typing in a shop gets wrong: a
 * barcode with a wrong last digit, and a product with no word on where it was read.
 */
import { describe, expect, it } from "vitest";
import {
  CreateProductRequestSchema,
  ExtractProductRequestSchema,
} from "./productAdmin.js";

/** A request the contract accepts, to be spoiled one field at a time. */
function aRequest(overrides: Record<string, unknown> = {}) {
  return {
    brand: "Buona Crocchetta",
    name: "Adult Chicken",
    species: "dog",
    form: "dry",
    lifeStage: "adult",
    category: "dry_complete",
    targets: [],
    barcode: "4006381333931",
    recipe: {
      ingredients: [
        {
          name: "Carne fresca di pollo",
          position: 1,
          category: "named_meat",
          isNamedSource: true,
          percentage: 30,
        },
      ],
      declaredPercentageCoverage: 100,
    },
    analyticalConstituents: { basis: "per_100g", protein: 26, fat: 14 },
    sources: [
      {
        url: "https://shop.example.com/adult-chicken",
        retrievedAt: "2026-12-17T10:00:00.000Z",
        kind: "retailer",
      },
    ],
    ...overrides,
  };
}

describe("CreateProductRequestSchema", () => {
  it("accepts a complete product", () => {
    expect(CreateProductRequestSchema.safeParse(aRequest()).success).toBe(true);
  });

  it("accepts a product without a barcode, because not every box has one", () => {
    const { barcode: _omitted, ...rest } = aRequest();
    expect(CreateProductRequestSchema.safeParse(rest).success).toBe(true);
  });

  it("refuses a barcode whose last digit is wrong, with the key that says what to do", () => {
    const result = CreateProductRequestSchema.safeParse(
      aRequest({ barcode: "4006381333932" }),
    );
    expect(result.success).toBe(false);
    if (!result.success) {
      const issue = result.error.issues.find(
        (entry) => entry.path[0] === "barcode",
      );
      // Il messaggio di uno schema è una chiave, non una frase: le parole sono di
      // `@nutrevo/i18n`.
      expect(issue?.message).toBe("productAdmin.gtin.checkDigit");
    }
  });

  it("refuses a product that says nothing about where it was read", () => {
    const result = CreateProductRequestSchema.safeParse(
      aRequest({ sources: [] }),
    );
    expect(result.success).toBe(false);
  });
});

describe("ExtractProductRequestSchema", () => {
  it("takes an absolute http address and nothing else", () => {
    expect(
      ExtractProductRequestSchema.safeParse({ url: "https://a.example/p" })
        .success,
    ).toBe(true);
    expect(
      ExtractProductRequestSchema.safeParse({ url: "ftp://a.example/p" })
        .success,
    ).toBe(false);
    expect(
      ExtractProductRequestSchema.safeParse({ url: "pippo" }).success,
    ).toBe(false);
  });
});
