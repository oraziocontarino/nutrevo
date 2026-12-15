/**
 * Il giro completo con un fornitore, e i due ritorni che non aprono una sessione.
 *
 * Il «fornitore», qui, è l'applicazione stessa: `startOAuth` risponde un
 * `authorizationUrl` che punta alla **nostra** rotta di ritorno, con `code` e
 * `state` già in query. Così il giro è intero — bottone, uscita dalla pagina,
 * rientro, scambio — senza che il browser esca dalla suite. L'origine non è scritta
 * a mano: arriva da `baseURL`, cioè dalla configurazione di Playwright.
 *
 * L'ultimo test è l'altra faccia dei bottoni: **nessun fornitore configurato**, e
 * allora non si disegna né il bottone né il divisore. Un «Accedi con Google» che non
 * risponde è peggio della sua assenza.
 */
import { paths } from "../../src/app/paths";
import { it as words } from "../../src/i18n/it";
import {
  A_OAUTH_STATE,
  AN_OAUTH_CODE,
  anOAuthStart,
  authProvidersMock,
  baseScenario,
  completeOAuthEmailTakenMock,
  completeOAuthMock,
  completeOAuthStateInvalidMock,
  loggedOutScenario,
  startOAuthMock,
} from "../mocks/index";
import { expect, test } from "./fixtures";

/** Dove torna il fornitore, con quello che il fornitore avrebbe messo in query. */
function callbackUrl(baseURL: string | undefined, state: string): string {
  if (baseURL === undefined) {
    throw new Error("Playwright non ha un baseURL: la configurazione è rotta.");
  }
  return new URL(
    `${paths.oauthCallback("google")}?code=${AN_OAUTH_CODE}&state=${state}`,
    baseURL,
  ).toString();
}

const signInWithGoogle = `${words.oauth.signInWith} ${words.oauth.providers.google}`;

test("l'accesso con un fornitore riporta indietro e apre la sessione", async ({
  page,
  mock,
  baseURL,
}) => {
  const authorizationUrl = callbackUrl(baseURL, A_OAUTH_STATE);

  await mock([
    ...baseScenario,
    // Un fornitore solo: un bottone solo da premere.
    authProvidersMock(["google"]),
    startOAuthMock(() => anOAuthStart({ authorizationUrl })),
    completeOAuthMock(),
  ]);

  await page.goto(paths.login);

  await page
    .getByRole("button", { name: signInWithGoogle, exact: true })
    .click();

  await expect(page).toHaveURL(paths.search);
  await expect(
    page.getByRole("heading", { level: 1, name: words.search.title }),
  ).toBeVisible();
});

test("uno `state` che non combacia si dice, e si offre di ricominciare", async ({
  page,
  mock,
  baseURL,
}) => {
  await mock([...loggedOutScenario, completeOAuthStateInvalidMock()]);

  await page.goto(callbackUrl(baseURL, "state-che-non-combacia"));

  const notice = page.getByRole("alert");
  await expect(notice).toContainText(words.oauth.stateInvalidTitle);
  await expect(notice).toContainText(words.oauth.stateInvalidDescription);
  // In whitelist: la pagina lo spiega, il middleware non ci mette il suo avviso.
  await expect(
    page.getByRole("button", { name: words.app.dismissAlert }),
  ).toHaveCount(0);

  await page
    .getByRole("button", { name: words.oauth.retry, exact: true })
    .click();
  await expect(page).toHaveURL(paths.login);
});

test("un indirizzo già registrato è un'informazione, non un errore", async ({
  page,
  mock,
  baseURL,
}) => {
  await mock([...loggedOutScenario, completeOAuthEmailTakenMock()]);

  await page.goto(callbackUrl(baseURL, A_OAUTH_STATE));

  // Tono `info`, quindi `role="status"`: letto quando l'utente è fermo, non subito.
  const notice = page.getByRole("status");
  await expect(notice).toContainText(words.oauth.emailTakenTitle);
  await expect(notice).toContainText(words.oauth.emailTakenDescription);
  // E non è un avviso: niente `role="alert"` da nessuna parte.
  await expect(page.getByRole("alert")).toHaveCount(0);

  await expect(
    page
      .getByRole("main")
      .getByRole("button", { name: words.nav.login, exact: true }),
  ).toBeVisible();
});

test("senza fornitori configurati non compaiono né i bottoni né il divisore", async ({
  page,
  mock,
}) => {
  await mock([...loggedOutScenario, authProvidersMock([])]);

  await page.goto(paths.login);

  await expect(
    page.getByRole("heading", { level: 1, name: words.login.title }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: signInWithGoogle, exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", {
      name: `${words.oauth.signInWith} ${words.oauth.providers.apple}`,
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(page.getByText(words.oauth.separator)).toHaveCount(0);
});
