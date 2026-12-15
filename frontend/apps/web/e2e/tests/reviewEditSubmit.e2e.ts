/**
 * The reader proposes a change to an evaluation, and the proposal is born «da
 * confermare».
 *
 * The form is the contract's own schema through `useReviewEditForm`: what is typed
 * here is what the route would accept, and the body is read off the request to prove
 * it left in the shape the contract describes.
 */
import { paths } from "../../src/app/paths";
import { it as words } from "../../src/i18n/it";
import {
  anEvaluation,
  aProduct,
  aReviewEdit,
  A_REVIEW_EDIT_RATIONALE,
  baseScenario,
  seedSession,
  submitReviewEditMock,
} from "../mocks/index";
import { expect, test } from "./fixtures";

const A_BETTER_RATIONALE =
  "Il voto non tiene conto che la farina di pollo è dichiarata";

test("a proposal to change an evaluation is sent and comes back «da confermare»", async ({
  page,
  mock,
}) => {
  const product = aProduct();
  const evaluation = anEvaluation({ productId: product.id });

  const sent: unknown[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/edits")) {
      sent.push(request.postDataJSON());
    }
  });

  await seedSession(page);
  await mock([
    ...baseScenario,
    submitReviewEditMock(
      aReviewEdit({ evaluationId: evaluation.id, productId: product.id }),
    ),
  ]);

  await page.goto(paths.product(product.id));

  await page.getByRole("button", { name: words.product.reportProblem }).click();

  const dialog = page.getByRole("dialog", {
    name: words.reviewEdit.dialogTitle,
  });
  await expect(dialog).toBeVisible();

  await dialog
    .getByLabel(words.reviewEdit.rationaleLabel)
    .fill(A_REVIEW_EDIT_RATIONALE);
  await dialog
    .getByLabel(words.reviewEdit.newRationaleLabel)
    .fill(A_BETTER_RATIONALE);
  await dialog.getByRole("button", { name: words.reviewEdit.submit }).click();

  await expect(page.getByText(words.reviewEdit.sentTitle)).toBeVisible();
  await expect(page.getByText(words.reviewEdit.sentDescription)).toBeVisible();

  expect(sent).toEqual([
    {
      rationale: A_REVIEW_EDIT_RATIONALE,
      changes: [{ field: "rationale", rationale: A_BETTER_RATIONALE }],
    },
  ]);
});
