/**
 * Reimpostare la password con il token che arriva per email.
 *
 * Tre strade, e il test ne prova quattro cose: che quella buona apra la sessione,
 * che **scaduto e non valido dicano due frasi diverse** — se i due casi passassero
 * con lo stesso testo la distinzione non esisterebbe, e per questo ogni test nega
 * esplicitamente la frase dell'altro — e che senza token non si disegni un form che
 * non potrebbe inviare niente.
 */
import { paths } from "../../src/app/paths";
import { it as words } from "../../src/i18n/it";
import {
  A_PASSWORD,
  baseScenario,
  loggedOutScenario,
  resetPasswordMock,
  resetPasswordTokenExpiredMock,
  resetPasswordTokenInvalidMock,
} from "../mocks/index";
import { expect, test } from "./fixtures";

const A_TOKEN = "e2e-reset-token";
const withToken = `${paths.resetPassword}?token=${A_TOKEN}`;

test("con un token valido la nuova password apre la sessione", async ({
  page,
  mock,
}) => {
  await mock([...baseScenario, resetPasswordMock()]);

  await page.goto(withToken);

  await page.getByLabel(words.resetPassword.passwordLabel).fill(A_PASSWORD);
  await page.getByRole("button", { name: words.resetPassword.submit }).click();

  await expect(page).toHaveURL(paths.search);
  await expect(
    page.getByRole("heading", { level: 1, name: words.search.title }),
  ).toBeVisible();
});

test("un collegamento scaduto lo dice, e non dice che è sbagliato", async ({
  page,
  mock,
}) => {
  await mock([...loggedOutScenario, resetPasswordTokenExpiredMock()]);

  await page.goto(withToken);

  await page.getByLabel(words.resetPassword.passwordLabel).fill(A_PASSWORD);
  await page.getByRole("button", { name: words.resetPassword.submit }).click();

  const notice = page.getByRole("alert");
  await expect(notice).toContainText(words.resetPassword.tokenExpiredTitle);
  await expect(notice).toContainText(
    words.resetPassword.tokenExpiredDescription,
  );
  // L'altra frase, quella del collegamento non valido, qui non c'è.
  await expect(
    page.getByText(words.resetPassword.tokenInvalidTitle),
  ).toHaveCount(0);

  await expect(
    page.getByRole("link", { name: words.resetPassword.requestAnother }),
  ).toBeVisible();
  // In whitelist: nessun avviso di rete sopra a questo.
  await expect(
    page.getByRole("button", { name: words.app.dismissAlert }),
  ).toHaveCount(0);
});

test("un collegamento non valido lo dice, e non dice che è scaduto", async ({
  page,
  mock,
}) => {
  await mock([...loggedOutScenario, resetPasswordTokenInvalidMock()]);

  await page.goto(withToken);

  await page.getByLabel(words.resetPassword.passwordLabel).fill(A_PASSWORD);
  await page.getByRole("button", { name: words.resetPassword.submit }).click();

  const notice = page.getByRole("alert");
  await expect(notice).toContainText(words.resetPassword.tokenInvalidTitle);
  await expect(notice).toContainText(
    words.resetPassword.tokenInvalidDescription,
  );
  await expect(
    page.getByText(words.resetPassword.tokenExpiredTitle),
  ).toHaveCount(0);

  await expect(
    page.getByRole("button", { name: words.app.dismissAlert }),
  ).toHaveCount(0);
});

test("senza token non c'è nessun form, ma l'invito a chiederne uno nuovo", async ({
  page,
  mock,
}) => {
  await mock(loggedOutScenario);

  await page.goto(paths.resetPassword);

  await expect(
    page.getByRole("heading", { name: words.resetPassword.missingTokenTitle }),
  ).toBeVisible();
  await expect(
    page.getByText(words.resetPassword.missingTokenDescription),
  ).toBeVisible();
  await expect(page.getByLabel(words.resetPassword.passwordLabel)).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", { name: words.resetPassword.requestAnother }),
  ).toBeVisible();
});
