/**
 * The two things an administrator may do to a product: withdraw it, or correct it.
 *
 * ## Withdrawing is `retire`, never a `deleteOne`
 *
 * History, favourites and evaluations all point at the document. One that vanishes
 * leaves them broken, so a withdrawal is a field: the product leaves the catalogue,
 * the search, the sheet, the rankings and the alternatives, and the row stays.
 *
 * **And the withdrawal has to survive the next scan.** The trap is worth naming,
 * because it is the whole reason the user asked for the cache to be remembered: if
 * the data came from Open Pet Food Facts, step 2 of the chain does not find the
 * withdrawn product, step 3 asks OPFF, OPFF answers happily, and the product is back
 * — a decision that undoes itself. It is closed in two places, both of them
 * structural rather than remembered:
 *
 *  1. `fromCatalogue` of `lookupService` asks `products.retiredByBarcode` and
 *     **stops the chain at step 2**, answering `not_found`;
 *  2. `products.upsertByIdentity` refuses to write over a withdrawn identity, so a
 *     seventh step added to the chain in six months inherits the refusal.
 *
 * ## Correcting produces a new version, and the previous one stays
 *
 * Exactly like an approved proposal. Species, form and life stage move every
 * threshold of the engine, so there is no edit that leaves the grade alone: the
 * evaluation is recomputed, written as `version + 1` with `supersedes`, and the one
 * before it gains `supersededBy` and stays where it is.
 *
 * ## The cache is invalidated where it cannot be forgotten
 *
 * Not at the bottom of a route — the next route would forget it — but inside
 * `record`, the one function that writes the trace. Neither operation can answer its
 * caller without going through it, so «the product changed» means «the trace is
 * written **and** nothing cached about it may be served again», as one act. A
 * product with no barcode has nothing cached to drop, and that is a quiet no-op, not
 * a failure.
 */
import {
  checkBarcode,
  petFoodEvidence,
  PET_FOOD_EVIDENCE_THRESHOLD,
  type CreateProductRequest,
  type CreateProductResponse,
  type ExtractProductResponse,
  type ProductChange,
  type ProductChangeAction,
  type Product,
  type SessionUser,
  type UpdateProductRequest,
  type UpdateProductResponse,
  validationIssue,
} from "@nutrevo/contracts";
import {
  AppError,
  DuplicateProductError,
  ValidationError,
} from "../plugins/errorHandler.js";
import { fromScoreResult, scoreProduct } from "../domain/evaluationBuilder.js";
import type { Repositories } from "../repositories/index.js";
import type { AiProvider } from "./ai/index.js";
import { fetchPageText, readProductPage } from "./discovery/index.js";
import type { RecipeFromPage } from "./discovery/index.js";
import type { NewProduct } from "../repositories/index.js";

/** What the service is built on. */
export interface ProductAdminServiceOptions {
  readonly repositories: Repositories;
  /**
   * Asked for the sentence of the recomputed evaluation, and for nothing else.
   * The grade is the engine's, always; the provider says by itself whether what it
   * wrote is `ai`, `human` or `engine`.
   */
  readonly ai: AiProvider;
  /**
   * The reader of a product page — the one of step 5 — or `null` when no model is
   * configured, in which case «start from an address» says so instead of pretending.
   */
  readonly pageExtractor?: RecipeFromPage | null;
  /** The one `fetch` the page is read with. Every test hands over its own. */
  readonly fetchImpl?: typeof fetch;
  /**
   * Told that everything cached about a barcode is out of date.
   *
   * Absent by default: without a cache there is nothing to invalidate, and that is
   * not a reason for an administrator's decision to fail.
   */
  readonly onProductChanged?: (barcode: string) => Promise<void>;
}

