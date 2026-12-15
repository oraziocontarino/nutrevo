/**
 * Aprire un account: quello che va bene, e l'errore che si fa davvero.
 *
 * Il `409 email_taken` è in whitelist apposta — `useRegisterForm` lo mette sotto il
 * campo email, dove si rimedia — e **questo test è ciò che lo dimostra**: se un
 * giorno quella voce smettesse di combaciare, il middleware mostrerebbe il suo
 * avviso di rete e l'ultima asserzione cadrebbe.
 */
import { paths } from "../../src/app/paths";
import { it as words } from "../../src/i18n/it";
import {
  A_PASSWORD,
  baseScenario,
  registerEmailTakenMock,
  registerMock,
} from "../mocks/index";
import { expect, test } from "./fixtures";

const A_NEW_EMAIL = "nuova@example.com";
const A_NEW_NAME = "Nuova";

test("chi si registra entra subito, senza ripassare dal form di accesso", async ({
  page,
  mock,
}) => {
  // Nessuna sessione parcheggiata: si arriva da fuori. `baseScenario` serve perché
  // appena la sessione si apre la schermata di ricerca chiede le preferenze.
  await mock([...baseScenario, registerMock()]);

  await page.goto(paths.register);

  await page.getByLabel(words.register.emailLabel).fill(A_NEW_EMAIL);
  await page.getByLabel(words.register.displayNameLabel).fill(A_NEW_NAME);
  await page.getByLabel(words.register.passwordLabel).fill(A_PASSWORD);
  await page
    .getByRole("button", { name: words.register.submit, exact: true })
    .click();

  await expect(page).toHaveURL(paths.search);
  await expect(
    page.getByRole("heading", { level: 1, name: words.search.title }),
  ).toBeVisible();
});

test("un indirizzo già preso si legge sul campo email, e non come avviso di rete", async ({
  page,
  mock,
}) => {
  await mock([...baseScenario, registerEmailTakenMock()]);

  await page.goto(paths.register);

  await page.getByLabel(words.register.emailLabel).fill(A_NEW_EMAIL);
  await page.getByLabel(words.register.displayNameLabel).fill(A_NEW_NAME);
  await page.getByLabel(words.register.passwordLabel).fill(A_PASSWORD);
  await page
    .getByRole("button", { name: words.register.submit, exact: true })
    .click();

  // Sul campo: il messaggio e lo stato non valido del controllo, non un paragrafo
  // qualunque in fondo alla pagina.
  const email = page.getByLabel(words.register.emailLabel);
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText(words.register.emailTaken)).toBeVisible();

  // Accanto, le due uscite vere.
  const help = page.getByText(words.register.emailTakenHelp);
  await expect(help).toBeVisible();
  await expect(
    help.getByRole("link", { name: words.register.goToLogin, exact: true }),
  ).toBeVisible();
  await expect(
    help.getByRole("link", { name: words.forgotPassword.link }),
  ).toBeVisible();

  // Nessun avviso di rete: l'avviso del middleware porta sempre il suo bottone di
  // chiusura, quindi la sua assenza è la prova che la whitelist ha preso.
  await expect(
    page.getByRole("button", { name: words.app.dismissAlert }),
  ).toHaveCount(0);
  await expect(page).toHaveURL(paths.register);
});
