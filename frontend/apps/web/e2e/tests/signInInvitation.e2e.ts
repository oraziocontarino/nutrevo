/**
 * Una schermata privata **contiene** l'invito ad accedere: non ci rimbalza altrove.
 *
 * È il difetto che l'utente ha segnalato — si chiede la cronologia e si riceve un
 * form, senza sapere perché — e questi due percorsi sono la garanzia che non torni:
 * l'indirizzo resta quello chiesto, e chi accede da lì ci torna sopra invece di
 * essere scaricato sulla ricerca.
 */
import { paths } from "../../src/app/paths";
import { it as words, productTitle } from "../../src/i18n/it";
import {
  A_PASSWORD,
  A_USER_EMAIL,
  aHistoryEntry,
  aProduct,
  currentUserMock,
  listHistoryMock,
  loggedOutScenario,
} from "../mocks/index";
import { expect, test } from "./fixtures";

test("da ospite la cronologia invita ad accedere, restando sul suo indirizzo", async ({
  page,
  mock,
}) => {
  await mock(loggedOutScenario);

  await page.goto(paths.mineHistory);

  await expect(
    page.getByRole("heading", { name: words.auth.historyTitle }),
  ).toBeVisible();
  // Non rimbalzata su `/accesso`: l'indirizzo è ancora quello che è stato chiesto.
  expect(new URL(page.url()).pathname).toBe(paths.mineHistory);
  await expect(
    page.getByRole("heading", { level: 1, name: words.login.title }),
  ).toHaveCount(0);
});

test("dall'invito si accede e si torna da dove si veniva", async ({
  page,
  mock,
}) => {
  const entry = aHistoryEntry({ product: aProduct() });
  await mock([
    ...loggedOutScenario,
    // Dopo l'accesso la cronologia risponde davvero, invece del 401 di prima.
    currentUserMock(),
    listHistoryMock([entry]),
  ]);

  await page.goto(paths.mineHistory);

  // Dentro il contenuto, non il bottone dell'account che sta nel rail.
  const main = page.getByRole("main");
  await main
    .getByRole("button", { name: words.nav.login, exact: true })
    .click();

  await expect(page).toHaveURL(paths.login);

  await page.getByLabel(words.login.emailLabel).fill(A_USER_EMAIL);
  await page.getByLabel(words.login.passwordLabel).fill(A_PASSWORD);
  await main
    .getByRole("button", { name: words.login.submit, exact: true })
    .click();

  await expect(page).toHaveURL(paths.mineHistory);
  await expect(
    page.getByRole("link", {
      name: productTitle(entry.product.brand, entry.product.name),
    }),
  ).toBeVisible();
});
