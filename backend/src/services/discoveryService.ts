/**
 * Alternatives and rankings: two reads that **sort, and do not judge**.
 *
 * Not one score is recomputed here. Both read the `overallScore` already stored on the
 * evaluation in force, order by it, and page. A threshold or a weight in this file
 * would be a second opinion on a number that already has an owner.
 *
 * Alternatives: same species **and** same category as the product being looked at,
 * better score than its own, the product itself left out, best first. Each one says
 * why it is proposed with a stable `reasonKey` — a key, never a sentence.
 *
 * Rankings: the products of one **(category, species) pair** ordered by `overallScore`,
 * paged. The pair is the identity of a ranking — `listRankingCategories` enumerates
 * exactly the pairs there are — so nothing here guesses which animal it is answering
 * about. No invite, no unlocking, no mechanic of any kind.
 */
import type {
  Alternative,
  AlternativeReason,
  Evaluation,
  ListAlternativesResponse,
  ListRankingCategoriesResponse,
  PaginationQuery,
  Product,
  Ranking,
  RankingEntry,
  RankingQuery,
  ProductCategory,
} from "@nutrevo/contracts";
import { AppError } from "../plugins/errorHandler.js";
import type { Repositories } from "../repositories/index.js";

/** The criterion whose measured value tells the energy of a food apart. */
const ENERGY = "energyDensity";

/** The criterion that says how the protein is sourced. */
const PROTEIN = "proteinSource";

/** The score of one criterion of an evaluation, or `null`. */
function scoreOf(evaluation: Evaluation, criterion: string): number | null {
  return (
    evaluation.criteria.find((entry) => entry.criterion === criterion)?.score ??
    null
  );
}

/** The measured value of one criterion, or `null` when the label did not say. */
function measuredOf(evaluation: Evaluation, criterion: string): number | null {
  return (
    evaluation.criteria.find((entry) => entry.criterion === criterion)?.measured
      ?.value ?? null
  );
}

/**
 * Why this one instead of that one, as a stable key.
 *
 * Read off numbers that are already there, in a fixed order, so the same pair always
 * produces the same key. `higher_score` is the honest fallback: it is true of every
 * alternative, since a worse one is never proposed.
 */
export function reasonFor(
  base: { product: Product; evaluation: Evaluation },
  candidate: { product: Product; evaluation: Evaluation },
): AlternativeReason {
  if (
    candidate.evaluation.additives.length < base.evaluation.additives.length
  ) {
    return "fewer_additives";
  }

  const baseEnergy = measuredOf(base.evaluation, ENERGY);
  const candidateEnergy = measuredOf(candidate.evaluation, ENERGY);
  if (
    baseEnergy !== null &&
    candidateEnergy !== null &&
    candidateEnergy < baseEnergy
  ) {
    return "lower_energy";
  }

  const baseProtein = scoreOf(base.evaluation, PROTEIN);
  const candidateProtein = scoreOf(candidate.evaluation, PROTEIN);
  if (
    baseProtein !== null &&
    candidateProtein !== null &&
    candidateProtein > baseProtein
  ) {
    return "better_protein";
  }

  if (candidate.product.brand === base.product.brand) {
    return "same_brand";
  }

  return "higher_score";
}

/** Everything the routes of `rankings` and the alternatives of `products` do. */
export interface DiscoveryService {
  listAlternatives(
    productId: string,
    query: PaginationQuery,
  ): Promise<ListAlternativesResponse>;
  listRankingCategories(): Promise<ListRankingCategoriesResponse>;
  getRanking(category: ProductCategory, query: RankingQuery): Promise<Ranking>;
}

/** Builds the service. */
export function createDiscoveryService(
  repositories: Repositories,
): DiscoveryService {
  return {
    async listAlternatives(productId, query) {
      const product = await repositories.products.byId(productId);
      if (product === null) {
        throw new AppError("product_not_found");
      }

      const evaluation =
        await repositories.evaluations.currentForProduct(productId);

      // A product nobody has judged yet has nothing to be better than, so every
      // evaluated product of its category qualifies.
      const base = evaluation?.overallScore ?? 0;

      const siblingIds = await repositories.products.idsInCategory({
        category: product.category,
        species: product.species,
        excludeId: product.id,
      });

      const page = await repositories.evaluations.listRanked({
        productIds: siblingIds,
        minScoreExclusive: base,
        page: query.page,
        pageSize: query.pageSize,
      });

      const products = await repositories.products.byIds(
        page.items.map((entry) => entry.productId),
      );

      const items: Alternative[] = [];
      for (const candidateEvaluation of page.items) {
        const candidateProduct = products.get(candidateEvaluation.productId);
        if (candidateProduct === undefined) {
          continue;
        }

        items.push({
          product: candidateProduct,
          evaluation: candidateEvaluation,
          reasonKey:
            evaluation === null
              ? "higher_score"
              : reasonFor(
                  { product, evaluation },
                  {
                    product: candidateProduct,
                    evaluation: candidateEvaluation,
                  },
                ),
        });
      }

      return { items, meta: page.meta };
    },

    async listRankingCategories() {
      const evaluated = await repositories.evaluations.currentProductIds();
      const counts = await repositories.products.countByCategory(evaluated);

      return {
        categories: counts.map((row) => ({
          categoryKey: row.category,
          species: row.species,
          productCount: row.count,
        })),
      };
    },

    async getRanking(category, query) {
      // A ranking is the pair (category, species) and nothing less: the filter is
      // unconditional, so the ranking never mixes the food of two animals.
      const productIds = await repositories.products.idsInCategory({
        category,
        species: query.species,
      });

      const evaluated = await repositories.evaluations.listRanked({
        productIds,
        page: query.page,
        pageSize: query.pageSize,
      });

      // A category nobody has anything in is not a ranking: it is a 404, which is
      // what `ranking_not_found` says.
      if (evaluated.meta.total === 0) {
        throw new AppError("ranking_not_found");
      }

      const products = await repositories.products.byIds(
        evaluated.items.map((entry) => entry.productId),
      );

      const offset = (query.page - 1) * query.pageSize;
      const items: RankingEntry[] = [];
      evaluated.items.forEach((evaluation, index) => {
        const product = products.get(evaluation.productId);
        if (product === undefined) {
          return;
        }

        items.push({
          // The position counts from 1 across the whole ranking, not inside the
          // page: line 1 of page 2 is not rank 1.
          rank: offset + index + 1,
          product,
          overallScore: evaluation.overallScore,
          grade: evaluation.grade,
        });
      });

      return {
        items,
        meta: evaluated.meta,
        category: {
          categoryKey: category,
          // Asked for, never guessed: the pair the client asked for is the pair it
          // gets back, and `productCount` is the total of that very pair — the same
          // number `listRankingCategories` publishes for it.
          species: query.species,
          productCount: evaluated.meta.total,
        },
      };
    },
  };
}
