/**
 * The assisted search that lands on one product: `pending`, then `resolved`.
 *
 * The waiting is read as a **visible state**, never as a number of milliseconds: the
 * client reads the lookup again with a growing wait, and the test simply waits for
 * the sheet to be there.
 */
import { paths } from "../../src/app/paths";
import { it as words, scoreAccessibleLabel } from "../../src/i18n/it";
import {
  anEvaluation,
  aPendingLookup,
  aProduct,
  aResolvedLookup,
  baseScenario,
  createLookupMock,
  getLookupMock,
  seedSession,
} from "../mocks/index";
import { expect, test } from "./fixtures";

test("an assisted search that settles opens the sheet of the product it found", async ({
  page,
  mock,
}) => {
  const product = aProduct();
  const evaluation = anEvaluation({ productId: product.id });

  await seedSession(page);
  await mock([
    ...baseScenario,
    createLookupMock([aPendingLookup()]),
    // Still searching on the first reading, settled on the second: that is what the
    // growing wait of `useProductLookup` exists for.
    getLookupMock([aPendingLookup(), aResolvedLookup({ product, evaluation })]),
  ]);

  await page.goto(paths.lookup);

  await page
    .getByLabel(words.lookup.formQueryLabel)
    .fill("Buona Crocchetta adult chicken");
  await page.getByRole("button", { name: words.lookup.submit }).click();

  await expect(
    page.getByRole("heading", { name: words.lookup.pendingTitle }),
  ).toBeVisible();

  await expect(page).toHaveURL(paths.product(product.id));
  await expect(
    page.getByRole("img", {
      name: scoreAccessibleLabel(
        evaluation.overallScore,
        evaluation.grade,
        evaluation.band,
      ),
    }),
  ).toBeVisible();
});