/** Everything the product half of the `admin` tag does. */
export interface ProductAdminService {
  /**
   * Catalogues a product written down by hand. Nothing is written unless it passes
   * the pet food gate and is not already there; what it answers is the product, its
   * first evaluation and the trace.
   */
  create(
    admin: SessionUser,
    body: CreateProductRequest,
    now?: Date,
  ): Promise<CreateProductResponse>;
  /** Reads the page at an address into a draft. **Writes nothing.** */
  extract(url: string): Promise<ExtractProductResponse>;
  retire(
    admin: SessionUser,
    productId: string,
    reason: string,
    now?: Date,
  ): Promise<ProductChange>;
  update(
    admin: SessionUser,
    productId: string,
    body: UpdateProductRequest,
    now?: Date,
  ): Promise<UpdateProductResponse>;
}

/**
 * Whether an address is one the server may be sent to read.
 *
 * The administrator is trusted, the address is not: a page is read **by this
 * machine**, so an address that points at the machine itself or at the private
 * network would make the panel a way in. Literal hosts only — a name that resolves
 * to a private address is not caught here, and the configuration of the deployment
 * is what closes that.
 */
export function isPublicHttpUrl(address: string): boolean {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return false;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return false;
  }

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    (!host.includes(".") && !host.includes(":"))
  ) {
    return false;
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    const [a = 0, b = 0] = host.split(".").map(Number);
    return !(
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    );
  }

  // An IPv6 literal: loopback, unique-local and link-local are the machine's own.
  if (host.includes(":")) {
    return !(
      host === "::1" ||
      host.startsWith("fc") ||
      host.startsWith("fd") ||
      host.startsWith("fe80")
    );
  }

  return true;
}

/**
 * What the gate found missing, as a sentence that says what to do.
 *
 * `petFoodEvidence` answers a score and the signals that made it; the person who has
 * a product in their hand needs to be told what to add, and the two things that
 * carry the most weight are the ones a label always has.
 */
function whatTheGateMisses(product: NewProduct): string {
  const evidence = petFoodEvidence(product);
  const needs: string[] = [];

  if (!evidence.signals.includes("macronutrients_declared")) {
    needs.push("the analytical constituents, protein and fat at least");
  }
  if (!evidence.signals.includes("ingredients_recognised")) {
    needs.push("the ingredients as the label prints them, in order");
  }

  const hint =
    needs.length === 0
      ? "check that the name and the ingredients are the ones on the box"
      : `add ${needs.join(" and ")}`;

  return `This does not read as food for a dog or a cat (evidence ${String(evidence.score)} of ${String(PET_FOOD_EVIDENCE_THRESHOLD)} needed): ${hint}`;
}

/** The product a request describes, ready to be stored. */
function newProductOf(body: CreateProductRequest): NewProduct {
  return {
    brand: body.brand.trim(),
    name: body.name.trim(),
    species: body.species,
    form: body.form,
    lifeStage: body.lifeStage,
    category: body.category,
    targets: body.targets,
    recipe: body.recipe,
    analyticalConstituents: body.analyticalConstituents,
    sources: body.sources,
    ...(body.imageUrl === undefined ? {} : { imageUrl: body.imageUrl }),
    ...(body.barcode === undefined ? {} : { barcode: body.barcode }),
  };
}

/** What the trace says about a product catalogued by hand: where the data came from. */
function creationReasonOf(body: CreateProductRequest): string {
  const source = body.sources[0];
  return `Catalogued by hand from ${source?.title ?? source?.url ?? "the declared source"}`;
}

/** What a duplicate is shown as. */
function existingOf(product: Product) {
  return {
    id: product.id,
    brand: product.brand,
    name: product.name,
    ...(product.barcode === undefined ? {} : { barcode: product.barcode }),
  };
}

