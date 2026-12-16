/**
 * Builders of test data, all of them conforming to `@nutrevo/contracts`.
 *
 * Every builder takes an override object, so a test says only what it cares about
 * and the rest is a product that would pass validation in production. The scores are
 * never written by hand: `anEvaluation` calls `scoreRecipe`, like the service does.
 */
import {
  classifyIngredient,
  isNamedSourceCategory,
  scoreRecipe,
  type AnalyticalConstituents,
  type Evaluation,
  type Ingredient,
  type Product,
  type Recipe,
  type SessionUser,
} from "@nutrevo/contracts";
import { hashPassword } from "../services/passwords.js";
import type { NewProduct } from "../repositories/productRepository.js";
import type { NewUser } from "../repositories/userRepository.js";

/** An instant that does not move, so a test is the same at every run. */
export const FIXED_NOW = new Date("2026-03-14T08:00:00.000Z");

/** One line of a composition, with its family read off the label. */
export function anIngredient(
  name: string,
  position: number,
  overrides: Partial<Omit<Ingredient, "name" | "position">> = {},
): Ingredient {
  const category = overrides.category ?? classifyIngredient(name);

  return {
    name,
    position,
    category,
    isNamedSource: overrides.isNamedSource ?? isNamedSourceCategory(category),
    ...(overrides.percentage === undefined
      ? {}
      : { percentage: overrides.percentage }),
  };
}

/** A plausible dry recipe for a dog. */
export function aRecipe(overrides: Partial<Recipe> = {}): Recipe {
  return {
    ingredients: [
      anIngredient("Carne fresca di pollo", 1, { percentage: 32 }),
      anIngredient("Farina di pollo", 2, { percentage: 18 }),
      anIngredient("Riso integrale", 3, { percentage: 15 }),
      anIngredient("Grasso di pollo", 4),
      anIngredient("Polpa di barbabietola", 5),
      anIngredient("Vitamine", 6),
    ],
    declaredPercentageCoverage: 65,
    ...overrides,
  };
}

/** A plausible analytical panel for a dry complete food. */
export function constituents(
  overrides: Partial<AnalyticalConstituents> = {},
): AnalyticalConstituents {
  return {
    basis: "per_100g",
    protein: 28,
    fat: 15,
    fibre: 2.5,
    ash: 7,
    moisture: 8,
    energyKcalPer100g: 372,
    ...overrides,
  };
}

/** A product, ready to be stored. */
export function aProduct(overrides: Partial<NewProduct> = {}): NewProduct {
  return {
    brand: "Buona Crocchetta",
    name: "Adult Chicken & Rice",
    species: "dog",
    form: "dry",
    lifeStage: "adult",
    category: "dry_complete",
    targets: [],
    recipe: aRecipe(),
    analyticalConstituents: constituents(),
    sources: [
      {
        url: "https://example.com/products/adult-chicken",
        title: "Adult Chicken & Rice — composizione",
        retrievedAt: FIXED_NOW.toISOString(),
        kind: "manufacturer",
      },
    ],
    ...overrides,
  };
}

/** A product with an identity and the two instants, as a route would answer it. */
export function aStoredProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: "6710f2b1c8a4e2b9d1f0a3c7",
    ...aProduct(),
    createdAt: FIXED_NOW.toISOString(),
    updatedAt: FIXED_NOW.toISOString(),
    ...overrides,
  };
}

/**
 * The evaluation of a product, **computed**: the seven criteria, the score and the
 * letter come out of `scoreRecipe`, never out of this file.
 */
export function anEvaluation(
  productId: string,
  product: Pick<
    Product,
    "species" | "form" | "lifeStage" | "recipe" | "analyticalConstituents"
  > = aStoredProduct(),
  overrides: Partial<Omit<Evaluation, "id">> = {},
): Omit<Evaluation, "id" | "createdAt"> {
  const scored = scoreRecipe({
    species: product.species,
    form: product.form,
    lifeStage: product.lifeStage,
    recipe: product.recipe,
    analyticalConstituents: product.analyticalConstituents,
  });

  return {
    productId,
    version: 1,
    overallScore: scored.overallScore,
    grade: scored.grade,
    band: scored.band,
    criteria: scored.criteria,
    additives: scored.additives,
    flags: scored.flags,
    rationale:
      "Pollo fresco in prima posizione e percentuali dichiarate su gran parte della ricetta.",
    rationaleSource: "ai",
    scoringVersion: scored.scoringVersion,
    ...overrides,
  };
}

/** The password every test user signs in with. */
export const TEST_PASSWORD = "una-password-lunga";

/** A user, ready to be stored, with its password already hashed. */
export async function aUser(
  overrides: Partial<NewUser> & { password?: string } = {},
): Promise<NewUser> {
  const { password, ...rest } = overrides;

  return {
    email: "sara@example.com",
    displayName: "Sara",
    role: "user",
    passwordHash: await hashPassword(password ?? TEST_PASSWORD),
    ...rest,
  };
}

/** A user as a route answers it. */
export function aSessionUser(
  overrides: Partial<SessionUser> = {},
): SessionUser {
  return {
    id: "6710f2b1c8a4e2b9d1f0a3c8",
    email: "sara@example.com",
    displayName: "Sara",
    role: "user",
    hasPassword: true,
    linkedProviders: [],
    ...overrides,
  };
}
