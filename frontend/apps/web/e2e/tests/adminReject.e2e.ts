/**
 * An administrator rejects a proposal — and cannot do it without saying why.
 *
 * The floor of ten characters is the contract's (`MIN_REVIEW_EDIT_REASON_LENGTH`),
 * and the form validates with the contract's own schema, so the test proves the
 * refusal where it matters: a reason that is too short sends **no request at all**,
 * which is read off the fake rather than guessed from the screen.
 */
import { paths } from "../../src/app/paths";
import { it as words } from "../../src/i18n/it";
import {
  adminScenario,
  anAdminSession,
  aReviewEdit,
  A_REJECTION_REASON,
  reviewEditQueueMocks,
  seedSession,
} from "../mocks/index";
import { expect, test } from "./fixtures";

/** Nine characters: one short of what the contract asks for. */
const TOO_SHORT = "Non torna";

test("rejecting a proposal needs a reason, and then takes it out of the queue", async ({
  page,
  mock,
}) => {
  const reviewEdit = aReviewEdit();
  const queue = reviewEditQueueMocks(reviewEdit);

  const sent: unknown[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/reject")) {
      sent.push(request.postDataJSON());
    }
  });

  await seedSession(page, anAdminSession());
  await mock([...adminScenario, ...queue.mocks]);

  await page.goto(paths.admin);
  await expect(
    page.getByRole("list", { name: words.admin.queueLabel }),
  ).toBeVisible();

  await page.getByRole("button", { name: words.admin.reject }).click();

  const dialog = page.getByRole("dialog", {
    name: words.admin.rejectDialogTitle,
  });
  await expect(dialog).toBeVisible();

  // Too short: the form refuses it and nothing leaves the browser.
  await dialog.getByLabel(words.admin.rejectReasonLabel).fill(TOO_SHORT);
  await dialog.getByRole("button", { name: words.admin.rejectConfirm }).click();

  await expect(dialog).toBeVisible();
  await expect(
    page.getByRole("list", { name: words.admin.queueLabel }),
  ).toBeVisible();
  expect(queue.decisions).toEqual([]);
  expect(sent).toEqual([]);

  // Long enough: the decision goes, and the queue empties on its own.
  await dialog
    .getByLabel(words.admin.rejectReasonLabel)
    .fill(A_REJECTION_REASON);
  await dialog.getByRole("button", { name: words.admin.rejectConfirm }).click();

  await expect(
    page.getByRole("heading", { name: words.admin.emptyTitle }),
  ).toBeVisible();
  expect(queue.decisions).toEqual(["reject"]);
  expect(sent).toEqual([{ reason: A_REJECTION_REASON }]);
});
