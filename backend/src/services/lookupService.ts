/**
 * The search for a product, orchestrated: catalogue first, AI second.
 *
 * The order is the whole point, and it is an order about money. **The database is
 * asked first, always.** A product that is already in the catalogue is served without
 * a single call to the AI, because every AI call is paid for. Only what the catalogue
 * does not know reaches the provider.
 *
 * The order below is the chain of `services/discovery/`, and it stops at the first
 * step that answers. Five of its six steps cost nothing:
 *
 *   1. the cache, by barcode                      → zero tokens
 *   2. `nv_products`, by barcode then by text     → zero tokens
 *   3. Open Pet Food Facts → the ingredients      → zero tokens
 *   4. UPCitemdb → the brand and the name         → zero tokens
 *   5. a web search + ONE call to the model       → ~3k tokens
 *   6. nothing → `not_found`, and we remember it  → zero tokens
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
import {
  bestMatches,
  candidateOf,
  catalogueProductId,
  isCertain,
  provenanceOf,
  type Provenance,
} from "./catalogueSearch.js";
import { isReadableBarcode, petFoodEvidence } from "@nutrevo/contracts";
import type {
  CandidateChoice,
  CreateLookupRequest,
  Evaluation,
  LookupFailureReason,
  LookupNotFoundReason,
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
import { rejectedFieldsOf } from "./ai/index.js";
import type { AiExtraction, AiProvider } from "./ai/index.js";
import type { ProductDiscovery } from "./discovery/index.js";
import type { TaskRunner } from "./taskRunner.js";

/**
 * A single candidate this confident is «the» product. Below it, or with company, the
 * user is asked instead of being guessed at.
 */
export const EXACT_MATCH_CONFIDENCE = 0.8;

/** How many text matches are read before the best three are picked. */
const SEARCH_WINDOW = 12;

/** A product and the judgement that goes with it. */
interface Resolved {
  readonly product: Product;
  readonly evaluation: Evaluation;
}

/**
 * What `register` did with what the chain built.
 *
 * Two ways of refusing, and they are **not** the same thing to say: `not_pet_food`
 * is «what we read is not food for a dog or a cat», `no_match` is what a product an
 * administrator withdrew comes to. Collapsing them onto one reason would put the
 * wrong sentence in front of the person — and the wrong one is a lie.
 */
type Registration =
  | { readonly kind: "resolved"; readonly resolved: Resolved }
  | { readonly kind: "refused"; readonly reason: LookupNotFoundReason };

