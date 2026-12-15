/**
 * A `401` closes the session and brings the reader back to the sign in page.
 *
 * The whole chain is under test: the call is refused, the base query spends the
 * refresh token once, the renewal is refused too, the middleware ends the session
 * and says so, and the guard of the route does the rest. No screen writes a line of
 * that.
 */
import { paths } from "../../src/app/paths";
import { it as words, translate } from "../../src/i18n/it";
import {
  aProblem,
  baseScenario,
  failsWith,
  refreshRefusedMock,
  seedSession,
} from "../mocks/index";
import { expect, test } from "./fixtures";

test("a 401 ends the session and sends the reader back to the sign in page", async ({
  page,
  mock,
}) => {
  await seedSession(page);
  await mock([
    ...baseScenario,
    failsWith(
      "GET",
      "/api/me/favorites*",
      aProblem({ code: "unauthorized", status: 401 }),
    ),
    // The renewal is refused too: one renewal, then the session is over.
    refreshRefusedMock(),
  ]);

  await page.goto(paths.favorites);

  await expect(page).toHaveURL(paths.login);
  await expect(
    page.getByRole("heading", { level: 1, name: words.login.title }),
  ).toBeVisible();

  const notice = page.getByRole("alert");
  await expect(notice).toContainText(
    translate.apiError("apiError.sessionEnded"),
  );
});
