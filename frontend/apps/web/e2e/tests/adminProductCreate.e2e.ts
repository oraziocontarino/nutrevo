/**
 * L'amministratore censisce un prodotto che ha davanti.
 *
 * Il percorso che conta è quello dell'indirizzo: si incolla la pagina del negozio,
 * il modulo si compila, si corregge un campo, si salva, e il prodotto c'è. Le tre
 * cose che lo rendono sicuro sono provate a parte: la lettura **non salva niente**,
 * il codice a barre con la cifra sbagliata si ferma **prima** di partire, e un prodotto
 * già a catalogo si mostra invece di rifiutarsi.
 */
import { paths } from "../../src/app/paths";
import { it as words } from "../../src/i18n/it";
import {
  adminScenario,
  anAdminSession,
  aProduct,
  capabilitiesMock,
  createProductMock,
  duplicateProductMock,
  extractProductMock,
  seedSession,
} from "../mocks/index";
import { expect, test } from "./fixtures";

const ADDRESS = "https://shop.example.com/adult-chicken";
const copy = words.adminProductCreate;

test("si incolla un indirizzo, il modulo si compila, si corregge un campo e si salva", async ({
  page,
  mock,
}) => {
  const saved: unknown[] = [];
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST") {
      writes.push(new URL(request.url()).pathname);
    }
    if (
      request.method() === "POST" &&
      new URL(request.url()).pathname === "/api/admin/products"
    ) {
      saved.push(request.postDataJSON());
    }
  });

  await seedSession(page, anAdminSession());
  await mock([...adminScenario, extractProductMock(), createProductMock()]);

  await page.goto(paths.adminProductNew);

  await page.getByLabel(copy.addressLabel).fill(ADDRESS);
  await page.getByRole("button", { name: copy.addressRead }).click();

  await expect(page.getByText(copy.addressFilled)).toBeVisible();
  // Compilato, e non salvato: la lettura è l'unica scrittura partita finora.
  expect(writes).toEqual(["/api/admin/products/extract"]);
  expect(saved).toHaveLength(0);

  // Il voto si vede prima di salvare, e viene dal motore nel browser.
  await expect(
    page.getByRole("group", { name: copy.previewTitle }),
  ).toBeVisible();

  const brand = page.getByLabel(words.adminProduct.brandLabel);
  await expect(brand).toHaveValue(aProduct().brand);
  await brand.fill("Marca Corretta");

  await page.getByRole("button", { name: copy.save }).click();

  await expect(page.getByText(copy.createdTitle)).toBeVisible();
  expect(saved).toHaveLength(1);
  expect(saved[0]).toMatchObject({
    brand: "Marca Corretta",
    sources: [{ url: ADDRESS }],
  });

  // E il prodotto c'è: il collegamento porta alla sua scheda.
  await page.getByRole("link", { name: copy.createdOpen }).click();
  await expect(page).toHaveURL(paths.product(aProduct().id));
});

test("un codice a barre con la cifra sbagliata si ferma prima di partire", async ({
  page,
  mock,
}) => {
  const saved: unknown[] = [];
  page.on("request", (request) => {
    if (
      request.method() === "POST" &&
      new URL(request.url()).pathname === "/api/admin/products"
    ) {
      saved.push(request.postDataJSON());
    }
  });

  await seedSession(page, anAdminSession());
  await mock([...adminScenario, extractProductMock(), createProductMock()]);

  await page.goto(paths.adminProductNew);
  await page.getByLabel(copy.addressLabel).fill(ADDRESS);
  await page.getByRole("button", { name: copy.addressRead }).click();
  await expect(page.getByText(copy.addressFilled)).toBeVisible();

  await page.getByLabel(words.adminProduct.barcodeLabel).fill("4006381333932");
  await page.getByRole("button", { name: copy.save }).click();

  await expect(page.getByText(copy.barcodeBadDigit)).toBeVisible();
  expect(saved).toHaveLength(0);
});

test("un prodotto già a catalogo si mostra, e non si perde quello che si è scritto", async ({
  page,
  mock,
}) => {
  await seedSession(page, anAdminSession());
  await mock([...adminScenario, extractProductMock(), duplicateProductMock()]);

  await page.goto(paths.adminProductNew);
  await page.getByLabel(copy.addressLabel).fill(ADDRESS);
  await page.getByRole("button", { name: copy.addressRead }).click();
  await expect(page.getByText(copy.addressFilled)).toBeVisible();

  await page.getByRole("button", { name: copy.save }).click();

  await expect(page.getByText(copy.duplicateTitle)).toBeVisible();
  await expect(
    page.getByRole("link", { name: copy.duplicateOpen }),
  ).toHaveAttribute("href", paths.adminProduct(aProduct().id));
  // Quello che era stato scritto è ancora lì.
  await expect(page.getByLabel(words.adminProduct.brandLabel)).toHaveValue(
    aProduct().brand,
  );
});

test("quello che si è scritto sopravvive a una pagina ricaricata", async ({
  page,
  mock,
}) => {
  await seedSession(page, anAdminSession());
  await mock([...adminScenario]);

  await page.goto(paths.adminProductNew);
  await page.getByLabel(words.adminProduct.brandLabel).fill("Marca a metà");
  // Si salva da sé: nessun bottone da premere prima che arrivi la telefonata.
  await page.reload();

  await expect(page.getByText(copy.restoredTitle)).toBeVisible();
  await expect(page.getByLabel(words.adminProduct.brandLabel)).toHaveValue(
    "Marca a metà",
  );

  await page.getByRole("button", { name: copy.discardDraft }).click();
  await expect(page.getByLabel(words.adminProduct.brandLabel)).toHaveValue("");
});

test("dove le pagine non si possono leggere il campo dell'indirizzo non c'è, e non c'è nessuna via per incollarne uno", async ({
  page,
  mock,
}) => {
  const reads: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/admin/products/extract") {
      reads.push(request.url());
    }
  });

  await seedSession(page, anAdminSession());
  await mock([
    ...adminScenario,
    capabilitiesMock({ pageReading: false }),
    createProductMock(),
  ]);

  await page.goto(paths.adminProductNew);

  // Il modulo a mano c'è: la funzione spenta non porta via il resto.
  await expect(page.getByLabel(words.adminProduct.brandLabel)).toBeVisible();
  // E in nessun modo si arriva a un indirizzo: né campo, né bottone, né il segnaposto dell'indirizzo.
  await expect(page.getByLabel(copy.addressLabel)).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: copy.addressRead }),
  ).toHaveCount(0);
  await expect(page.getByPlaceholder(copy.addressPlaceholder)).toHaveCount(0);
  await expect(page.getByText(copy.addressOff)).toBeVisible();
  expect(reads).toHaveLength(0);
});

test("dove le pagine si leggono il campo dell'indirizzo c'è", async ({
  page,
  mock,
}) => {
  await seedSession(page, anAdminSession());
  await mock([...adminScenario, capabilitiesMock({ pageReading: true })]);

  await page.goto(paths.adminProductNew);

  await expect(page.getByLabel(copy.addressLabel)).toBeVisible();
  await expect(page.getByText(copy.addressOff)).toHaveCount(0);
});
