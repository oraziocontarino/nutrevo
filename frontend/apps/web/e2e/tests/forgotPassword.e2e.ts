/**
 * La richiesta di un collegamento per reimpostare la password.
 *
 * **Il punto del test è che la conferma non dica niente.** Il server risponde lo
 * stesso `202` a un indirizzo noto e a uno sconosciuto apposta: se questa schermata
 * si comportasse diversamente nei due casi, diventerebbe il modo più comodo per
 * chiedere «questa persona è iscritta qui?». Per questo il percorso si fa due volte,
 * con due indirizzi, e alla fine si confrontano le due schermate parola per parola.
 */
import { paths } from "../../src/app/paths";
import { A_USER_EMAIL } from "../mocks/factories/auth";
import { it as words } from "../../src/i18n/it";
import { loggedOutScenario, requestPasswordResetMock } from "../mocks/index";
import { expect, test } from "./fixtures";

/** Uno è l'indirizzo che i finti conoscono, l'altro no. Non cambia nulla. */
const ADDRESSES = [A_USER_EMAIL, "nessuno-di-qui@example.com"] as const;

test("la conferma è la stessa per un indirizzo noto e per uno sconosciuto", async ({
  page,
  mock,
}) => {
  await mock([...loggedOutScenario, requestPasswordResetMock()]);

  const confirmations: string[] = [];

  for (const address of ADDRESSES) {
    await page.goto(paths.forgotPassword);

    await page.getByLabel(words.forgotPassword.emailLabel).fill(address);
    await page
      .getByRole("button", { name: words.forgotPassword.submit })
      .click();

    // `Alert` di tono `success` porta `role="status"`: l'esito è annunciato.
    const confirmation = page.getByRole("status");
    await expect(confirmation).toContainText(words.forgotPassword.sentTitle);
    await expect(confirmation).toContainText(
      words.forgotPassword.sentDescription,
    );

    // Il form ha lasciato il posto alla conferma: non c'è più niente da inviare.
    await expect(page.getByLabel(words.forgotPassword.emailLabel)).toHaveCount(
      0,
    );
    await expect(
      page.getByRole("link", { name: words.forgotPassword.backToLogin }),
    ).toBeVisible();

    confirmations.push((await confirmation.innerText()).trim());
  }

  const [known, unknown] = confirmations;
  expect(known).toBeTruthy();
  expect(known).toBe(unknown);
});
