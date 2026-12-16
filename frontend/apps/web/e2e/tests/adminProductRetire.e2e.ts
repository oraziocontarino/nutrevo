/**
 * Il ritiro di un prodotto, con la sua conferma.
 *
 * Due regole si provano, e sono quelle che rendono il ritiro diverso da ogni
 * altro bottone del pannello.
 *
 * 1. **La conferma dice che cosa succede davvero.** Non «sei sicuro?», che non
 *    è un'informazione ma un modo di scaricare la responsabilità su chi preme:
 *    dice che il prodotto sparisce dal catalogo per tutti. Si prova guardando
 *    che la frase parli di conseguenze e non faccia una domanda.
 * 2. **Il motivo è obbligatorio.** Il backend lo scrive in una traccia, e un
 *    ritiro senza motivo è una traccia che non serve a niente: senza motivo
 *    valido non parte nessuna richiesta.
 */
import { paths } from "../../src/app/paths";
import { it as words } from "../../src/i18n/it";
import {
  adminScenario,
  anAdminSession,
  aProduct,
  retireProductMock,
  seedSession,
} from "../mocks/index";
import { expect, test } from "./fixtures";

const A_REASON = "I dati vengono da una pagina che descrive un altro formato";

test("ritirare un prodotto chiede conferma, chiede il motivo e dice che cosa succede", async ({
  page,
  mock,
}) => {
  const product = aProduct();

  const sent: unknown[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/retire")) {
      sent.push(request.postDataJSON());
    }
  });

  await seedSession(page, anAdminSession());
  await mock([...adminScenario, retireProductMock()]);

  await page.goto(paths.adminProduct(product.id));

  await page.getByRole("button", { name: words.adminProduct.retire }).click();

  const dialog = page.getByRole("dialog", {
    name: words.adminProduct.retireDialogTitle,
  });
  await expect(dialog).toBeVisible();

  // La conseguenza, scritta: sparisce dal catalogo, per tutti.
  await expect(
    dialog.getByText(words.adminProduct.retireConsequence),
  ).toBeVisible();
  // E nessun «sei sicuro?» al suo posto.
  await expect(dialog.getByText(/sei sicur|confermi\?/i)).toHaveCount(0);

  // Niente motivo, niente ritiro: il modulo valida con lo schema del contratto.
  await dialog
    .getByRole("button", { name: words.adminProduct.retireConfirm })
    .click();
  await expect(dialog).toBeVisible();
  expect(sent).toEqual([]);

  await dialog.getByLabel(words.adminProduct.retireReasonLabel).fill(A_REASON);
  await dialog
    .getByRole("button", { name: words.adminProduct.retireConfirm })
    .click();

  await expect(page.getByText(words.adminProduct.retiredTitle)).toBeVisible();
  expect(sent).toEqual([{ reason: A_REASON }]);
});

test("annullare la conferma non ritira niente", async ({ page, mock }) => {
  const product = aProduct();

  const sent: unknown[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/retire")) {
      sent.push(request.postDataJSON());
    }
  });

  await seedSession(page, anAdminSession());
  await mock([...adminScenario, retireProductMock()]);

  await page.goto(paths.adminProduct(product.id));
  await page.getByRole("button", { name: words.adminProduct.retire }).click();

  const dialog = page.getByRole("dialog", {
    name: words.adminProduct.retireDialogTitle,
  });
  await dialog.getByRole("button", { name: words.app.cancel }).click();

  await expect(dialog).toHaveCount(0);
  expect(sent).toEqual([]);
  await expect(page.getByText(words.adminProduct.retiredTitle)).toHaveCount(0);
});
