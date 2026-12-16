/**
 * The public half of the application, opened by somebody who is not signed in.
 *
 * The decision is written in `docs/tech/API.md`: the catalogue and the rankings
 * are readable without an account, because a sheet that can be read without
 * signing in can be indexed and sent to a friend as a link. A screen that asks
 * for something of the reader's while nobody is signed in gets a `401`, the error
 * middleware ends the session — correctly — and the reader is thrown onto the
 * sign in page. From the outside that looks like a wall around a public page.
 *
 * So these three tests install **no fake at all for `/api/me/*`**. The fixture
 * fails a test on any request nobody foresaw, which makes the assertion exact:
 * if the sheet ever asks for the favourites or writes a line of history while
 * signed out, the test fails on the call itself, before any assertion about what
 * is on the screen.
 */
import { paths } from "../../src/app/paths";
import { it as words, productTitle } from "../../src/i18n/it";
import {
  aProduct,
  listProductsMock,
  loginMock,
  productAlternativesMock,
  productEvaluationMock,
  productMock,
  rankingCategoriesMock,
  rankingMock,
  type AnyMock,
} from "../mocks/index";
import { expect, test } from "./fixtures";

/**
 * The public world: everything `loggedOutScenario` holds, **without** the `401`
 * answers for `/api/me/*`. Here those calls must not happen at all, and a fake
 * that answered them — even with a `401` — would hide exactly what is being
 * proven.
 */
const publicScenario: readonly AnyMock[] = [
  loginMock(),
  listProductsMock([aProduct()]),
  productMock(),
  productEvaluationMock(),
  productAlternativesMock([]),
  rankingCategoriesMock([]),
  rankingMock([]),
];

test("a visitor with no session reads a product sheet and stays on it", async ({
  page,
  mock,
}) => {
  const product = aProduct();
  await mock(publicScenario);

  await page.goto(paths.product(product.id));

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: productTitle(product.brand, product.name),
    }),
  ).toBeVisible();

  // Not thrown onto the sign in page.
  expect(new URL(page.url()).pathname).toBe(paths.product(product.id));
  await expect(
    page.getByRole("heading", { name: words.login.title }),
  ).toHaveCount(0);

  // No star that would do nothing.
  await expect(
    page.getByRole("button", { name: words.product.addFavorite }),
  ).toHaveCount(0);
  // As a guest the product sheet offers no way in to the sign in page: signing in
  // is a destination of the navigation (outside `main`), not a part of the sheet.
  // Checked as a rule, not as one sentence, so a reworded invitation fails too.
  const main = page.getByRole("main");
  await expect(main.locator(`a[href$="${paths.login}"]`)).toHaveCount(0);
  await expect(
    main.getByRole("button", { name: /accedi|login|registr/i }),
  ).toHaveCount(0);
});

test("a visitor with no session reads the alternatives of a product", async ({
  page,
  mock,
}) => {
  const product = aProduct();
  await mock(publicScenario);

  await page.goto(paths.productAlternatives(product.id));

  await expect(
    page.getByRole("heading", { level: 1, name: words.alternatives.title }),
  ).toBeVisible();
  expect(new URL(page.url()).pathname).toBe(
    paths.productAlternatives(product.id),
  );
});

test("a visitor with no session reads the rankings", async ({ page, mock }) => {
  await mock(publicScenario);

  await page.goto(paths.rankings);

  await expect(
    page.getByRole("heading", { level: 1, name: words.rankings.title }),
  ).toBeVisible();
  expect(new URL(page.url()).pathname).toBe(paths.rankings);
});
