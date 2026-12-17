/**
 * Public surface of `@nutrevo/contracts`.
 *
 * The schemas and the types derived from them with `z.infer`, plus the pure domain
 * rules that frontend and backend share. The OpenAPI registry and the generator are
 * left out on purpose: they are build time only, and live in `registry.ts` and
 * `openapi.ts`.
 */
export * from "./schemas/index.js";
export * from "./domain/ingredients.js";
export * from "./domain/petFood.js";
export * from "./domain/grade.js";
export * from "./domain/scoring.js";
export * from "./domain/pet.js";
export * from "./domain/gtin.js";
export * from "./domain/validationMessage.js";