/** What the service is built on. */
export interface LookupServiceOptions {
  readonly repositories: Repositories;
  readonly ai: AiProvider;
  /**
   * Steps 1 and 3 to 6 of the chain: the cache, Open Pet Food Facts, the barcode
   * directory, the web search with its single call to the model, and the memory of
   * what nobody could find. Step 2 — the catalogue — stays here, because the order
   * is this service's promise and not something delegated.
   */
  readonly discovery: ProductDiscovery;
  readonly taskRunner: TaskRunner;
  readonly lookups: LookupConfig;
  /**
   * Where the service says what happened: the step the catalogue answered at, the
   * AI search that broke, and how every lookup was settled. Never a key and never a
   * URL with one in it; a barcode is fine, it is printed on the box.
   */
  readonly log?: (
    message: string,
    detail?: Readonly<Record<string, unknown>>,
  ) => void;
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

/**
 * The product, filed under the barcode that was scanned.
 *
 * The box is in the person's hand, and what a page printed — or the model read off it,
 * or nothing — is a worse witness. This is what makes the next scan of the same box a
 * catalogue hit at step 2, for nothing.
 */
function underScannedBarcode(
  product: NewProduct,
  request: CreateLookupRequest,
): NewProduct {
  return request.barcode === undefined
    ? product
    : { ...product, barcode: request.barcode };
}

/** Whether the request carries a name to search with. */
function hasName(request: CreateLookupRequest): boolean {
  return request.query !== undefined && request.query.trim() !== "";
}

/** Builds the service. */
export function createLookupService(
  options: LookupServiceOptions,
): LookupService {
  const { repositories, ai, discovery, taskRunner } = options;
  const log = options.log ?? (() => undefined);

  /**
   * Settles a lookup as «we did not find it», and says so in the log.
   *
   * One place, so that every road to `not_found` leaves the same line: which reason,
   * and for which barcode. Without it a «non l'abbiamo trovato» is only readable by
   * opening Mongo.
   */
  async function settleNotFound(
    lookupId: string,
    request: CreateLookupRequest,
    reason: LookupNotFoundReason,
  ): Promise<void> {
    await repositories.lookups.settle(lookupId, {
      status: "not_found",
      notFoundReason: reason,
    });
    log("lookup settled: not_found", {
      reason,
      ...(request.barcode === undefined ? {} : { barcode: request.barcode }),
    });
  }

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

  /**
   * What step 2 answered.
   *
   * It is three outcomes and not two, and the third is the point: a product an
   * administrator withdrew is **found** by the catalogue and stops the chain there.
   * Without it step 2 answers «nothing», the chain walks down to Open Pet Food
   * Facts, OPFF answers happily, and the next scan puts the withdrawn product
   * straight back — a decision that undoes itself. A decision the chain ignores is
   * not a decision.
   */
  type CatalogueAnswer =
    | { readonly kind: "product"; readonly product: Product }
    | { readonly kind: "retired" }
    | { readonly kind: "candidates"; readonly products: readonly Product[] }
    | { readonly kind: "miss" };

  /** The product the catalogue already knows, by barcode first and then by text. */
  async function fromCatalogue(
    request: CreateLookupRequest,
  ): Promise<CatalogueAnswer> {
    if (request.barcode !== undefined) {
      // Step 1. The cache holds a `productId`, never an evaluation: the grade in
      // force is read from Mongo every time, because it is the one thing here that
      // gets a new version when an administrator approves a proposal.
      const cachedId = await discovery.cachedProductId(request.barcode);
      if (cachedId !== null) {
        const cached = await repositories.products.byId(cachedId);
        if (cached !== null) {
          return { kind: "product", product: cached };
        }
        // The cache pointed at a product that is no longer in force — gone, or
        // withdrawn. Drop the entry and carry on: a stale cache is a miss, never a
        // failure, and the check below is what tells the two apart.
        await discovery.forget(request.barcode);
      }

      // Step 2.
      const byBarcode = await repositories.products.byBarcode(request.barcode);
      if (byBarcode !== null) {
        await discovery.rememberProduct(request.barcode, byBarcode.id);
        return { kind: "product", product: byBarcode };
      }

      // Still step 2, and the reason the chain does not go on. The catalogue does
      // know this barcode: somebody took the product down on purpose.
      if (await repositories.products.retiredByBarcode(request.barcode)) {
        return { kind: "retired" };
      }
    }

    if (request.query === undefined) {
      return { kind: "miss" };
    }

    // A text search is a question, not an answer: see `catalogueSearch.ts` for the
    // one case that resolves. A wider page than three, so the best three are chosen
    // among more than the first arrivals.
    const page = await repositories.products.list({
      page: 1,
      pageSize: SEARCH_WINDOW,
      search: request.query,
      ...(request.species === undefined ? {} : { species: request.species }),
    });

    const [first] = page.items;
    if (first === undefined) {
      return { kind: "miss" };
    }

    // No `isUnequivocal` any more, and the absence is the rule: a text search
    // never answers by itself, however completely it names a product. Only a
    // barcode does, and a barcode never reaches this line — it is answered at
    // step 2 above. See `catalogueSearch.ts`.
    return {
      kind: "candidates",
      products: bestMatches(request.query, page.items),
    };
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

  /**
   * Step 6, written: this barcode cost a search and gave nothing.
   *
   * Only when the search was **by the barcode**. A search by a name somebody typed
   * says that the name found nothing, not that the box is unknowable: remembering the
   * hole would turn the next, better name away at the door.
   */
  async function rememberMissOf(request: CreateLookupRequest): Promise<void> {
    if (request.barcode !== undefined && !hasName(request)) {
      await discovery.rememberMiss(request.barcode);
    }
  }

  /**
   * Registers a product the chain built, judges it, and remembers the barcode — or
   * refuses it.
   *
   * **The one door into `nv_products`.** Everything the chain produces passes here,
   * from Open Pet Food Facts and from the single call to the model alike, which is
   * why the pet food gate is here and not at each source: a source added in six
   * months inherits the check instead of having to remember it.
   *
   * `null` means «this is not food for a dog or a cat»: nothing is written, nothing
   * is judged, and the barcode is remembered as a miss so the same page is not read
   * and paid for again. The caller turns that into `not_found` with `not_pet_food`,
   * because that is what the person is owed — not a grade on a tin of tuna.
   *
   * ## QUI VA LO STATO «DA APPROVARE», E DA NESSUN'ALTRA PARTE
   *
   * La regola decisa dall'utente e non ancora implementata: un prodotto che nasce
   * da una **proposta** — foto, OCR, ricerca per nome — non entra a catalogo come
   * verità, entra «da approvare», e lo pubblica un amministratore. Un prodotto che
   * nasce da un **codice a barre** è certo e resta come oggi.
   *
   * Il punto in cui scriverlo è questo, perché questa è l'unica porta in
   * `nv_products`: la provenienza arriva già qui, in `provenance`, e il giorno in
   * cui lo schema del prodotto avrà il suo stato si cambia **una riga**, quella
   * dell'`upsertByIdentity` qui sotto. Non c'è da cercarlo in tre posti, e non c'è
   * da ricalcolarlo: `isCertain` lo ha già deciso una volta sola, in
   * `catalogueSearch.ts`.
   *
   * Oggi `provenance` non cambia niente di ciò che viene scritto. È dichiarata
   * lo stesso, perché un parametro che il chiamante deve già saper passare è ciò
   * che rende quel cambiamento una riga invece di un'ondata.
   */
  async function register(
    product: NewProduct,
    provenance: Provenance,
  ): Promise<Registration> {
    if (!petFoodEvidence(product).isPetFood) {
      if (product.barcode !== undefined) {
        await discovery.rememberMiss(product.barcode);
      }
      return { kind: "refused", reason: "not_pet_food" };
    }

    // La riga. Oggi pubblica; con lo stato nuovo pubblicherà solo se
    // `provenance === "barcode"`, e altrimenti scriverà «da approvare».
    const stored = await repositories.products.upsertByIdentity(product);

    // Scritto nel log intanto, perché è la domanda che si farà chi guarderà un
    // prodotto sbagliato a catalogo: da dove è entrato.
    log("product registered", { provenance });

    // `null` is the second guard of a withdrawal: that identity belongs to a
    // product an administrator took down, and nothing was written. It becomes
    // `no_match` — «non l'abbiamo trovato» — because the outcome is what the
    // person is owed, never our editorial decisions about a brand.
    if (stored === null) {
      return { kind: "refused", reason: "no_match" };
    }

    if (stored.barcode !== undefined) {
      // Step 1 for next time, and the hole — if there was one — is filled.
      await discovery.rememberProduct(stored.barcode, stored.id);
    }

    return { kind: "resolved", resolved: await evaluate(stored) };
  }

  /** Extracts one candidate, registers it and judges it. */
  async function registerCandidate(
    candidate: ProductCandidate,
    request: CreateLookupRequest,
  ): Promise<Registration> {
    const extraction = await ai.extractRecipe(candidate);
    // Siamo qui perché una persona ha scelto fra i candidati: la provenienza è
    // la sua scelta, non il codice, anche quando un codice c'era.
    return register(
      underScannedBarcode(toNewProduct(extraction), request),
      "proposal",
    );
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
        return {
          status: "not_found",
          lookupId: lookup.id,
          // A row written before the reason existed meant one thing, and this is
          // it. The field is required in the contract so that nobody can leave the
          // question unanswered on the way out.
          reason: lookup.notFoundReason ?? "no_match",
        };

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
    known: CatalogueAnswer,
    request: CreateLookupRequest,
  ): Promise<void> {
    try {
      if (known.kind === "product") {
        // In the catalogue but never judged: it is scored here, and the AI is only
        // asked for the sentence. No search, no extraction.
        const resolved = await evaluate(known.product);
        await repositories.lookups.settle(lookupId, {
          status: "resolved",
          productId: resolved.product.id,
          evaluationId: resolved.evaluation.id,
        });
        return;
      }

      // Step 2 found it withdrawn: the chain stops here and never reaches Open Pet
      // Food Facts, which would hand the product straight back. The reason stays
      // `no_match` on purpose — what the person is owed is the outcome, «non
      // l'abbiamo trovato», not the mechanism, and least of all our own editorial
      // decisions about a brand (CLAUDE.md, «Non dire mai all'utente una cosa che
      // non è successa»).
      if (known.kind === "retired") {
        await settleNotFound(lookupId, request, "no_match");
        return;
      }

      if (known.kind === "miss") {
        log("step 2: the catalogue did not know it", {
          ...(request.barcode === undefined
            ? {}
            : { barcode: request.barcode }),
        });
      }

      // Step 6, read first. A barcode we already came up empty on is answered
      // straight away: without this, turning the same unknown box over twice costs
      // two complete searches, the call to the model included. **Not when the person
      // typed a name**: that is a different search, and the one that can succeed.
      if (
        request.barcode !== undefined &&
        !hasName(request) &&
        (await discovery.isKnownMiss(request.barcode))
      ) {
        // A hole remembered from before the chain asked for names is a box nobody
        // could name, and the honest answer to that is still the request.
        await settleNotFound(
          lookupId,
          request,
          (await discovery.needsName(request)) ? "name_needed" : "no_match",
        );
        return;
      }

      // Steps 3 to 5: Open Pet Food Facts, then the directory, then the search and
      // the one call to the model. Each stops the chain the moment it answers, and
      // the first two cost nothing at all.
      const found = await discovery.find(request);
      if (found !== null) {
        const registration = await register(
          underScannedBarcode(found, request),
          provenanceOf(request),
        );

        // Refused: either what the chain read is not food for a dog or a cat, or
        // the identity belongs to a product that was withdrawn. Nothing was
        // registered and nothing was judged, and the row keeps which of the two
        // it was.
        if (registration.kind === "refused") {
          await rememberMissOf(request);
          await settleNotFound(lookupId, request, registration.reason);
          return;
        }

        await repositories.lookups.settle(lookupId, {
          status: "resolved",
          productId: registration.resolved.product.id,
          evaluationId: registration.resolved.evaluation.id,
        });
        log("lookup settled: resolved", {});
        return;
      }

      // The AI search is the last resort, and a last resort that breaks has not
      // found anything: the person is owed «non l'abbiamo trovato», not a report on
      // which of our suppliers answered nonsense. The reason goes in the log, where
      // someone who can act on it will read it.
      let candidates: ProductCandidate[];
      try {
        candidates = await ai.searchProduct(request);
      } catch (error) {
        const reason = failureReasonOf(error);
        log("the AI search failed, so nothing was found", { reason });
        // A fault is not knowledge: only a clean «nothing» is remembered as a hole.
        if (reason !== "ai_unavailable") {
          await rememberMissOf(request);
        }
        await settleNotFound(lookupId, request, "no_match");
        return;
      }

      if (candidates.length === 0) {
        // A real code, nobody knows it, and nothing to search with: step 5 could not
        // run, so nothing was looked for and nothing is remembered. The person is
        // asked for the name, and the search by name is the one that works.
        if (!hasName(request) && (await discovery.needsName(request))) {
          await settleNotFound(lookupId, request, "name_needed");
          return;
        }

        // Step 6, written. Nothing anywhere: remember it, so the next scan of the
        // same box is free.
        await rememberMissOf(request);
        await settleNotFound(lookupId, request, "no_match");
        return;
      }

      const only = candidates.length === 1 ? candidates[0] : undefined;
      /*
       * One candidate, and the chain may act on it alone only when what it was
       * asked with was a barcode (`catalogueSearch.ts`). A model's confidence is
       * the proposer's opinion of its own proposal and was never a check; now
       * even a perfect name is not one, because naming a product is not holding
       * it. What is left is `candidates`, which is a question, and a question
       * writes nothing.
       */
      if (
        only !== undefined &&
        isCertain(request) &&
        only.confidence >= EXACT_MATCH_CONFIDENCE
      ) {
        let extraction: AiExtraction;
        try {
          extraction = await ai.extractRecipe(only);
        } catch (error) {
          const rejectedFields = rejectedFieldsOf(error);
          log("the AI could not read the candidate, so nothing was found", {
            reason: failureReasonOf(error),
            ...(rejectedFields === undefined ? {} : { rejectedFields }),
          });
          await settleNotFound(lookupId, request, "no_match");
          return;
        }

        const registration = await register(
          underScannedBarcode(toNewProduct(extraction), request),
          provenanceOf(request),
        );

        if (registration.kind === "refused") {
          await rememberMissOf(request);
          await settleNotFound(lookupId, request, registration.reason);
          return;
        }

        await repositories.lookups.settle(lookupId, {
          status: "resolved",
          productId: registration.resolved.product.id,
          evaluationId: registration.resolved.evaluation.id,
        });
        log("lookup settled: resolved", {});
        return;
      }

      // `searchProduct` has already cut the list to three; this says so where it is
      // read, so the promise of the contract does not rest on another file.
      await repositories.lookups.settle(lookupId, {
        status: "candidates",
        candidates: candidates.slice(0, 3),
      });
    } catch (error) {
      const failureReason = failureReasonOf(error);
      log("lookup settled: failed", { failureReason });
      await repositories.lookups.settle(lookupId, {
        status: "failed",
        failureReason,
      });
    }
  }

  return {
    async createLookup(user, request, now = new Date()) {
      await guardCost(user.id, now);

      // Before every step, the catalogue and the cache included. The last digit of a
      // GTIN is computed from the others, so a code that does not match was misread
      // and cannot be anywhere: it is not looked up, not paid for and **not
      // remembered as a hole**, because the box has told us nothing yet. Codes that
      // are not GTINs — a `code_128`, nine digits — cannot be judged and go on.
      if (
        request.barcode !== undefined &&
        !isReadableBarcode(request.barcode)
      ) {
        const refused = await repositories.lookups.insert(
          {
            userId: user.id,
            status: "pending",
            request,
            expiresAt: expiryFrom(now),
          },
          now,
        );
        await settleNotFound(refused.lookup.id, request, "invalid_barcode");
        return {
          status: "not_found",
          lookupId: refused.lookup.id,
          reason: "invalid_barcode",
        };
      }

      const known = await fromCatalogue(request);
      if (known.kind === "product") {
        const evaluation = await repositories.evaluations.currentForProduct(
          known.product.id,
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
            productId: known.product.id,
            evaluationId: evaluation.id,
          });

          return {
            status: "resolved",
            lookupId: owned.lookup.id,
            product: known.product,
            evaluation,
          };
        }
      }

      // The catalogue found something, but not **the** thing: the person is asked.
      // Nothing is registered, judged, remembered or paid for — the row below is the
      // only write, and it is what the choice will be made against.
      if (known.kind === "candidates") {
        const query = request.query ?? "";
        const asked = await repositories.lookups.insert(
          {
            userId: user.id,
            status: "pending",
            request,
            expiresAt: expiryFrom(now),
          },
          now,
        );
        const settled = await repositories.lookups.settle(asked.lookup.id, {
          status: "candidates",
          candidates: known.products.map((product) =>
            candidateOf(query, product),
          ),
        });
        return settled === null
          ? { status: "pending", lookupId: asked.lookup.id }
          : resultOf(settled);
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
          notFoundReason: "no_match",
          discardedAllCandidates: true,
        });

        return settled === null
          ? { status: "not_found", lookupId, reason: "no_match" }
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

      // A candidate the catalogue itself proposed is a product we already have: it
      // goes to its sheet, with no extraction and no AI.
      const catalogueId = catalogueProductId(candidate.candidateId);
      if (catalogueId !== null) {
        const product = await repositories.products.byId(catalogueId);
        if (product === null) {
          throw new AppError("lookup_not_found");
        }
        const resolved = await evaluate(product);
        const settled = await repositories.lookups.settle(lookupId, {
          status: "resolved",
          productId: resolved.product.id,
          evaluationId: resolved.evaluation.id,
        });
        return settled === null
          ? { status: "resolved", lookupId, ...resolved }
          : resultOf(settled);
      }

      try {
        const registration = await registerCandidate(
          candidate,
          owned.lookup.request,
        );

        // Chosen by a person, and still refused. The row says why, and the
        // catalogue stays clean: a choice is not a licence to register anything.
        if (registration.kind === "refused") {
          await rememberMissOf(owned.lookup.request);
          const refused = await repositories.lookups.settle(lookupId, {
            status: "not_found",
            notFoundReason: registration.reason,
          });

          return refused === null
            ? { status: "not_found", lookupId, reason: registration.reason }
            : resultOf(refused);
        }

        const { resolved } = registration;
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
        // Kept as it is on purpose: with the `http` provider `searchProduct` is
        // always empty, so no candidates are offered and this branch cannot be
        // reached today. It stays for a provider that really searches, and no
        // behaviour has been invented for a path nothing exercises.
        return { status: "failed", lookupId, failureReason };
      }
    },
  };
}
