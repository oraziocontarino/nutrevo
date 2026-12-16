/**
 * The search for a product, orchestrated: catalogue first, AI second.
 *
 * The order is the whole point, and it is an order about money. **The database is
 * asked first, always.** A product that is already in the catalogue is served without
 * a single call to the AI, because every AI call is paid for. Only what the catalogue
 * does not know reaches the provider.
 *
 * What happens after that is the four outcomes of `LookupResult`:
 *
 *   catalogue hit            → `resolved`, no AI at all
 *   one candidate, confident → extract, score, register → `resolved`
 *   several candidates       → at most three → `candidates`, the user chooses
 *   nothing                  → `not_found`, and only ever that: the AI looked
 *   a failure                → `failed`, with the reason, on the row and in the body
 *
 * The search itself runs **behind** the answer: `createLookup` writes a `pending` row,
 * starts the work through the injected `TaskRunner` and answers at once. In a test the
 * runner is the inline one, so the work is finished before `run` resolves and nothing
 * is ever waited on by the clock.
 *
 * And `createLookup` carries the only cost guard of the service: so many searches per
 * user per window, counted on `nv_lookups`. It is the one operation with a marginal
 * cost; leaving it open means paying for everybody's searches.
 */
import type {
  CandidateChoice,
  CreateLookupRequest,
  Evaluation,
  LookupFailureReason,
  LookupResult,
  Product,
  ProductCandidate,
  SessionUser,
} from "@nutrevo/contracts";
import type { LookupConfig } from "../config.js";
import { AppError, isAppError } from "../plugins/errorHandler.js";
import type {
  NewProduct,
  OwnedLookup,
  Repositories,
} from "../repositories/index.js";
import { fromScoreResult, scoreProduct } from "../domain/evaluationBuilder.js";
import type { AiExtraction, AiProvider } from "./ai/index.js";
import type { TaskRunner } from "./taskRunner.js";

/**
 * A single candidate this confident is «the» product. Below it, or with company, the
 * user is asked instead of being guessed at.
 */
export const EXACT_MATCH_CONFIDENCE = 0.8;

/** A product and the judgement that goes with it. */
interface Resolved {
  readonly product: Product;
  readonly evaluation: Evaluation;
}

/** What the service is built on. */
export interface LookupServiceOptions {
  readonly repositories: Repositories;
  readonly ai: AiProvider;
  readonly taskRunner: TaskRunner;
  readonly lookups: LookupConfig;
}

/** Everything the routes of the `lookups` tag do. */
export interface LookupService {
  createLookup(
    user: SessionUser,
    request: CreateLookupRequest,
    now?: Date,
  ): Promise<LookupResult>;
  getLookup(
    user: SessionUser,
    lookupId: string,
    now?: Date,
  ): Promise<LookupResult>;
  selectLookupCandidate(
    user: SessionUser,
    lookupId: string,
    choice: CandidateChoice,
    now?: Date,
  ): Promise<LookupResult>;
}

/** Why a thrown failure made the search give up, as the contract spells it. */
export function failureReasonOf(error: unknown): LookupFailureReason {
  if (isAppError(error)) {
    if (error.code === "ai_unavailable") {
      return "ai_unavailable";
    }
    if (error.code === "ai_invalid_response") {
      return "ai_invalid_response";
    }
  }

  return "extraction_failed";
}

/** The problem a failed lookup corresponds to, for the one route allowed to say so. */
function errorForReason(reason: LookupFailureReason): AppError {
  switch (reason) {
    case "ai_unavailable":
    case "timeout":
      return new AppError("ai_unavailable");
    case "ai_invalid_response":
      return new AppError("ai_invalid_response");
    case "extraction_failed":
      return new AppError("ai_invalid_response");
  }
}

/** What the AI extracted, as the catalogue stores it. */
function toNewProduct(extraction: AiExtraction): NewProduct {
  return {
    brand: extraction.brand,
    name: extraction.name,
    species: extraction.species,
    form: extraction.form,
    lifeStage: extraction.lifeStage,
    category: extraction.category,
    // The extraction does not read the claims of the label yet: an empty array says
    // «none declared», which is the truth until the AI is taught to look for them.
    targets: [],
    recipe: extraction.recipe,
    analyticalConstituents: extraction.analyticalConstituents,
    sources: extraction.sources,
    ...(extraction.barcode === undefined
      ? {}
      : { barcode: extraction.barcode }),
    ...(extraction.imageUrl === undefined
      ? {}
      : { imageUrl: extraction.imageUrl }),
  };
}

