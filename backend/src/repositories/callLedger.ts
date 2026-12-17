/**
 * The ledger of what the outside services cost us, as Mongo keeps it — one shape for
 * the two of them, because the panel reads them side by side.
 *
 * `nv_ai_calls` (the model) and `nv_search_calls` (the web search) are the same
 * document and the same code. One row per call: provider, model, operation, how long
 * it took, how it went, the HTTP status when the service refused, and the cost. That
 * is the whole document, and it is deliberately the whole document:
 *
 *  - **never the key**, under any name, not even redacted;
 *  - **never the body of the answer**, so a page the service quoted cannot end up
 *    stored here and read back later as if it were ours.
 *
 * **Two costs, never one.** `costUsd` is what the provider **declared** in its own
 * answer; `estimatedCostUsd` is what **we** worked out from a tariff in the
 * configuration. A row carries one of them or neither, and the summary keeps them in
 * two columns: a sum of a fact and a guess is a number nobody can decide with.
 *
 * What a failure was is kept as a short stable key (`unavailable`), not as the
 * message of an exception.
 */
import type { Collection, Db } from "mongodb";
import type { CollectionName } from "./collections.js";
import { idOf, newObjectId } from "./documentId.js";

/** How a call went. */
export const CALL_OUTCOMES = [
  "ok",
  "invalid_response",
  "unavailable",
  "failed",
] as const;

export type CallOutcome = (typeof CALL_OUTCOMES)[number];

/** A call as the collection stores it. */
interface CallDocument<Operation extends string> {
  _id: ReturnType<typeof newObjectId>;
  provider: string;
  model: string;
  operation: Operation;
  durationMs: number;
  outcome: CallOutcome;
  /** The status the service answered, when it answered one and it was not a success. */
  httpStatus?: number;
  /**
   * `path:code` of what a refused answer got wrong, when it was refused by a schema.
   * Where it was wrong and never what it said: see `services/ai/issues.ts`.
   */
  rejectedFields?: string[];
  /** Only when the API declares one. Never guessed. */
  costUsd?: number;
  /** Only when we worked it out from a tariff. Never mixed with `costUsd`. */
  estimatedCostUsd?: number;
  createdAt: Date;
}

/** A call as the service writes it. */
export interface NewCall<Operation extends string> {
  readonly provider: string;
  readonly model: string;
  readonly operation: Operation;
  readonly durationMs: number;
  readonly outcome: CallOutcome;
  readonly httpStatus?: number;
  readonly rejectedFields?: readonly string[];
  readonly costUsd?: number;
  readonly estimatedCostUsd?: number;
}

/** A call as the service reads it back. */
export interface Call<Operation extends string> extends NewCall<Operation> {
  readonly id: string;
  readonly createdAt: Date;
}

/** The half-open interval `[from, to)` a summary is counted over. */
export interface UsageWindow {
  readonly from: Date;
  readonly to: Date;
}

/** What a window of the ledger adds up to. */
export interface CallSummary {
  readonly calls: number;
  /** Every call whose outcome was not `ok`. */
  readonly failedCalls: number;
  /** The sum of what providers declared. */
  readonly declaredCostUsd: number;
  /** The sum of what we estimated. Kept apart from the line above. */
  readonly estimatedCostUsd: number;
  /** The calls that carry a cost of either kind. */
  readonly costedCalls: number;
  readonly lastCallAt: Date | null;
}

/** A refusal that says the service has stopped answering us. */
export interface Refusal {
  readonly httpStatus: number;
  readonly at: Date;
}

/** Everything the services do with one ledger. */
export interface CallLedger<Operation extends string> {
  insert(call: NewCall<Operation>, now?: Date): Promise<Call<Operation>>;
  /** The most recent calls, newest first. Read by the tests and by an operator. */
  recent(limit: number): Promise<Call<Operation>[]>;
  count(): Promise<number>;
  /** Adds up the calls of these providers inside the window. */
  summarize(
    providers: readonly string[],
    window: UsageWindow,
  ): Promise<CallSummary>;
  /**
   * The newest refusal with one of these statuses that **no later success has
   * answered**, or `null`. A call that went through afterwards clears it: the signal
   * is «the service is refusing us now», not «it once did».
   */
  openRefusal(
    providers: readonly string[],
    statuses: readonly number[],
  ): Promise<Refusal | null>;
}

