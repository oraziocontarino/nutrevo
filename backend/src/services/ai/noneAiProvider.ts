/**
 * The provider that answers nothing, and is the default.
 *
 * `NUTREVO_AI_PROVIDER=none` is what runs while no AI licence has been bought. It is
 * not a degraded `fake`: it is the only provider that never puts a product in front
 * of a person that it did not read off a real label. The fake stays, because
 * development and the tests need a deterministic catalogue, but a catalogue of
 * invented boxes must never be what answers somebody who scanned a real one.
 *
 * What each operation does, and why:
 *
 *  - `searchProduct` answers an **empty list**, always. `lookupService` already reads
 *    that as `not_found`, which is exactly the truth: the search happened and found
 *    nothing. It is not a failure, so it is not an error.
 *  - `extractRecipe` is unreachable — there is never a candidate to extract — but it
 *    fails in one declared way rather than falling over somewhere unexpected.
 *  - `writeRationale` **is** reachable: a product already in the catalogue that has no
 *    evaluation yet gets scored, and the score wants a sentence. The sentence this
 *    provider returns is built from the score and states a fact: the engine computed
 *    the grade on the seven criteria and nobody wrote a commentary. An evaluation born
 *    this way carries `rationaleSource: "engine"`, so the sheet never claims an AI
 *    wrote something it did not.
 */
import type { Product, ScoreResult } from "@nutrevo/contracts";
import { AppError } from "../../plugins/errorHandler.js";
import type { AiProvider } from "./aiProvider.js";

/** How the ledger names this provider. */
export const NONE_PROVIDER_NAME = "none";

/** There is no model: the field is not optional, so it says so. */
export const NONE_PROVIDER_MODEL = "none";

/**
 * The sentence an evaluation gets when no AI wrote one.
 *
 * Built from the score and from nothing else: no clock, no randomness, no prose that
 * could be mistaken for a judgement somebody formed. Same score in, same sentence out.
 */
export function engineRationale(
  product: Pick<Product, "brand" | "name" | "species" | "form">,
  scoreResult: ScoreResult,
): string {
  return (
    `${product.brand} ${product.name} ottiene ` +
    `${String(scoreResult.overallScore)}/100 (${scoreResult.grade}). ` +
    "Il punteggio è calcolato dal motore deterministico sui sette criteri, " +
    "che restano consultabili uno per uno. Nessuna motivazione discorsiva " +
    "accompagna questa valutazione."
  );
}

/** Builds the provider. It takes nothing, and it reaches nothing. */
export function createNoneAiProvider(): AiProvider {
  return {
    name: NONE_PROVIDER_NAME,
    model: NONE_PROVIDER_MODEL,
    rationaleSource: "engine",

    async searchProduct() {
      // Nothing found, and that is the whole answer. `lookupService` turns an empty
      // list into `not_found`; inventing an error here would turn «non trovato» into
      // «qualcosa si è rotto», which is a different sentence for the user.
      return [];
    },

    async extractRecipe() {
      // Unreachable while `searchProduct` answers nothing, and declared anyway: a
      // path that cannot happen must still fail in a named way if it ever does.
      throw new AppError("ai_unavailable", {
        detail: "No AI provider is configured, so nothing can be extracted",
      });
    },

    async writeRationale(product, scoreResult) {
      return engineRationale(product, scoreResult);
    },
  };
}
