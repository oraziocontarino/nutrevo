/**
 * Un codice vero che nessuno conosce: si chiede il nome a chi ha la scatola in mano.
 *
 * Cercare un numero con un motore di ricerca non funziona, quindi il server non ci
 * prova: risponde `not_found` con il motivo `name_needed`. La schermata mostra la
 * domanda — non un vicolo cieco, non un «non l'abbiamo trovato» — e un campo; chi
 * scrive marca e nome riavvia la ricerca **tenendo il codice letto**, e arriva la
 * scheda.
 *
 * Il test guarda tre cose: la domanda compare con il suo campo; la richiesta che parte
 * dopo porta **tutt'e due** le cose, il codice e il nome (è ciò che fa nascere il
 * prodotto con il suo codice a barre); e la scheda arriva.
 *
 * Il secondo test è l'altra metà del controllo: un codice la cui ultima cifra non
 * torna è una lettura sbagliata, e non esce nessuna richiesta.
 */
import type { Page } from "@playwright/test";
import { paths } from "../../src/app/paths";
import {
  it as words,
  scoreAccessibleLabel,
  translate,
} from "../../src/i18n/it";
import {
  anEvaluation,
  aNotFoundLookup,
  aProduct,
  aResolvedLookup,
  A_BARCODE,
  baseScenario,
  createLookupMock,
  seedSession,
} from "../mocks/index";
import { expect, test } from "./fixtures";

/** La sola API del browser che si sostituisce: un decodificatore che legge un codice. */
async function stubDetector(page: Page, barcode: string): Promise<void> {
  await page.addInitScript((code: string) => {
    class StubBarcodeDetector {
      detect(): Promise<readonly { rawValue: string }[]> {
        return Promise.resolve([{ rawValue: code }]);
      }
    }
    Reflect.set(globalThis, "BarcodeDetector", StubBarcodeDetector);
  }, barcode);
}

test("un codice sconosciuto chiede il nome, e la ricerca per nome porta alla scheda", async ({
  page,
  mock,
}) => {
  await stubDetector(page, A_BARCODE);

  const sent: unknown[] = [];
  page.on("request", (request) => {
    if (
      request.method() === "POST" &&
      new URL(request.url()).pathname === "/api/lookups"
    ) {
      sent.push(request.postDataJSON());
    }
  });

  const product = aProduct();
  const evaluation = anEvaluation({ productId: product.id });

  await seedSession(page);
  await mock([
    ...baseScenario,
    // Prima chiamata: il codice non dice niente. Seconda: la ricerca per nome riesce.
    createLookupMock([
      aNotFoundLookup("name_needed"),
      aResolvedLookup({ product, evaluation }),
    ]),
  ]);

  await page.goto(paths.scan);

  // La domanda, con la sua frase di chi ha scansionato.
  await expect(
    page.getByRole("heading", {
      name: words.lookup.notFound.name_needed.title,
    }),
  ).toBeVisible();
  await expect(
    page.getByText(words.lookup.notFound.name_needed.scanDescription),
  ).toBeVisible();

  // Non è il «non trovato»: quella frase qui sarebbe una bugia.
  await expect(
    page.getByRole("heading", { name: words.lookup.notFound.no_match.title }),
  ).toHaveCount(0);

  await page
    .getByLabel(words.lookup.nameNeeded.fieldLabel)
    .fill("Marca Crocchette Pollo");
  await page
    .getByRole("button", { name: words.lookup.nameNeeded.submit })
    .click();

  // La scheda arriva, e la seconda richiesta teneva il codice insieme al nome.
  await expect(page).toHaveURL(paths.product(product.id));
  await expect(
    page.getByRole("img", {
      name: scoreAccessibleLabel(
        evaluation.overallScore,
        evaluation.grade,
        evaluation.band,
      ),
    }),
  ).toBeVisible();
  expect(sent).toEqual([
    { barcode: A_BARCODE },
    { barcode: A_BARCODE, query: "Marca Crocchette Pollo" },
  ]);
});

test("un codice la cui ultima cifra non torna è una lettura sbagliata, e non parte nessuna ricerca", async ({
  page,
  mock,
}) => {
  // Tredici cifre, dunque la forma va bene; l'ultima cifra però non corrisponde.
  await stubDetector(page, "8014030007205");

  const lookups: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/api/lookups")) {
      lookups.push(request.url());
    }
  });

  await seedSession(page);
  await mock([...baseScenario]);

  await page.goto(paths.scan);

  await expect(page.getByText(words.scan.errorTitle)).toBeVisible();
  await expect(page.getByText(translate.scanError("unreadable"))).toBeVisible();
  expect(lookups).toEqual([]);
});
