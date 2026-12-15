/**
 * The service answers `500`, and the reader is told once, by the middleware.
 *
 * The notice is not written by the screen: the error middleware of `api-client`
 * decides `service-failure`, emits it on the bus, and `ApiErrorBridge` turns it into
 * the one `Alert` of the design system. For any of that to happen the body has to be
 * a real `problem+json`, which is why `serverDownScenario` answers one.
 */
import { paths } from "../../src/app/paths";
import { it as words, translate } from "../../src/i18n/it";
import { serverDownScenario } from "../mocks/index";
import { expect, test } from "./fixtures";

test("a 500 shows the notice the middleware decided, and the screen stays readable", async ({
  page,
  mock,
}) => {
  await mock(serverDownScenario);

  await page.goto(paths.rankings);

  const notice = page.getByRole("alert");
  await expect(notice).toBeVisible();
  await expect(notice).toContainText(translate.apiError("apiError.generic"));

  // The page did not break around it: the empty state is what a failed read leaves.
  await expect(
    page.getByRole("heading", { name: words.rankings.emptyTitle }),
  ).toBeVisible();

  // And it can be dismissed, which is the only thing there is to do about it.
  await page.getByRole("button", { name: words.app.dismissAlert }).click();
  await expect(notice).toHaveCount(0);
});
