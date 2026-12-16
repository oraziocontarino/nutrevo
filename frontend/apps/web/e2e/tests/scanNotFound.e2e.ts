/**
 * Si scansiona un prodotto che nessuno aveva mai cercato, e non si trova.
 *
 * È il percorso che il lettore incontra davvero quando la ricerca assistita non
 * ha una licenza: il catalogo non conosce il codice, il backend apre un lookup
 * `pending` — ed è `pending` **il** segnale che il catalogo non lo conosceva —
 * e la risposta finale è `not_found`. Mai tre candidati inventati, mai un
 * prodotto che non esiste.
 *
 * Il test guarda tre cose, nell'ordine in cui le vede chi legge:
 *
 * 1. l'attesa dice **perché** è lunga: è la prima volta che questo prodotto
 *    viene cercato. Una rotella che gira senza spiegarsi è l'unica cosa che
 *    l'utente ci aveva chiesto di non fargli vedere;
 * 2. la staffetta regge: quando il pannello dell'attesa compare, la scheda
 *    «Codice rilevato» è sparita e di rotelle ne resta **una**. Due attese
 *    contemporanee sono due attese;
 * 3. l'esito è chiaro e dice cosa fare adesso.
 *
 * E una cosa per tutta la durata, che è l'asserzione che conta: **in nessun
 * momento compare un prodotto o un candidato**. Provata come regola e non come
 * assenza di una frase: la pagina non si muove mai dalla scansione, e nessuna
 * chiamata per un prodotto o per una valutazione esce dal browser — senza quei
 * dati una scheda non si può disegnare, comunque la si scriva.
 */
import type { Page } from "@playwright/test";
import { paths } from "../../src/app/paths";
import { it as words } from "../../src/i18n/it";
import {
  aNotFoundLookup,
  aPendingLookup,
  A_BARCODE,
  baseScenario,
  createLookupMock,
  getLookupMock,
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

test("un codice che il catalogo non conosce porta all'attesa spiegata e poi al «non trovato»", async ({
  page,
  mock,
}) => {
  await stubDetector(page, A_BARCODE);

  // Ogni chiamata che esce, per poter dire alla fine che nessuna riguardava un
  // prodotto o una valutazione.
  const asked: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/api/")) {
      asked.push(url.pathname);
    }
  });

  await seedSession(page);
  await mock([
    ...baseScenario,
    // Prima lettura `pending`, seconda `not_found`: il contatore sta nei finti.
    createLookupMock([aPendingLookup()]),
    getLookupMock([aNotFoundLookup()]),
  ]);

  await page.goto(paths.scan);

  // 1. L'attesa, con il suo perché.
  const pending = page.getByRole("heading", {
    name: words.lookup.pendingTitle,
  });
  await expect(pending).toBeVisible();
  await expect(page.getByText(words.lookup.pendingDescription)).toBeVisible();

  // 2. La staffetta: la scheda del codice rilevato ha lasciato il posto, e di
  //    indicatori d'attesa ne resta uno solo.
  await expect(page.getByText(words.scan.detectedTitle)).toHaveCount(0);
  await expect(page.getByRole("progressbar")).toHaveCount(1);

  // 3. L'esito, con la frase di chi ha scansionato — non quella di chi ha
  //    scritto una descrizione, che a lui non direbbe niente.
  await expect(
    page.getByRole("heading", { name: words.lookup.notFound.no_match.title }),
  ).toBeVisible();
  await expect(
    page.getByText(words.lookup.notFound.no_match.scanDescription),
  ).toBeVisible();
  await expect(
    page.getByText(words.lookup.notFound.no_match.description),
  ).toHaveCount(0);

  // E cosa fare adesso: le due strade concrete, tutt'e due premibili.
  await expect(
    page.getByRole("button", { name: words.scan.reset }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: words.lookup.goToCatalogue }),
  ).toBeVisible();

  // La regola, su tutto il percorso: nessun prodotto, nessun candidato.
  await expect(page).toHaveURL(paths.scan);
  await expect(
    page.getByRole("list", { name: words.lookup.candidatesListLabel }),
  ).toHaveCount(0);
  expect(
    asked.filter(
      (path) =>
        path.startsWith("/api/products") || path.startsWith("/api/evaluations"),
    ),
  ).toEqual([]);
});
