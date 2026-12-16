/**
 * The search **broke**, which is not the same as finding nothing — and the four
 * ways it can break are not one way either.
 *
 * This is the path worth more than most: telling somebody «this product does not
 * exist» because the AI provider was unreachable is a lie, and the worst one this
 * application could tell — the reader would stop looking. So `failed` has to say
 * something else than `not_found`, and the test asserts the difference in both
 * directions: the sentence of a broken search is there, the one of an empty search
 * is not.
 *
 * The second test is the reason the `failed` variant carries a `failureReason` at
 * all. If the four reasons collapsed into one sentence the contract would be
 * carrying a key nobody reads, so the test holds three sentences apart — the
 * reason the reader can act on, the one they cannot, and «not found» — and checks
 * that only the first offers to try again.
 */
import { paths } from "../../src/app/paths";
import { it as words } from "../../src/i18n/it";
import {
  aFailedLookup,
  createLookupMock,
  loggedOutScenario,
} from "../mocks/index";
import { expect, test } from "./fixtures";

test("a search that broke says so, and never says «not found»", async ({
  page,
  mock,
}) => {
  await mock([
    ...loggedOutScenario,
    createLookupMock([aFailedLookup("ai_unavailable")]),
  ]);

  await page.goto(paths.lookup);
  await page.getByLabel(words.lookup.formQueryLabel).fill("Buona Crocchetta");
  await page.getByRole("button", { name: words.lookup.submit }).click();

  await expect(
    page.getByRole("heading", {
      name: words.lookup.failed.ai_unavailable.title,
    }),
  ).toBeVisible();
  await expect(
    page.getByText(words.lookup.failed.ai_unavailable.description),
  ).toBeVisible();

  // The two outcomes are two sentences: a reader must be able to tell them apart.
  await expect(
    page.getByRole("heading", { name: words.lookup.notFound.no_match.title }),
  ).toHaveCount(0);

  // The provider may well answer the next time: the way out is to ask again.
  await expect(
    page.getByRole("button", { name: words.lookup.retry }),
  ).toBeVisible();
});

test("the reason a search broke is what the reader is told, one sentence each", async ({
  page,
  mock,
}) => {
  await mock([
    ...loggedOutScenario,
    createLookupMock([aFailedLookup("timeout")]),
  ]);

  await page.goto(paths.lookup);
  await page.getByLabel(words.lookup.formQueryLabel).fill("Buona Crocchetta");
  await page.getByRole("button", { name: words.lookup.submit }).click();

  await expect(
    page.getByRole("heading", { name: words.lookup.failed.timeout.title }),
  ).toBeVisible();
  // Neither the sentence of another reason, nor the one of an empty search.
  await expect(
    page.getByRole("heading", {
      name: words.lookup.failed.ai_invalid_response.title,
    }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: words.lookup.notFound.no_match.title }),
  ).toHaveCount(0);
  // Running out of time is worth another go.
  await expect(
    page.getByRole("button", { name: words.lookup.retry }),
  ).toBeVisible();
});

test("a search whose answer we cannot read says so, and does not ask for another go", async ({
  page,
  mock,
}) => {
  await mock([
    ...loggedOutScenario,
    createLookupMock([aFailedLookup("ai_invalid_response")]),
  ]);

  await page.goto(paths.lookup);
  await page.getByLabel(words.lookup.formQueryLabel).fill("Buona Crocchetta");
  await page.getByRole("button", { name: words.lookup.submit }).click();

  await expect(
    page.getByRole("heading", {
      name: words.lookup.failed.ai_invalid_response.title,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: words.lookup.failed.timeout.title }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: words.lookup.notFound.no_match.title }),
  ).toHaveCount(0);

  // Asking again would give the same answer, so the way out is the catalogue.
  await expect(
    page.getByRole("button", { name: words.lookup.retry }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: words.lookup.goToCatalogue }),
  ).toBeVisible();
});
