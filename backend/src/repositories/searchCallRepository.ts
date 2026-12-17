/**
 * The ledger of the web search, as Mongo keeps it: `nv_search_calls`.
 *
 * The twin of `nv_ai_calls`, with the same document (see `callLedger.ts`). The one
 * thing that differs is what fills the cost: Exa declares none in its answer, so the
 * number here is `estimatedCostUsd`, from a tariff of the configuration, and never
 * `costUsd`.
 */
import type { Db } from "mongodb";
import {
  createCallLedger,
  type Call,
  type CallLedger,
  type NewCall,
} from "./callLedger.js";
import { COLLECTIONS } from "./collections.js";

/** The only thing a search provider is ever asked to do. */
export const SEARCH_OPERATIONS = ["search"] as const;

export type SearchOperation = (typeof SEARCH_OPERATIONS)[number];

/** A call as the service writes it. */
export type NewSearchCall = NewCall<SearchOperation>;

/** A call as the service reads it back. */
export type SearchCall = Call<SearchOperation>;

/** Everything the service does with the ledger. */
export type SearchCallRepository = CallLedger<SearchOperation>;

/** The repository of `nv_search_calls`. */
export function createSearchCallRepository(db: Db): SearchCallRepository {
  return createCallLedger<SearchOperation>(db, COLLECTIONS.searchCalls);
}
