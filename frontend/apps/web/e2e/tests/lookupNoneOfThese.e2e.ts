/**
 * «Non è tra questi» — the answer that is **not** one of the candidates.
 *
 * This test exists for one reason: to prove that the way out is a distinct action,
 * outside the list, and that what it sends is the `none` variant of the contract's
 * choice — not a fourth candidate with an identifier invented for it. Modelling it
 * as a list item is the classic mistake, and it would pass every other test here.
 */
import { paths } from "../../src/app/paths";
import { it as words } from "../../src/i18n/it";
import {
  aCandidatesLookup,
  aNotFoundLookup,
  createLookupMock,
  loggedOutScenario,
  selectLookupCandidateMock,
  threeProductCandidates,
} from "../mocks/index";
import { expect, test } from "./fixtures";

test("«non è tra questi» is an action of its own, and sends the none choice", async ({
  page,
  mock,
}) => {
  const candidates = threeProductCandidates();

  const sent: unknown[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/select")) {
      sent.push(request.postDataJSON());
    }
  });

  await mock([
    ...loggedOutScenario,
    createLookupMock([aCandidatesLookup(candidates)]),
    selectLookupCandidateMock([aNotFoundLookup()]),
  ]);

  await page.goto(paths.lookup);
  await page.getByLabel(words.lookup.formQueryLabel).fill("Buona Crocchetta");
  await page.getByRole("button", { name: words.lookup.submit }).click();

  const proposed = page.getByRole("list", {
    name: words.lookup.candidatesListLabel,
  });
  await expect(proposed.getByRole("listitem")).toHaveCount(3);

  // Inside the list there are exactly the three «È questo», and nothing else.
  await expect(proposed.getByRole("button")).toHaveText(
    candidates.map(() => words.lookup.chooseCandidate),
  );
  await expect(
    proposed.getByRole("button", { name: words.lookup.chooseNone }),
  ).toHaveCount(0);

  // The way out lives in a section of its own, with a heading of its own.
  await expect(
    page.getByRole("heading", { name: words.lookup.noneTitle }),
  ).toBeVisible();
  await page.getByRole("button", { name: words.lookup.chooseNone }).click();

  await expect(
    page.getByRole("heading", { name: words.lookup.notFound.no_match.title }),
  ).toBeVisible();

  // No candidate identifier: the body carries the `none` variant, and only it.
  expect(sent).toEqual([{ choice: { kind: "none" } }]);
});
