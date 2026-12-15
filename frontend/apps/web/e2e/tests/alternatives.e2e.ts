/**
 * The alternatives of a product: they open, they say why, and they lead to a product
 * with a better grade.
 *
 * «Better» is not a word on a badge here: the test reads the grade of the sheet it
 * lands on and compares it with the grade of the product it started from.
 */
import { paths } from "../../src/app/paths";
import {
  it as words,
  productTitle,
  scoreAccessibleLabel,
  translate,
} from "../../src/i18n/it";
import {
  anAlternative,
  anEvaluation,
  aProduct,
  baseScenario,
  PRIORITY,
  productAlternativesMock,
  productEvaluationMock,
  productMock,
  seedSession,
} from "../mocks/index";
import { expect, test } from "./fixtures";

test("the alternatives of a product lead to one with a better grade", async ({
  page,
  mock,
}) => {
  const product = aProduct();
  const evaluation = anEvaluation({ productId: product.id });
  const alternative = anAlternative();
  const better = alternative.product;
  const betterTitle = productTitle(better.brand, better.name);

  expect(alternative.evaluation.overallScore).toBeGreaterThan(
    evaluation.overallScore,
  );

  await seedSession(page);
  await mock([
    ...baseScenario,
    productAlternativesMock([alternative], { priority: PRIORITY.TEST }),
    // The sheet the alternative leads to is the better product.
    productMock(better, { priority: PRIORITY.TEST }),
    productEvaluationMock(alternative.evaluation, { priority: PRIORITY.TEST }),
  ]);

  await page.goto(paths.productAlternatives(product.id));

  const list = page.getByRole("list", { name: words.alternatives.listLabel });
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expect(
    page.getByText(translate.alternativeReason(alternative.reasonKey)),
  ).toBeVisible();

  await list.getByRole("link", { name: betterTitle }).click();

  await expect(page).toHaveURL(paths.product(better.id));
  await expect(
    page.getByRole("img", {
      name: scoreAccessibleLabel(
        alternative.evaluation.overallScore,
        alternative.evaluation.grade,
        alternative.evaluation.band,
      ),
    }),
  ).toBeVisible();
});
