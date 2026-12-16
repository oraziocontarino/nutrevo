/**
 * The assisted search looked and the product is not there.
 *
 * `not_found` means exactly that: the search was made and found nothing. It is the
 * twin of `lookupFailed.e2e.ts`, which is the other thing — the search broke — and
 * the two must never say the same sentence.
 */
import { paths } from "../../src/app/paths";
import { it as words } from "../../src/i18n/it";
import {
  aNotFoundLookup,
  createLookupMock,
  loggedOutScenario,
} from "../mocks/index";
import { expect, test } from "./fixtures";

test("a search that found nothing says so, and offers another description", async ({
  page,
  mock,
}) => {
  await mock([...loggedOutScenario, createLookupMock([aNotFoundLookup()])]);

  await page.goto(paths.lookup);
  await page
    .getByLabel(words.lookup.formQueryLabel)
    .fill("Crocchette che non esistono");
  await page.getByRole("button", { name: words.lookup.submit }).click();

  await expect(
    page.getByRole("heading", { name: words.lookup.notFound.no_match.title }),
  ).toBeVisible();
  await expect(
    page.getByText(words.lookup.notFound.no_match.description),
  ).toBeVisible();

  // Not the sentence of a search that broke, whichever way it might have broken.
  await expect(
    page.getByRole("heading", { name: words.lookup.failed.unknown.title }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: words.lookup.failed.timeout.title }),
  ).toHaveCount(0);

  await expect(
    page.getByRole("button", { name: words.lookup.retry }),
  ).toBeVisible();
});
