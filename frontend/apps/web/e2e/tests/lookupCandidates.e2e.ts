/**
 * The assisted search is not sure: it proposes three products and the reader picks
 * one.
 *
 * Three is the ceiling of the contract, and the list is a real list with a name, so
 * the test counts its items instead of counting cards on the screen.
 */
import { paths } from "../../src/app/paths";
import {
  it as words,
  productTitle,
  scoreAccessibleLabel,
} from "../../src/i18n/it";
import {
  aCandidatesLookup,
  anEvaluation,
  aProduct,
  aResolvedLookup,
  baseScenario,
  createLookupMock,
  seedSession,
  selectLookupCandidateMock,
  threeProductCandidates,
} from "../mocks/index";
import { expect, test } from "./fixtures";

test("the reader picks one of the three candidates and gets its sheet", async ({
  page,
  mock,
}) => {
  const candidates = threeProductCandidates();
  const chosen = candidates[1];
  if (chosen === undefined) {
    throw new Error("The fixture must propose three candidates.");
  }
  const product = aProduct();
  const evaluation = anEvaluation({ productId: product.id });

  const chosenIds: unknown[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/select")) {
      chosenIds.push(request.postDataJSON());
    }
  });

  await seedSession(page);
  await mock([
    ...baseScenario,
    createLookupMock([aCandidatesLookup(candidates)]),
    selectLookupCandidateMock([aResolvedLookup({ product, evaluation })]),
  ]);

  await page.goto(paths.lookup);
  await page.getByLabel(words.lookup.formQueryLabel).fill("Buona Crocchetta");
  await page.getByRole("button", { name: words.lookup.submit }).click();

  const proposed = page.getByRole("list", {
    name: words.lookup.candidatesListLabel,
  });
  await expect(proposed).toBeVisible();
  await expect(proposed.getByRole("listitem")).toHaveCount(3);

  await page
    .getByRole("button", {
      name: `${words.lookup.chooseCandidate}: ${productTitle(chosen.brand, chosen.name)}`,
    })
    .click();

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

  // The choice travelled as the contract's `candidate` variant, with the identifier
  // of the candidate the reader pressed.
  expect(chosenIds).toEqual([
    { choice: { kind: "candidate", candidateId: chosen.candidateId } },
  ]);
});
