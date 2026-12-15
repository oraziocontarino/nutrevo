/**
 * Cambiare la password, e impostarne una, che non è la stessa cosa.
 *
 * Due cose vanno provate e nessuna delle due è estetica: che la conferma **dica che
 * le altre sessioni sono state chiuse** — il backend le revoca apposta, e chi non lo
 * sa si convince di essere stato derubato quando il tablet gli richiede l'accesso —
 * e che a chi è entrato solo con un fornitore **non venga chiesta** una password
 * attuale che non esiste.
 */
import { paths } from "../../src/app/paths";
import { it as words } from "../../src/i18n/it";
import {
  A_PASSWORD,
  aSession,
  aUser,
  baseScenario,
  changePasswordMock,
  currentUserMock,
  seedSession,
} from "../mocks/index";
import { expect, test } from "./fixtures";

const A_NEW_PASSWORD = "una-password-nuova";

test("la password cambiata dice anche che gli altri dispositivi dovranno rientrare", async ({
  page,
  mock,
}) => {
  await seedSession(page);
  await mock([...baseScenario, changePasswordMock()]);

  await page.goto(paths.changePassword);

  await page
    .getByLabel(words.changePassword.currentPasswordLabel)
    .fill(A_PASSWORD);
  await page
    .getByLabel(words.changePassword.newPasswordLabel)
    .fill(A_NEW_PASSWORD);
  await page
    .getByRole("button", { name: words.changePassword.submit, exact: true })
    .click();

  const done = page.getByRole("status");
  await expect(done).toContainText(words.changePassword.doneTitle);
  await expect(done).toContainText(words.changePassword.doneDescription);
});

test("chi non ha una password non se la sente chiedere", async ({
  page,
  mock,
}) => {
  // Entrato con un fornitore: nessuna password da dimostrare, solo una da scegliere.
  const user = aUser({ hasPassword: false, linkedProviders: ["google"] });
  await seedSession(page, aSession({ user }));
  await mock([...baseScenario, currentUserMock(user), changePasswordMock()]);

  await page.goto(paths.changePassword);

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: words.changePassword.setTitle,
    }),
  ).toBeVisible();
  await expect(
    page.getByLabel(words.changePassword.currentPasswordLabel),
  ).toHaveCount(0);
  await expect(
    page.getByLabel(words.changePassword.newPasswordLabel),
  ).toBeVisible();

  await page
    .getByLabel(words.changePassword.newPasswordLabel)
    .fill(A_NEW_PASSWORD);
  await page
    .getByRole("button", { name: words.changePassword.setTitle, exact: true })
    .click();

  await expect(page.getByRole("status")).toContainText(
    words.changePassword.doneTitle,
  );
});
