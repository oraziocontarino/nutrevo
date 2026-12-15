/**
 * A category's ranking: it opens, it is in order, and a product opens from it.
 *
 * The order is the server's and the client never sorts, so the test asserts the
 * order it was served in — if the screen ever reordered, this would go red.
 *
 * The second test is the one that pays for this file. A ranking is the pair
 * (category, species): the list of rankings announces «Crocchette complete · Gatto,
 * 2 prodotti», and the screen that opens from that line must be that ranking and no
 * other. Before the pair travelled, the species was dropped between the two screens,
 * the server guessed one, and a line promising two cat foods opened seven products
 * mostly made for dogs under a heading that said «Cane». The mocks are pinned to the
 * pair, so a screen that loses the species asks for a URL nothing answers.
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
  rankingPairMock,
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
    rankingPairMock(category, entries),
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

  await expect(page).toHaveURL(
    paths.ranking(category.species, category.categoryKey),
  );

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

test("the ranking opened from a line is the one that line promised", async ({
  page,
  mock,
}) => {
  // Same category, two animals: the only thing telling the two rankings apart is
  // the species, which is exactly what used to get lost.
  const forCats = aRankingCategory({ species: "cat", productCount: 2 });
  const forDogs = aRankingCategory({ species: "dog", productCount: 5 });

  const catEntries = aRanking([
    {
      product: aProduct({ id: "p-gatto-1", name: "Gatto Uno", species: "cat" }),
      overallScore: 88,
      grade: "A",
    },
    {
      product: aProduct({ id: "p-gatto-2", name: "Gatto Due", species: "cat" }),
      overallScore: 64,
      grade: "C",
    },
  ]);
  const dogEntries = aRanking(
    [91, 83, 75, 62, 51].map((overallScore, index) => ({
      product: aProduct({
        id: `p-cane-${String(index + 1)}`,
        name: `Cane ${String(index + 1)}`,
        species: "dog",
      }),
      overallScore,
      grade: "C" as const,
    })),
  );

  await seedSession(page);
  await mock([
    ...baseScenario,
    rankingCategoriesMock([forCats, forDogs]),
    rankingPairMock(forCats, catEntries),
    rankingPairMock(forDogs, dogEntries),
  ]);

  await page.goto(paths.rankings);

  const catLine = `${translate.category(forCats.categoryKey)} · ${translate.species(forCats.species)}`;
  await page.getByRole("link", { name: catLine }).click();

  // The pair is in the link, so the ranking is shareable: the URL alone says which
  // of the two rankings this is.
  await expect(page).toHaveURL(
    paths.ranking(forCats.species, forCats.categoryKey),
  );

  // The heading says the animal, so the screen cannot claim to be the other one.
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(catLine);

  // And exactly the number of products the line promised, not one more.
  const ranking = page.getByRole("list", { name: words.rankings.entriesLabel });
  await expect(ranking.getByRole("button")).toHaveCount(forCats.productCount);
  await expect(ranking.getByRole("button")).toHaveText([
    "Gatto Uno",
    "Gatto Due",
  ]);
});
