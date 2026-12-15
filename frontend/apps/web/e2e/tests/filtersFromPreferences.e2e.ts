/**
 * Il filtro dedotto dalle preferenze alimentari, detto ad alta voce.
 *
 * Applicarlo in silenzio sarebbe peggio di non applicarlo: chi non capisce perché
 * mancano dei risultati dà la colpa all'applicazione. Quindi la riga compare, e si
 * toglie in un tocco.
 *
 * E non compare mai sopra una scelta esplicita: **un indirizzo che porta già dei
 * filtri vince sulla deduzione**. Quel caso si prova aspettando la risposta delle
 * preferenze — non un tempo: se la riga dovesse comparire, a quel punto sarebbe già
 * comparsa.
 */
import { paths } from "../../src/app/paths";
import { it as words, translate } from "../../src/i18n/it";
import {
  baseScenario,
  dietaryPreferencesMock,
  emptyDietaryPreferences,
  seedSession,
} from "../mocks/index";
import { expect, test } from "./fixtures";

const PREFERENCES_PATH = "/api/me/preferences";
const hintText = words.filters.fromPreferences(translate.species("cat"));

test("la specie salvata filtra la ricerca, e la riga che lo dice si toglie in un tocco", async ({
  page,
  mock,
}) => {
  await seedSession(page);
  await mock([
    ...baseScenario,
    dietaryPreferencesMock(emptyDietaryPreferences({ species: "cat" })),
  ]);

  await page.goto(paths.search);

  await expect(page.getByText(hintText)).toBeVisible();
  await expect(page).toHaveURL(`${paths.search}?species=cat`);

  await page
    .getByRole("button", { name: words.filters.removeFromPreferences })
    .click();

  await expect(page.getByText(hintText)).toHaveCount(0);
  await expect(page).toHaveURL(paths.search);
});

test("un indirizzo che porta già un filtro non si fa correggere dalle preferenze", async ({
  page,
  mock,
}) => {
  await seedSession(page);
  await mock([
    ...baseScenario,
    dietaryPreferencesMock(emptyDietaryPreferences({ species: "cat" })),
  ]);

  const preferences = page.waitForResponse(
    (response) => new URL(response.url()).pathname === PREFERENCES_PATH,
  );
  await page.goto(`${paths.search}?species=dog`);
  await preferences;

  await expect(page).toHaveURL(`${paths.search}?species=dog`);
  await expect(page.getByText(hintText)).toHaveCount(0);
  await expect(
    page.getByRole("button", {
      name: translate.species("dog"),
      exact: true,
    }),
  ).toHaveAttribute("aria-pressed", "true");
});
