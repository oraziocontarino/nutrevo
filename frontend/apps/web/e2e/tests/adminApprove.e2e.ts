/**
 * An administrator approves a proposal, and the queue loses the line.
 *
 * Nothing calls `refetch()`: the decision invalidates the tag of the queue in
 * `api-client`, the list is read again on its own, and the fake answers an empty
 * queue the second time because the proposal has been decided. That chain is exactly
 * what this test proves.
 */
import { paths } from "../../src/app/paths";
import { it as words } from "../../src/i18n/it";
import {
  adminScenario,
  anAdminSession,
  aReviewEdit,
  reviewEditQueueMocks,
  seedSession,
} from "../mocks/index";
import { expect, test } from "./fixtures";

test("approving a proposal takes it out of the administration queue", async ({
  page,
  mock,
}) => {
  const reviewEdit = aReviewEdit();
  const queue = reviewEditQueueMocks(reviewEdit);

  await seedSession(page, anAdminSession());
  await mock([...adminScenario, ...queue.mocks]);

  await page.goto(paths.admin);

  const pending = page.getByRole("list", { name: words.admin.queueLabel });
  await expect(pending.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByText(reviewEdit.rationale)).toBeVisible();

  await page.getByRole("button", { name: words.admin.approve }).click();

  await expect(
    page.getByRole("heading", { name: words.admin.emptyTitle }),
  ).toBeVisible();
  await expect(pending).toHaveCount(0);
  expect(queue.decisions).toEqual(["approve"]);
});
