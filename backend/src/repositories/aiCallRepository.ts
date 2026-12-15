/**
 * The ledger of what the AI cost us, as Mongo keeps it.
 *
 * One row per call: provider, model, operation, how long it took, how it went, and the
 * cost when the API declares one. That is the whole document, and it is deliberately
 * the whole document:
 *
 *  - **never the key**, under any name, not even redacted;
 *  - **never the body of the answer**, so a page the AI quoted cannot end up stored
 *    here and read back later as if it were ours.
 *
 * What a failure was is kept as a short stable key (`ai_invalid_response`), not as the
 * message of an exception.
 */
import type { Collection, Db } from "mongodb";
import { COLLECTIONS } from "./collections.js";
import { idOf, newObjectId } from "./documentId.js";

/** The three things the AI is ever asked to do. */
export const AI_OPERATIONS = [
  "searchProduct",
  "extractRecipe",
  "writeRationale",
] as const;

export type AiOperation = (typeof AI_OPERATIONS)[number];

/** How a call went. */
export const AI_OUTCOMES = [
  "ok",
  "invalid_response",
  "unavailable",
  "failed",
] as const;

export type AiOutcome = (typeof AI_OUTCOMES)[number];

/** A call as the collection stores it. */
interface AiCallDocument {
  _id: ReturnType<typeof newObjectId>;
  provider: string;
  model: string;
  operation: AiOperation;
  durationMs: number;
  outcome: AiOutcome;
  /** Only when the API declares one. Never guessed. */
  costUsd?: number;
  createdAt: Date;
}

/** A call as the service writes it. */
export interface NewAiCall {
  readonly provider: string;
  readonly model: string;
  readonly operation: AiOperation;
  readonly durationMs: number;
  readonly outcome: AiOutcome;
  readonly costUsd?: number;
}

/** A call as the service reads it back. */
export interface AiCall extends NewAiCall {
  readonly id: string;
  readonly createdAt: Date;
}

/** The document as the service reads it. */
function toAiCall(document: AiCallDocument): AiCall {
  return {
    id: idOf(document),
    provider: document.provider,
    model: document.model,
    operation: document.operation,
    durationMs: document.durationMs,
    outcome: document.outcome,
    ...(document.costUsd === undefined ? {} : { costUsd: document.costUsd }),
    createdAt: document.createdAt,
  };
}

/** Everything the service does with the ledger. */
export interface AiCallRepository {
  insert(call: NewAiCall, now?: Date): Promise<AiCall>;
  /** The most recent calls, newest first. Read by the tests and by an operator. */
  recent(limit: number): Promise<AiCall[]>;
  count(): Promise<number>;
}

/** The repository of `nv_ai_calls`. */
export function createAiCallRepository(db: Db): AiCallRepository {
  const collection: Collection<AiCallDocument> = db.collection(
    COLLECTIONS.aiCalls,
  );

  return {
    async insert(call, now = new Date()) {
      const document: AiCallDocument = {
        _id: newObjectId(),
        provider: call.provider,
        model: call.model,
        operation: call.operation,
        durationMs: call.durationMs,
        outcome: call.outcome,
        ...(call.costUsd === undefined ? {} : { costUsd: call.costUsd }),
        createdAt: now,
      };

      await collection.insertOne(document);
      return toAiCall(document);
    },

    async recent(limit) {
      const documents = await collection
        .find({})
        .sort({ createdAt: -1, _id: -1 })
        .limit(limit)
        .toArray();

      return documents.map(toAiCall);
    },

    async count() {
      return collection.countDocuments({});
    },
  };
}