/** The document as the service reads it. */
function toCall<Operation extends string>(
  document: CallDocument<Operation>,
): Call<Operation> {
  return {
    id: idOf(document),
    provider: document.provider,
    model: document.model,
    operation: document.operation,
    durationMs: document.durationMs,
    outcome: document.outcome,
    ...(document.httpStatus === undefined
      ? {}
      : { httpStatus: document.httpStatus }),
    ...(document.rejectedFields === undefined
      ? {}
      : { rejectedFields: document.rejectedFields }),
    ...(document.costUsd === undefined ? {} : { costUsd: document.costUsd }),
    ...(document.estimatedCostUsd === undefined
      ? {}
      : { estimatedCostUsd: document.estimatedCostUsd }),
    createdAt: document.createdAt,
  };
}

/** The ledger of one collection. */
export function createCallLedger<Operation extends string>(
  db: Db,
  name: CollectionName,
): CallLedger<Operation> {
  const collection: Collection<CallDocument<Operation>> = db.collection(name);

  return {
    async insert(call, now = new Date()) {
      const document: CallDocument<Operation> = {
        _id: newObjectId(),
        provider: call.provider,
        model: call.model,
        operation: call.operation,
        durationMs: call.durationMs,
        outcome: call.outcome,
        ...(call.httpStatus === undefined
          ? {}
          : { httpStatus: call.httpStatus }),
        ...(call.rejectedFields === undefined
          ? {}
          : { rejectedFields: [...call.rejectedFields] }),
        ...(call.costUsd === undefined ? {} : { costUsd: call.costUsd }),
        ...(call.estimatedCostUsd === undefined
          ? {}
          : { estimatedCostUsd: call.estimatedCostUsd }),
        createdAt: now,
      };

      await collection.insertOne(document);
      return toCall(document);
    },

    async recent(limit) {
      const documents = await collection
        .find({})
        .sort({ createdAt: -1, _id: -1 })
        .limit(limit)
        .toArray();

      return documents.map(toCall);
    },

    async count() {
      return collection.countDocuments({});
    },

    async summarize(providers, window) {
      const [row] = await collection
        .aggregate<{
          calls: number;
          failedCalls: number;
          declaredCostUsd: number;
          estimatedCostUsd: number;
          costedCalls: number;
          lastCallAt: Date;
        }>([
          {
            $match: {
              provider: { $in: [...providers] },
              createdAt: { $gte: window.from, $lt: window.to },
            },
          },
          {
            $group: {
              _id: null,
              calls: { $sum: 1 },
              failedCalls: {
                $sum: { $cond: [{ $eq: ["$outcome", "ok"] }, 0, 1] },
              },
              declaredCostUsd: { $sum: { $ifNull: ["$costUsd", 0] } },
              estimatedCostUsd: { $sum: { $ifNull: ["$estimatedCostUsd", 0] } },
              costedCalls: {
                $sum: {
                  $cond: [
                    {
                      $or: [
                        { $ne: [{ $type: "$costUsd" }, "missing"] },
                        { $ne: [{ $type: "$estimatedCostUsd" }, "missing"] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              lastCallAt: { $max: "$createdAt" },
            },
          },
        ])
        .toArray();

      if (row === undefined) {
        return {
          calls: 0,
          failedCalls: 0,
          declaredCostUsd: 0,
          estimatedCostUsd: 0,
          costedCalls: 0,
          lastCallAt: null,
        };
      }

      return {
        calls: row.calls,
        failedCalls: row.failedCalls,
        declaredCostUsd: row.declaredCostUsd,
        estimatedCostUsd: row.estimatedCostUsd,
        costedCalls: row.costedCalls,
        lastCallAt: row.lastCallAt,
      };
    },

    async openRefusal(providers, statuses) {
      const refusal = await collection.findOne(
        {
          provider: { $in: [...providers] },
          outcome: { $ne: "ok" },
          httpStatus: { $in: [...statuses] },
        },
        { sort: { createdAt: -1, _id: -1 } },
      );
      if (refusal === null || refusal.httpStatus === undefined) {
        return null;
      }

      const answeredSince = await collection.findOne(
        {
          provider: { $in: [...providers] },
          outcome: "ok",
          createdAt: { $gt: refusal.createdAt },
        },
        { projection: { _id: 1 } },
      );
      if (answeredSince !== null) {
        return null;
      }

      return { httpStatus: refusal.httpStatus, at: refusal.createdAt };
    },
  };
}
