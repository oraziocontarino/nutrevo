/**
 * What there is to discover around a product: the alternatives and the rankings.
 *
 * Both arrive **already ordered** from the server — the client never sorts — so a
 * factory that builds a ranking numbers the positions from 1 in the order it is
 * given, and refuses a list whose scores do not go down.
 */
import type {
  Alternative,
  PaginationMeta,
  Product,
  RankingCategory,
  RankingEntry,
} from "@nutrevo/contracts";
import { anEvaluation } from "./evaluation";
import { aBetterProduct, aProduct } from "./product";

/** The meta of a page that holds everything there is. */
export function aPageMeta(total: number): PaginationMeta {
  return {
    page: 1,
    pageSize: 20,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / 20),
  };
}

export function aRankingCategory(
  overrides: Partial<RankingCategory> = {},
): RankingCategory {
  return {
    categoryKey: "dry_complete",
    species: "dog",
    productCount: 2,
    ...overrides,
  };
}

export function aRankingEntry(
  overrides: Partial<RankingEntry> = {},
): RankingEntry {
  const product = overrides.product ?? aProduct();
  const overallScore = overrides.overallScore ?? 91;
  return {
    rank: 1,
    product,
    overallScore,
    grade: "A",
    ...overrides,
  };
}

/**
 * A ranking, numbered from 1 in the order given. Throws when the scores do not go
 * down: a ranking that is not ordered is a ranking the server would never serve.
 */
export function aRanking(
  products: readonly {
    product: Product;
    overallScore: number;
    grade: RankingEntry["grade"];
  }[],
): RankingEntry[] {
  let previous = Number.POSITIVE_INFINITY;
  return products.map((line, index) => {
    if (line.overallScore > previous) {
      throw new Error(
        "A ranking is served ordered by score: the entries were given out of order.",
      );
    }
    previous = line.overallScore;
    return aRankingEntry({
      rank: index + 1,
      product: line.product,
      overallScore: line.overallScore,
      grade: line.grade,
    });
  });
}

export function anAlternative(
  overrides: Partial<Alternative> = {},
): Alternative {
  const product = overrides.product ?? aBetterProduct();
  return {
    product,
    evaluation:
      overrides.evaluation ??
      anEvaluation({
        id: "evl-ottima-crocchetta-1",
        productId: product.id,
        overallScore: 91,
      }),
    reasonKey: "higher_score",
    ...overrides,
  };
}