/** Builds the service. */
export function createProductAdminService(
  options: ProductAdminServiceOptions,
): ProductAdminService {
  const { repositories, ai } = options;

  /**
   * Writes the trace **and** drops what the cache remembers, as one act.
   *
   * Both operations below have to call it to produce what they answer, so neither
   * can record a change without invalidating, nor invalidate without recording.
   * That is the whole reason it returns the `ProductChange` instead of `void`.
   */
  async function record(input: {
    readonly product: Product;
    readonly action: ProductChangeAction;
    readonly actorId: string;
    readonly reason: string;
    readonly evaluationId?: string;
    readonly now: Date;
  }): Promise<ProductChange> {
    const change = await repositories.productChanges.insert(
      {
        productId: input.product.id,
        action: input.action,
        actorId: input.actorId,
        reason: input.reason,
        ...(input.evaluationId === undefined
          ? {}
          : { evaluationId: input.evaluationId }),
      },
      input.now,
    );

    // A product without a barcode has no entry of its own in the cache: there is
    // nothing to forget, and asking would be asking about a key that cannot exist.
    if (input.product.barcode !== undefined) {
      await options.onProductChanged?.(input.product.barcode);
    }

    return change;
  }

  return {
    async create(admin, body, now = new Date()) {
      const candidate = newProductOf(body);

      // The gate every product passes to enter `nv_products`, here as in the chain.
      // An administrator who is distracted is no different from a model that is
      // wrong, and a refusal is **not walked round**: it says what is missing.
      if (!petFoodEvidence(candidate).isPetFood) {
        throw new ValidationError([
          validationIssue({
            path: "recipe",
            code: "not_pet_food",
            key: "productAdmin.recipe.notPetFood",
            debugMessage: whatTheGateMisses(candidate),
          }),
        ]);
      }

      // Already there? Said with the product, so the person can open it instead of
      // losing what they typed. By barcode first, which is identity, then by name.
      if (candidate.barcode !== undefined) {
        const byBarcode = await repositories.products.byBarcode(
          candidate.barcode,
        );
        if (byBarcode !== null) {
          throw new DuplicateProductError(
            { ...existingOf(byBarcode), matchedBy: "barcode" },
            {
              detail: "A product with this barcode is already in the catalogue",
            },
          );
        }

        if (await repositories.products.retiredByBarcode(candidate.barcode)) {
          // Not shown, because it is not in force: somebody took it down on purpose,
          // and putting it back is a decision that does not belong to this form.
          throw new AppError("conflict", {
            detail:
              "A product with this barcode was withdrawn by an administrator",
          });
        }
      }

      const byName = await repositories.products.byBrandAndName(
        candidate.brand,
        candidate.name,
      );
      if (byName !== null) {
        throw new DuplicateProductError(
          { ...existingOf(byName), matchedBy: "name" },
          {
            detail:
              "A product with this brand and name is already in the catalogue",
          },
        );
      }

      const product = await repositories.products.insert(candidate, now);

      const scored = scoreProduct(product);
      const rationale = await ai.writeRationale(product, scored);
      for (const additive of scored.additives) {
        await repositories.additives.upsert(additive);
      }

      const evaluation = await repositories.evaluations.insert(
        fromScoreResult(scored, {
          productId: product.id,
          rationale,
          // Whoever wrote that sentence says so: with no licence it is `engine`.
          rationaleSource: ai.rationaleSource,
          version: 1,
        }),
        now,
      );

      // The trace **and** the cache, as one act: whatever was remembered about this
      // barcode — a miss, most likely — is out of date from this moment.
      const change = await record({
        product,
        action: "created",
        actorId: admin.id,
        reason: creationReasonOf(body),
        evaluationId: evaluation.id,
        now,
      });

      return { product, evaluation, change };
    },

    async extract(url) {
      const extractor = options.pageExtractor ?? null;
      if (extractor === null) {
        throw new AppError("ai_unavailable", {
          detail: "No model is configured for reading product pages",
        });
      }

      if (!isPublicHttpUrl(url)) {
        throw new ValidationError([
          validationIssue({
            path: "url",
            code: "page_unreadable",
            key: "productAdmin.url.unreadable",
            debugMessage:
              "That address cannot be read: use the public address of the product page",
          }),
        ]);
      }

      const text = await fetchPageText(url, {
        ...(options.fetchImpl === undefined
          ? {}
          : { fetchImpl: options.fetchImpl }),
      });
      if (text === null) {
        throw new ValidationError([
          validationIssue({
            path: "url",
            code: "page_unreadable",
            key: "productAdmin.url.unreadable",
            debugMessage: "The page could not be read",
          }),
        ]);
      }

      // The very sequence of step 5: crop, page gate, one call.
      const reading = await readProductPage({
        extractor,
        pageUrl: url,
        pageTitle: new URL(url).hostname,
        text,
      });

      if (reading.kind !== "product") {
        throw new ValidationError([
          validationIssue({
            path: "url",
            code: reading.kind,
            key:
              reading.kind === "no_composition"
                ? "productAdmin.url.noComposition"
                : reading.kind === "not_pet_food"
                  ? "productAdmin.url.notPetFood"
                  : "productAdmin.url.unreadable",
            debugMessage:
              reading.kind === "no_composition"
                ? "There is no composition on that page"
                : reading.kind === "not_pet_food"
                  ? "That page is not about food for a dog or a cat"
                  : "Nothing could be read from that page",
          }),
        ]);
      }

      const { barcode, ...rest } = reading.product;
      // A barcode the page printed with a wrong check digit is not proposed: the form
      // would carry a number that cannot be right, and the person types it again.
      const keepsBarcode =
        barcode !== undefined && checkBarcode(barcode) !== "bad_check_digit";

      return {
        draft: {
          brand: rest.brand,
          name: rest.name,
          species: rest.species,
          form: rest.form,
          lifeStage: rest.lifeStage,
          category: rest.category,
          targets: rest.targets,
          recipe: rest.recipe,
          analyticalConstituents: rest.analyticalConstituents,
          sources: rest.sources,
          ...(keepsBarcode ? { barcode } : {}),
        },
      };
    },

    async retire(admin, productId, reason, now = new Date()) {
      const retired = await repositories.products.retire(
        productId,
        { actorId: admin.id, reason },
        now,
      );

      // `null` is «there was nothing in force to withdraw»: no such product, or
      // one that was already withdrawn. Both are `product_not_found`, which is
      // what every other read says about a withdrawn product too.
      if (retired === null) {
        throw new AppError("product_not_found");
      }

      return record({
        product: retired,
        action: "retired",
        actorId: admin.id,
        reason,
        now,
      });
    },

    async update(admin, productId, body, now = new Date()) {
      const current = await repositories.products.applyEdit(
        productId,
        body.changes,
        now,
      );
      if (current === null) {
        throw new AppError("product_not_found");
      }

      const scored = scoreProduct(current);
      const rationale = await ai.writeRationale(current, scored);

      // The additives the engine recognised become cards of their own, the same
      // way a first evaluation makes them: an additive is an entity, not a string.
      for (const additive of scored.additives) {
        await repositories.additives.upsert(additive);
      }

      const previous = await repositories.evaluations.currentForProduct(
        current.id,
      );

      const next = await repositories.evaluations.insert(
        fromScoreResult(scored, {
          productId: current.id,
          rationale,
          // Whoever wrote that sentence says so. With no licence it is `engine`,
          // which is the truth: nobody at a keyboard and no model wrote it.
          rationaleSource: ai.rationaleSource,
          version: (previous?.version ?? 0) + 1,
          ...(previous === null ? {} : { supersedes: previous.id }),
        }),
        now,
      );

      // The old version stays and learns what replaced it. Two rows, both
      // readable: that is what «niente cancellazioni» means in a collection.
      if (previous !== null) {
        await repositories.evaluations.markSuperseded(previous.id, next.id);
      }

      const change = await record({
        product: current,
        action: "updated",
        actorId: admin.id,
        reason: body.reason,
        evaluationId: next.id,
        now,
      });

      return { product: current, evaluation: next, change };
    },
  };
}
