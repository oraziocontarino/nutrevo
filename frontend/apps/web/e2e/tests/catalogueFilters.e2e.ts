/**
 * I filtri del catalogo, che vivono nell'URL.
 *
 * È lì che sta il valore di questi percorsi: **un filtro che non si può mandare a
 * un amico non è un filtro**. Per questo i finti sono appuntati sulla query —
 * `listProductsQueryMock` mette i parametri dentro `matchUrl` — e l'unica prova che
 * la richiesta sia partita con i filtri giusti è il prodotto che compare: una sola
 * combinazione risponde il gatto, e una schermata che perdesse `targets` leggerebbe
 * la lista di qualcun altro e il test cadrebbe sul nome del prodotto.
 */
import { paths } from "../../src/app/paths";
import { it as words, productTitle, translate } from "../../src/i18n/it";
import {
  aProduct,
  listProductsQueryMock,
  loggedOutScenario,
} from "../mocks/index";
import { expect, test } from "./fixtures";

/** Abbastanza lungo da far partire la ricerca (`MIN_LOOKUP_QUERY_LENGTH`). */
const SEARCH = "crocchette";

const dog = aProduct();
const cat = aProduct({
  id: "prd-micio-felice-sterilised",
  brand: "Micio Felice",
  name: "Sterilised Chicken",
  species: "cat",
  barcode: "8012345678927",
});

const dogTitle = productTitle(dog.brand, dog.name);
const catTitle = productTitle(cat.brand, cat.name);

const CAT = translate.species("cat");
const NEUTERED = translate.productTarget("neutered");
const WEIGHT = translate.productTarget("weight_control");

test("la pastiglia Gatto entra nell'URL e cambia i risultati", async ({
  page,
  mock,
}) => {
  await mock([
    ...loggedOutScenario,
    listProductsQueryMock(`search=${SEARCH}`, [dog]),
    // Registrato dopo: a parità di priorità vince, e combacia solo con il gatto.
    listProductsQueryMock(`search=${SEARCH}&species=cat`, [cat]),
  ]);

  await page.goto(paths.search);
  await page.getByLabel(words.search.fieldLabel).fill(SEARCH);
  await expect(page.getByRole("link", { name: dogTitle })).toBeVisible();

  await page.getByRole("button", { name: CAT, exact: true }).click();

  await expect(page).toHaveURL(`${paths.search}?species=cat`);
  await expect(page.getByRole("link", { name: catTitle })).toBeVisible();
  await expect(page.getByRole("link", { name: dogTitle })).toHaveCount(0);
});

test("un collegamento condiviso apre le pastiglie già attive e chiede quei filtri", async ({
  page,
  mock,
}) => {
  await mock([
    ...loggedOutScenario,
    listProductsQueryMock(`search=${SEARCH}`, [dog]),
    listProductsQueryMock(`search=${SEARCH}&species=cat&targets=neutered`, [
      cat,
    ]),
  ]);

  await page.goto(`${paths.search}?species=cat&targets=neutered`);

  // Già attive, senza che nessuno abbia premuto niente.
  await expect(
    page.getByRole("button", { name: CAT, exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("button", { name: words.filters.openLabel(2) }),
  ).toBeVisible();

  await page.getByLabel(words.search.fieldLabel).fill(SEARCH);

  // Solo la combinazione completa risponde il gatto: vederlo è la prova che la
  // richiesta è partita con entrambi i parametri.
  await expect(page.getByRole("link", { name: catTitle })).toBeVisible();
});

test("il foglio dei filtri conta i risultati prima di applicarli", async ({
  page,
  mock,
}) => {
  const three = [dog, cat, aProduct({ id: "prd-terzo", name: "Adult Lamb" })];
  await mock([
    ...loggedOutScenario,
    // Un solo finto per ogni variante della stessa ricerca: il conteggio non
    // cambia, così la frase del bottone è una e sola.
    listProductsQueryMock(`search=${SEARCH}`, three),
  ]);

  await page.goto(paths.search);
  await page.getByLabel(words.search.fieldLabel).fill(SEARCH);
  await expect(page.getByRole("link", { name: dogTitle })).toBeVisible();

  await page.getByRole("button", { name: words.filters.openLabel(0) }).click();

  const sheet = page.getByRole("dialog", { name: words.filters.title });
  await expect(sheet).toBeVisible();

  await sheet.getByRole("button", { name: NEUTERED, exact: true }).click();
  await sheet.getByRole("button", { name: WEIGHT, exact: true }).click();

  const apply = sheet.getByRole("button", {
    name: words.filters.showResults(three.length),
  });
  await expect(apply).toBeVisible();
  await apply.click();

  await expect(sheet).toHaveCount(0);
  // Le due esigenze viaggiano insieme, nell'ordine del contratto.
  expect(new URL(page.url()).searchParams.get("targets")).toBe(
    "neutered,weight_control",
  );
});

test("«Azzera» ripulisce l'indirizzo e poi sparisce", async ({
  page,
  mock,
}) => {
  await mock([
    ...loggedOutScenario,
    listProductsQueryMock(`search=${SEARCH}`, [dog]),
    listProductsQueryMock(`search=${SEARCH}&species=cat`, [cat]),
  ]);

  await page.goto(`${paths.search}?species=cat`);
  await page.getByLabel(words.search.fieldLabel).fill(SEARCH);
  await expect(page.getByRole("link", { name: catTitle })).toBeVisible();

  await page.getByRole("button", { name: words.filters.clear }).click();

  await expect(page).toHaveURL(paths.search);
  await expect(
    page.getByRole("button", { name: words.filters.clear }),
  ).toHaveCount(0);
  await expect(page.getByRole("link", { name: dogTitle })).toBeVisible();
});

test("il tasto indietro annulla il filtro appena messo", async ({
  page,
  mock,
}) => {
  await mock([
    ...loggedOutScenario,
    listProductsQueryMock(`search=${SEARCH}`, [dog]),
    listProductsQueryMock(`search=${SEARCH}&species=cat`, [cat]),
  ]);

  await page.goto(paths.search);
  await page.getByLabel(words.search.fieldLabel).fill(SEARCH);
  await expect(page.getByRole("link", { name: dogTitle })).toBeVisible();

  await page.getByRole("button", { name: CAT, exact: true }).click();
  await expect(page).toHaveURL(`${paths.search}?species=cat`);

  await page.goBack();

  await expect(page).toHaveURL(paths.search);
  await expect(
    page.getByRole("button", { name: CAT, exact: true }),
  ).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("link", { name: dogTitle })).toBeVisible();
});
