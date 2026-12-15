/**
 * A product that is already in the catalogue: it is asked for, and its judgement is
 * there — the score, the letter and the word, in one sentence.
 *
 * The shortest path of the whole application, and the one every other sheet test
 * takes for granted.
 */
import { paths } from "../../src/app/paths";
import {
  it as words,
  productTitle,
  scoreAccessibleLabel,
} from "../../src/i18n/it";
import {
  anEvaluation,
  aProduct,
  baseScenario,
  seedSession,
} from "../mocks/index";
import { expect, test } from "./fixtures";

test("the sheet of a product in the catalogue shows its score, its grade and its band", async ({
  page,
  mock,
}) => {
  const product = aProduct();
  const evaluation = anEvaluation({ productId: product.id });
  await seedSession(page);
  await mock(baseScenario);

  await page.goto(paths.product(product.id));

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: productTitle(product.brand, product.name),
    }),
  ).toBeVisible();

  // The gauge is one `role="img"`: the whole sentence is its accessible name, which
  // is the only place score, grade and band are read together.
  await expect(
    page.getByRole("img", {
      name: scoreAccessibleLabel(
        evaluation.overallScore,
        evaluation.grade,
        evaluation.band,
      ),
    }),
  ).toBeVisible();

  await expect(page.getByText(evaluation.rationale)).toBeVisible();
  await expect(
    page.getByRole("button", { name: words.product.addFavorite }),
  ).toBeVisible();
});
