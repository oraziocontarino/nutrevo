/**
 * L'amministratore corregge un prodotto, e il voto cambia sotto i suoi occhi.
 *
 * È il test che difende la decisione più importante di questa schermata: il
 * voto nuovo si calcola **nel browser**, con `scoreRecipe` dei contratti, prima
 * di salvare. Nessuna richiesta parte mentre si scrive, e il voto si muove lo
 * stesso: le due cose insieme sono la prova che il motore gira qui e non che
 * qualcuno sta interrogando il server a ogni tasto.
 */
import { paths } from "../../src/app/paths";
import { it as words } from "../../src/i18n/it";
import {
  adminScenario,
  anAdminSession,
  aProduct,
  seedSession,
  updateProductMock,
} from "../mocks/index";
import { expect, test } from "./fixtures";

const A_REASON = "La composizione è quella stampata sul sacco da 12 kg";

test("correggere la composizione aggiorna il voto prima del salvataggio", async ({
  page,
  mock,
}) => {
  const product = aProduct();

  const sent: unknown[] = [];
  let callsWhileTyping = 0;
  page.on("request", (request) => {
    if (request.method() === "PATCH") {
      sent.push(request.postDataJSON());
    }
  });

  await seedSession(page, anAdminSession());
  await mock([...adminScenario, updateProductMock()]);

  await page.goto(paths.adminProduct(product.id));

  const preview = page.getByRole("group", {
    name: words.adminProduct.previewTitle,
  });
  await expect(preview).toBeVisible();
  // Finché non si tocca niente, il voto non cambia e lo dice a parole invece
  // di lasciare due dischi identici da confrontare a occhio.
  await expect(
    page.getByText(words.adminProduct.previewUnchanged),
  ).toBeVisible();

  const before = (await preview.textContent()) ?? "";

  // Da qui in poi nessuna richiesta deve partire: il motore è nel browser.
  page.on("request", () => {
    callsWhileTyping += 1;
  });

  await page
    .getByLabel(`${words.adminProduct.ingredientNameLabel} 1`)
    .fill("Mais");

  // Il voto si è mosso, e la frase «non cambia» è sparita.
  await expect(page.getByText(words.adminProduct.previewUnchanged)).toHaveCount(
    0,
  );
  await expect.poll(async () => preview.textContent()).not.toBe(before);
  expect(callsWhileTyping).toBe(0);

  await page.getByLabel(words.adminProduct.reasonLabel).fill(A_REASON);
  await page.getByRole("button", { name: words.adminProduct.save }).click();

  await expect(page.getByText(words.adminProduct.savedTitle)).toBeVisible();

  // Solo i campi cambiati davvero: «cambiare niente» non è una modifica, e
  // mandare nove campi uguali svuoterebbe quella regola del contratto.
  expect(sent).toHaveLength(1);
  const body = sent[0] as { reason: string; changes: Record<string, unknown> };
  expect(body.reason).toBe(A_REASON);
  expect(Object.keys(body.changes)).toEqual(["recipe"]);
});

test("senza modifiche il salvataggio non è nemmeno offerto", async ({
  page,
  mock,
}) => {
  const product = aProduct();

  await seedSession(page, anAdminSession());
  await mock([...adminScenario, updateProductMock()]);

  await page.goto(paths.adminProduct(product.id));

  await expect(
    page.getByRole("button", { name: words.adminProduct.save }),
  ).toBeDisabled();
});

test("il codice a barre si legge e non si cambia, con la ragione accanto", async ({
  page,
  mock,
}) => {
  const product = aProduct();

  await seedSession(page, anAdminSession());
  await mock([...adminScenario, updateProductMock()]);

  await page.goto(paths.adminProduct(product.id));

  // Nessun campo: il contratto tiene `barcode` fuori da `ProductEdit` apposta,
  // e la schermata non ne inventa uno.
  await expect(page.getByLabel(words.adminProduct.barcodeLabel)).toHaveCount(0);
  // Ma il motivo è scritto, o lo si richiederebbe fra un mese.
  await expect(page.getByText(words.adminProduct.barcodeFixed)).toBeVisible();
});
