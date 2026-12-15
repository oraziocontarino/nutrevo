/**
 * I vecchi indirizzi rispondono ancora.
 *
 * Erano vivi, sono nei segnalibri di qualcuno, e un collegamento che funzionava e
 * adesso apre la ricerca è un piccolo tradimento. Tre righe, una per indirizzo.
 */
import { paths } from "../../src/app/paths";
import { baseScenario, seedSession } from "../mocks/index";
import { expect, test } from "./fixtures";

const REDIRECTS = [
  [paths.legacyHistory, paths.mineHistory],
  [paths.legacyFavorites, paths.mineFavorites],
  [paths.legacyPreferences, paths.preferences],
] as const;

test("i vecchi indirizzi portano alle pagine nuove", async ({ page, mock }) => {
  await seedSession(page);
  await mock(baseScenario);

  for (const [legacy, destination] of REDIRECTS) {
    await page.goto(legacy);
    await expect(page).toHaveURL(destination);
  }
});
