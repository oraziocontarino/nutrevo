/**
 * Il cancello del cibo per animali, provato come si prova una regola di dominio: una
 * tabella di prodotti e il verdetto che ciascuno deve ricevere.
 *
 * Due famiglie di casi, e contano per ragioni diverse. I mangimi veri **devono**
 * passare, compresi quelli scritti in una lingua che `classifyIngredient` non legge:
 * respingerne uno vuol dire dare del bugiardo a chi ha il sacco in mano. Le cose che
 * non si mangiano devono essere respinte, perché oggi finirebbero in catalogo con un
 * voto e una motivazione, servite a qualcuno come un fatto.
 */
import { describe, expect, it } from "vitest";
import {
  PET_FOOD_EVIDENCE_THRESHOLD,
  petFoodEvidence,
  type PetFoodEvidenceInput,
} from "./petFood.js";

/** Un prodotto, scritto come lo scrive la catena. */
function aProduct(
  overrides: Partial<PetFoodEvidenceInput> = {},
): PetFoodEvidenceInput {
  return {
    brand: "Senza marca",
    name: "Senza nome",
    recipe: { ingredients: [] },
    analyticalConstituents: {},
    ...overrides,
  };
}

/** Una composizione, dai soli nomi: la famiglia la decide il dominio. */
function ingredients(...names: string[]): PetFoodEvidenceInput["recipe"] {
  return { ingredients: names.map((name) => ({ name })) };
}

describe("un mangime vero passa", () => {
  it("riconosce un secco completo con la sua composizione in italiano", () => {
    const evidence = petFoodEvidence(
      aProduct({
        brand: "Monge",
        name: "Adult Monoproteico",
        recipe: ingredients(
          "Carne fresca di pollo",
          "Riso",
          "Grasso di pollo",
          "Polpa di barbabietola",
        ),
        analyticalConstituents: {
          protein: 32,
          fat: 18,
          fibre: 2.5,
          ash: 7,
          moisture: 8,
        },
      }),
    );

    expect(evidence.isPetFood).toBe(true);
    expect(evidence.score).toBeGreaterThanOrEqual(PET_FOOD_EVIDENCE_THRESHOLD);
  });

  it("riconosce un prodotto con la composizione in francese, che il classificatore non legge", () => {
    // Mezza Open Pet Food Facts è scritta così. Una soglia appoggiata solo sulla
    // quota di righe riconosciute respingerebbe un Orijen vero, ed è l'errore
    // peggiore che questo file possa fare.
    const evidence = petFoodEvidence(
      aProduct({
        brand: "Orijen",
        name: "Cat & Kitten",
        recipe: ingredients(
          "Viande de poulet fraîche",
          "Lentilles rouges",
          "Pois verts",
        ),
        analyticalConstituents: { protein: 40, fat: 20 },
      }),
    );

    expect(evidence.isPetFood).toBe(true);
  });

  it("riconosce un umido senza pannello, dalla sola composizione", () => {
    const evidence = petFoodEvidence(
      aProduct({
        brand: "Almo Nature",
        name: "HFC Natural",
        recipe: ingredients("Filetto di pollo", "Riso", "Brodo di pollo"),
      }),
    );

    expect(evidence.isPetFood).toBe(true);
  });
});

describe("quello che non si mangia viene respinto", () => {
  it("respinge una lampadina con la sua scheda tecnica", () => {
    const evidence = petFoodEvidence(
      aProduct({
        brand: "Luminaria",
        name: "Lampadina LED E27 9W",
        recipe: ingredients("Policarbonato", "Alluminio", "Vetro opalino"),
      }),
    );

    expect(evidence.isPetFood).toBe(false);
    expect(evidence.score).toBeLessThan(PET_FOOD_EVIDENCE_THRESHOLD);
  });

  it("respinge un accessorio, anche quando nomina l'animale", () => {
    // `species_wording` da solo vale uno: il nome dice per chi è, non che cosa è.
    const evidence = petFoodEvidence(
      aProduct({
        brand: "Ferplast",
        name: "Guinzaglio per cani in nylon",
        recipe: ingredients("Nylon", "Acciaio zincato"),
      }),
    );

    expect(evidence.isPetFood).toBe(false);
  });

  it("respinge un prodotto senza niente da leggere", () => {
    expect(petFoodEvidence(aProduct()).isPetFood).toBe(false);
  });
});

describe("il verdetto si può spiegare", () => {
  it("dice quali prove ha trovato e quante righe ha riconosciuto", () => {
    const evidence = petFoodEvidence(
      aProduct({
        brand: "Monge",
        name: "Mangime completo",
        recipe: ingredients("Carne fresca di pollo", "Riso"),
        analyticalConstituents: { ash: 7 },
      }),
    );

    expect(evidence.signals).toContain("pet_food_wording");
    expect(evidence.signals).toContain("crude_ash_declared");
    expect(evidence.recognisedShare).toBe(1);
    expect(evidence.declaredConstituents).toBe(1);
  });

  it("è deterministico: lo stesso prodotto, lo stesso verdetto", () => {
    const product = aProduct({
      brand: "Orijen",
      name: "Cat & Kitten",
      recipe: ingredients("Viande de poulet fraîche"),
      analyticalConstituents: { protein: 40, fat: 20 },
    });

    expect(petFoodEvidence(product)).toEqual(petFoodEvidence(product));
  });
});
