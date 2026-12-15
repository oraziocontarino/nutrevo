/**
 * A category's ranking: it opens, it is in order, and a product opens from it.
 *
 * The order is the server's and the client never sorts, so the test asserts the
 * order it was served in — if the screen ever reordered, this would go red.
 */
import { paths } from "../../src/app/paths";
import {
  it as words,
  productCount,
  scoreAccessibleLabel,
  translate,
} from "../../src/i18n/it";
import {
  anEvaluation,
  aProduct,
  aBetterProduct,
  aRanking,
  aRankingCategory,
  baseScenario,
  PRIORITY,
  productEvaluationMock,
  productMock,
  rankingCategoriesMock,
  rankingMock,
  seedSession,
} from "../mocks/index";
import { expect, test } from "./fixtures";

test("a category's ranking opens in order and leads into a product", async ({
  page,
  mock,
}) => {
  const best = aBetterProduct();
  const second = aProduct();
  const category = aRankingCategory({ productCount: 2 });
  const entries = aRanking([
    { product: best, overallScore: 91, grade: "A" },
    { product: second, overallScore: 71, grade: "B" },
  ]);
  const bestEvaluation = anEvaluation({
    id: "evl-ottima-crocchetta-1",
    productId: best.id,
    overallScore: 91,
  });

  await seedSession(page);
  await mock([
    ...baseScenario,
    rankingCategoriesMock([category]),
    rankingMock(entries, category),
    // The sheet the ranking leads to is the best product, not the one of the base.
    productMock(best, { priority: PRIORITY.TEST }),
    productEvaluationMock(bestEvaluation, { priority: PRIORITY.TEST }),
  ]);

  await page.goto(paths.rankings);

  await expect(
    page.getByText(productCount(category.productCount)),
  ).toBeVisible();
  await page
    .getByRole("link", {
      name: `${translate.category(category.categoryKey)} · ${translate.species(category.species)}`,
    })
    .click();

  await expect(page).toHaveURL(paths.ranking(category.categoryKey));

  const ranking = page.getByRole("list", { name: words.rankings.entriesLabel });
  await expect(ranking.getByRole("button")).toHaveText([
    best.name,
    second.name,
  ]);

  await ranking.getByRole("button", { name: best.name }).click();

  await expect(page).toHaveURL(paths.product(best.id));
  await expect(
    page.getByRole("img", {
      name: scoreAccessibleLabel(
        bestEvaluation.overallScore,
        bestEvaluation.grade,
        bestEvaluation.band,
      ),
    }),
  ).toBeVisible();
});
