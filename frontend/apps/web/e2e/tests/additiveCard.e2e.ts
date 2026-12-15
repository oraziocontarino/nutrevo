/**
 * An additive is an entity with a card of its own, opened from the sheet.
 *
 * Its code, its category and its risk are the contract's values; the sentence under
 * them is the app's dictionary reading `descriptionKey`. The risk is a word, never a
 * colour: the card says «Rischio moderato» and the test reads that word.
 */
import { paths } from "../../src/app/paths";
import { it as words, translate } from "../../src/i18n/it";
import {
  anAdditive,
  anEvaluation,
  aProduct,
  baseScenario,
  PRIORITY,
  productEvaluationMock,
  seedSession,
} from "../mocks/index";
import { expect, test } from "./fixtures";

test("the card of an additive opens from the product sheet", async ({
  page,
  mock,
}) => {
  const additive = anAdditive();
  const product = aProduct();

  await seedSession(page);
  await mock([
    ...baseScenario,
    // The evaluation of the base carries this very additive; the mock is written
    // again here, and registered last, so the test says out loud what it leans on.
    productEvaluationMock(
      anEvaluation({ productId: product.id, additives: [additive] }),
      { priority: PRIORITY.TEST },
    ),
  ]);

  await page.goto(paths.product(product.id));

  await page
    .getByRole("button", {
      name: `${words.product.additiveOpen}: ${additive.name}`,
    })
    .click();

  const card = page.getByRole("dialog", { name: additive.name });
  await expect(card).toBeVisible();
  await expect(card.getByText(additive.code, { exact: true })).toBeVisible();
  // Exact: the description of this additive opens with the same word as its
  // category, and the row of the card is the one worth reading here.
  await expect(
    card.getByText(translate.additiveCategory(additive.category), {
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    card.getByText(translate.additiveRisk(additive.risk), { exact: true }),
  ).toBeVisible();
  await expect(
    card.getByText(
      translate.additiveDescription(additive.descriptionKey, additive.risk),
    ),
  ).toBeVisible();
});