/** Builds the service. */
export function createLookupService(
  options: LookupServiceOptions,
): LookupService {
  const { repositories, ai, taskRunner } = options;

  /** When a lookup opened now would be dropped. */
  function expiryFrom(now: Date): Date {
    return new Date(now.getTime() + options.lookups.ttlMinutes * 60_000);
  }

  /** Refuses the call when this user has already spent their window. */
  async function guardCost(userId: string, now: Date): Promise<void> {
    const since = new Date(
      now.getTime() - options.lookups.rateWindowMinutes * 60_000,
    );
    const used = await repositories.lookups.countForUserSince(userId, since);

    if (used >= options.lookups.rateLimit) {
      throw new AppError("rate_limited", {
        detail:
          `At most ${String(options.lookups.rateLimit)} searches every ` +
          `${String(options.lookups.rateWindowMinutes)} minutes`,
      });
    }
  }

  /** The product the catalogue already knows, by barcode first and then by text. */
  async function fromCatalogue(
    request: CreateLookupRequest,
  ): Promise<Product | null> {
    if (request.barcode !== undefined) {
      const byBarcode = await repositories.products.byBarcode(request.barcode);
      if (byBarcode !== null) {
        return byBarcode;
      }
    }

    if (request.query === undefined) {
      return null;
    }

    const page = await repositories.products.list({
      page: 1,
      pageSize: 1,
      search: request.query,
      ...(request.species === undefined ? {} : { species: request.species }),
    });

    return page.items[0] ?? null;
  }

  /**
   * Scores a product and registers the judgement, asking the AI only for the
   * sentence — and not even for that when the product already has one.
   */
  async function evaluate(product: Product): Promise<Resolved> {
    const existing = await repositories.evaluations.currentForProduct(
      product.id,
    );
    if (existing !== null) {
      return { product, evaluation: existing };
    }

    const scored = scoreProduct(product);
    const rationale = await ai.writeRationale(product, scored);

    // The additives the engine recognised become cards of their own: an additive is
    // an entity, not a string inside an evaluation.
    for (const additive of scored.additives) {
      await repositories.additives.upsert(additive);
    }

    const evaluation = await repositories.evaluations.upsertFirstVersion(
      fromScoreResult(scored, {
        productId: product.id,
        rationale,
        // Whoever actually wrote that sentence says so: the provider that only
        // states what the engine computed credits `engine`, not `ai`.
        rationaleSource: ai.rationaleSource,
        version: 1,
      }),
    );

    return { product, evaluation };
  }

  /** Extracts one candidate, registers it and judges it. */
  async function registerCandidate(
    candidate: ProductCandidate,
  ): Promise<Resolved> {
    const extraction = await ai.extractRecipe(candidate);
    const product = await repositories.products.upsertByIdentity(
      toNewProduct(extraction),
    );

    return evaluate(product);
  }

  /** The `LookupResult` a stored row corresponds to. */
  async function resultOf(owned: OwnedLookup): Promise<LookupResult> {
    const { lookup } = owned;

    switch (lookup.status) {
      case "pending":
        return { status: "pending", lookupId: lookup.id };

      case "candidates":
        return {
          status: "candidates",
          lookupId: lookup.id,
          candidates: lookup.candidates ?? [],
        };

      // `not_found` means one thing and one thing only: the AI looked and the
      // product is not there. A search that broke is `failed`, with the reason the
      // row kept — reading a lookup still succeeds, it is the lookup that failed,
      // so this is a body and not an HTTP error.
      case "not_found":
        return { status: "not_found", lookupId: lookup.id };

      case "failed":
        return {
          status: "failed",
          lookupId: lookup.id,
          failureReason: lookup.failureReason ?? "extraction_failed",
        };

      case "resolved": {
        const { productId, evaluationId } = lookup;
        if (productId === undefined || evaluationId === undefined) {
          throw new AppError("internal_error");
        }

        const [product, evaluation] = await Promise.all([
          repositories.products.byId(productId),
          repositories.evaluations.byId(evaluationId),
        ]);

        if (product === null || evaluation === null) {
          throw new AppError("internal_error");
        }

        return { status: "resolved", lookupId: lookup.id, product, evaluation };
      }
    }
  }

  /** Loads a lookup, refusing it to anybody but its owner. */
  async function own(
    user: SessionUser,
    lookupId: string,
    now: Date,
  ): Promise<OwnedLookup> {
    const owned = await repositories.lookups.byId(lookupId);

    // Somebody else's lookup is answered exactly like one that does not exist: a
    // `403` would confirm that the search is there, and that is nobody's business.
    if (owned === null || owned.userId !== user.id) {
      throw new AppError("lookup_not_found");
    }

    if (new Date(owned.lookup.expiresAt).getTime() <= now.getTime()) {
      throw new AppError("lookup_expired");
    }

    return owned;
  }

  /** The search itself. It never throws: it writes what happened onto the row. */
  async function runSearch(
    lookupId: string,
    known: Product | null,
    request: CreateLookupRequest,
  ): Promise<void> {
    try {
      if (known !== null) {
        // In the catalogue but never judged: it is scored here, and the AI is only
        // asked for the sentence. No search, no extraction.
        const resolved = await evaluate(known);
        await repositories.lookups.settle(lookupId, {
          status: "resolved",
          productId: resolved.product.id,
          evaluationId: resolved.evaluation.id,
        });
        return;
      }

      const candidates = await ai.searchProduct(request);

      if (candidates.length === 0) {
        await repositories.lookups.settle(lookupId, { status: "not_found" });
        return;
      }

      const only = candidates.length === 1 ? candidates[0] : undefined;
      if (only !== undefined && only.confidence >= EXACT_MATCH_CONFIDENCE) {
        const resolved = await registerCandidate(only);
        await repositories.lookups.settle(lookupId, {
          status: "resolved",
          productId: resolved.product.id,
          evaluationId: resolved.evaluation.id,
        });
        return;
      }

      // `searchProduct` has already cut the list to three; this says so where it is
      // read, so the promise of the contract does not rest on another file.
      await repositories.lookups.settle(lookupId, {
        status: "candidates",
        candidates: candidates.slice(0, 3),
      });
    } catch (error) {
      await repositories.lookups.settle(lookupId, {
        status: "failed",
        failureReason: failureReasonOf(error),
      });
    }
  }

  return {
    async createLookup(user, request, now = new Date()) {
      await guardCost(user.id, now);

      const known = await fromCatalogue(request);
      if (known !== null) {
        const evaluation = await repositories.evaluations.currentForProduct(
          known.id,
        );

        if (evaluation !== null) {
          // The whole reason this service exists in this order: a product already
          // judged is served without the AI being touched.
          const owned = await repositories.lookups.insert(
            {
              userId: user.id,
              status: "resolved",
              request,
              expiresAt: expiryFrom(now),
            },
            now,
          );

          await repositories.lookups.settle(owned.lookup.id, {
            status: "resolved",
            productId: known.id,
            evaluationId: evaluation.id,
          });

          return {
            status: "resolved",
            lookupId: owned.lookup.id,
            product: known,
            evaluation,
          };
        }
      }

      const owned = await repositories.lookups.insert(
        {
          userId: user.id,
          status: "pending",
          request,
          expiresAt: expiryFrom(now),
        },
        now,
      );

      await taskRunner.run(() => runSearch(owned.lookup.id, known, request));

      // Under the deferred runner this is still `pending`, which is the answer the
      // client expects. Under the inline one the work is done, and the caller gets
      // the outcome in the same response — same code, no waiting on a clock.
      const settled = await repositories.lookups.byId(owned.lookup.id);
      if (settled === null) {
        return { status: "pending", lookupId: owned.lookup.id };
      }

      if (settled.lookup.status === "failed") {
        // `createLookup` is the one operation the contract lets answer 502 and 503.
        throw errorForReason(settled.lookup.failureReason ?? "timeout");
      }

      return resultOf(settled);
    },

    async getLookup(user, lookupId, now = new Date()) {
      return resultOf(await own(user, lookupId, now));
    },

    async selectLookupCandidate(user, lookupId, choice, now = new Date()) {
      const owned = await own(user, lookupId, now);

      // A choice on a lookup that is not asking for one changes nothing: the client
      // is told where the search is, and no second search is paid for.
      if (owned.lookup.status !== "candidates") {
        return resultOf(owned);
      }

      if (choice.kind === "none") {
        // «It is none of these». The row keeps the fact that the user turned every
        // candidate down: it is the only trace of a search the catalogue missed,
        // and what will one day make the search better.
        const settled = await repositories.lookups.settle(lookupId, {
          status: "not_found",
          discardedAllCandidates: true,
        });

        return settled === null
          ? { status: "not_found", lookupId }
          : resultOf(settled);
      }

      const candidate = owned.lookup.candidates?.find(
        (entry) => entry.candidateId === choice.candidateId,
      );

      // A candidate identifier is good inside its own lookup and nowhere else, so
      // one that is not in this list names nothing that exists.
      if (candidate === undefined) {
        throw new AppError("lookup_not_found");
      }

      try {
        const resolved = await registerCandidate(candidate);
        const settled = await repositories.lookups.settle(lookupId, {
          status: "resolved",
          productId: resolved.product.id,
          evaluationId: resolved.evaluation.id,
        });

        return settled === null
          ? {
              status: "resolved",
              lookupId,
              product: resolved.product,
              evaluation: resolved.evaluation,
            }
          : resultOf(settled);
      } catch (error) {
        const failureReason = failureReasonOf(error);
        await repositories.lookups.settle(lookupId, {
          status: "failed",
          failureReason,
        });

        // The choice was made and the registration broke: that is `failed` with its
        // reason, never «nothing found». The user picked a product that exists.
        return { status: "failed", lookupId, failureReason };
      }
    },
  };
}
