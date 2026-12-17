/**
 * The ledger of what the AI cost us, as Mongo keeps it: `nv_ai_calls`.
 *
 * The shape and the code are `callLedger.ts`, shared with the ledger of the web
 * search; this file says only what is specific to the model — the three things it is
 * ever asked to do.
 */
import type { Db } from "mongodb";
import {
  CALL_OUTCOMES,
  createCallLedger,
  type Call,
  type CallLedger,
  type CallOutcome,
  type NewCall,
} from "./callLedger.js";
import { COLLECTIONS } from "./collections.js";

/** The four things the AI is ever asked to do. */
export const AI_OPERATIONS = [
  "searchProduct",
  "extractRecipe",
  "writeRationale",
  // The scanning screen: one dirty camera reading into a brand and a name.
  "refineScanText",
] as const;

export type AiOperation = (typeof AI_OPERATIONS)[number];

/** How a call went. */
export const AI_OUTCOMES = CALL_OUTCOMES;

export type AiOutcome = CallOutcome;

/** A call as the service writes it. */
export type NewAiCall = NewCall<AiOperation>;

/** A call as the service reads it back. */
export type AiCall = Call<AiOperation>;

/** Everything the service does with the ledger. */
export type AiCallRepository = CallLedger<AiOperation>;

/** The repository of `nv_ai_calls`. */
export function createAiCallRepository(db: Db): AiCallRepository {
  return createCallLedger<AiOperation>(db, COLLECTIONS.aiCalls);
}
