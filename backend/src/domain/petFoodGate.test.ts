/**
 * Il cancello, misurato su quello che davvero entra in catalogo.
 *
 * `petFoodEvidence` ha i suoi test di tabella in `contracts/src/domain/`. Questo prova
 * l'altra metà della cosa, che è la metà che si rompe in silenzio: **tutto quello che
 * le sorgenti vere producono deve passare**. Il seed è il catalogo di esempio, e Open
 * Pet Food Facts è la sorgente che oggi dà prodotti veri senza spendere un token.
 *
 * Se uno di questi fallisce, la soglia è sbagliata e si corregge la soglia: un
 * mangime respinto è un utente a cui diciamo che il sacco che ha in mano non è cibo.
 */
import { describe, expect, it } from "vitest";
import { petFoodEvidence } from "@nutrevo/contracts";
import { SEED_PRODUCTS } from "../scripts/seed.js";
import {
  OpffResponseSchema,
  opffToNewProduct,
} from "../services/discovery/index.js";

/**
 * Quello che Open Pet Food Facts risponde, in tre forme che si incontrano davvero.
 *
 * Due portano `en:dry-dog-food`, il tag che fino a ieri nessuno leggeva: ora dal
 * gradino 3 arrivano anche loro, e il cancello deve farli passare.
 */
const OPFF_ANSWERS = {
  "composizione in italiano, pannello completo": {
    status: "success",
    product: {
      code: "8012345678903",
      product_name: "Adult Chicken & Rice",
      brands: "Buona Crocchetta",
      categories_tags: ["en:dog-food", "en:dry-dog-food"],
      ingredients_text:
        "Carne fresca di pollo (32%), farina di pollo, riso integrale, grasso di pollo",
      nutrition_data_per: "100g",
      nutriments: {
        proteins_100g: 28,
        fat_100g: 14,
        fiber_100g: 2.5,
        "energy-kcal_100g": 360,
      },
    },
  },
  "composizione in francese, che il classificatore non legge": {
    status: "success",
    product: {
      code: "0064992280543",
      product_name: "Cat & Kitten",
      brands: "Orijen",
      categories_tags: ["en:cat-food", "en:dry-cat-food"],
      ingredients_text:
        "Viande de poulet fraîche (18%), viande de dinde fraîche (7%), lentilles rouges, pois verts",
      nutrition_data_per: "100g",
      nutriments: { proteins_100g: 40, fat_100g: 20 },
    },
  },
  "composizione in inglese, senza nessun valore dichiarato": {
    status: "success",
    product: {
      code: "5021265001200",
      product_name: "Complete Adult Dog",
      brands: "Burns",
      categories_tags: ["en:dog-food", "en:dry-dog-food"],
      ingredients_text: "Brown rice, chicken meal, oats, peas",
    },
  },
};

describe("i prodotti del seed passano tutti il cancello", () => {
  for (const entry of SEED_PRODUCTS) {
    it(`${entry.brand} ${entry.name}`, () => {
      const evidence = petFoodEvidence({
        brand: entry.brand,
        name: entry.name,
        recipe: {
          ingredients: entry.ingredients.map((ingredient) => ({
            name: ingredient.name,
          })),
        },
        analyticalConstituents: entry.constituents,
      });

      expect(evidence.isPetFood, JSON.stringify(evidence)).toBe(true);
    });
  }
});

describe("i prodotti di Open Pet Food Facts passano tutti il cancello", () => {
  for (const [label, answer] of Object.entries(OPFF_ANSWERS)) {
    it(label, () => {
      const product = opffToNewProduct(OpffResponseSchema.parse(answer), {
        barcode: answer.product.code,
        baseUrl: "https://world.openpetfoodfacts.org",
        now: new Date("2026-12-16T00:00:00.000Z"),
      });

      expect(product, "il prodotto deve essere costruito").not.toBeNull();
      if (product === null) {
        return;
      }

      // Lo step 3 ha già il suo cancello, quello dei tag `en:cat-food`: quello che
      // ne esce non deve essere respinto una seconda volta da questo.
      expect(
        petFoodEvidence(product).isPetFood,
        JSON.stringify(petFoodEvidence(product)),
      ).toBe(true);
    });
  }
});
