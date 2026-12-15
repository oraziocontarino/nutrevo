/**
 * A product is put among the favourites and taken out again, and the list follows.
 *
 * Nothing in the app calls `refetch()`: adding and removing invalidate the tag of
 * the list in `api-client`. The fake is a little store — one product, saved or not —
 * so the list really does answer differently after a write, and the test can watch
 * the two screens agree.
 */
import { paths } from "../../src/app/paths";
import { it as words, productTitle } from "../../src/i18n/it";
import {
  aFavorite,
  anEvaluation,
  aProduct,
  baseScenario,
  favoritesMocks,
  seedSession,
} from "../mocks/index";
import { expect, test } from "./fixtures";

test("a product is added to the favourites and removed from the list", async ({
  page,
  mock,
}) => {
  const product = aProduct();
  const favorite = aFavorite({
    product,
    evaluation: anEvaluation({ productId: product.id }),
  });
  const title = productTitle(product.brand, product.name);

  await seedSession(page);
  // Registered after the base, so its favourites answer instead of the empty ones.
  await mock([...baseScenario, ...favoritesMocks(favorite)]);

  await page.goto(paths.product(product.id));

  await page.getByRole("button", { name: words.product.addFavorite }).click();
  await expect(
    page.getByRole("button", { name: words.product.removeFavorite }),
  ).toBeVisible();

  // The old address of the favourites, which is in somebody's bookmarks: it must
  // still land on the tab of «I miei prodotti» that holds them.
  await page.goto(paths.legacyFavorites);
  await expect(page).toHaveURL(paths.mineFavorites);
  const saved = page.getByRole("list", { name: words.favorites.listLabel });
  await expect(saved.getByRole("link", { name: title })).toBeVisible();

  await page
    .getByRole("button", {
      name: `${words.product.removeFavorite}: ${title}`,
    })
    .click();

  await expect(
    page.getByRole("heading", { name: words.favorites.emptyTitle }),
  ).toBeVisible();
  await expect(saved).toHaveCount(0);
});
