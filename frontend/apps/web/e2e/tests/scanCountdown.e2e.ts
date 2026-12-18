/**
 * Il conto alla rovescia, e la fotocamera che si chiude da sola.
 *
 * Prova il disegno nuovo nel punto in cui prima si restava appesi: chi inquadra
 * vede cinque secondi scorrere, e a zero **succede qualcosa comunque** — o la
 * ricerca parte, o si dice che non è venuto fuori niente. Prima, dopo una
 * raffica sola, il cancello si disarmava e la schermata diceva «Sto leggendo…»
 * per sempre.
 *
 * Qui non c'è nessun codice a barre da trovare: il rivelatore è sostituito da
 * uno che non trova niente, perché un codice vincerebbe subito, e il percorso
 * da provare è l'altro. La fotocamera è quella finta della suite
 * (`e2e/camera.ts`): un canvas, una pagina per volta.
 *
 * Non si arriva fino a un prodotto, e non è una dimenticanza: leggere davvero
 * vorrebbe dire far girare `tesseract` su un canvas sintetico e pretendere che
 * ne esca una marca. Quello che questo test garantisce è la **macchina**: il
 * conto si vede, la fotocamera si chiude, e la schermata dice a che punto è.
 */
import type { Page } from "@playwright/test";
import { paths } from "../../src/app/paths";
import { it as words } from "../../src/i18n/it";
import { baseScenario, seedSession } from "../mocks/index";
import { stubCamera } from "../camera";
import { expect, test } from "./fixtures";

/** Un rivelatore che non trova mai niente: qui il codice non deve vincere. */
async function stubBlindDetector(page: Page): Promise<void> {
  await page.addInitScript(() => {
    class BlindBarcodeDetector {
      detect(): Promise<readonly { rawValue: string }[]> {
        return Promise.resolve([]);
      }

      static getSupportedFormats(): Promise<readonly string[]> {
        return Promise.resolve(["ean_13"]);
      }
    }

    Object.defineProperty(globalThis, "BarcodeDetector", {
      configurable: true,
      writable: true,
      value: BlindBarcodeDetector,
    });
  });
}

test("il conto alla rovescia si vede, e a zero la fotocamera si chiude", async ({
  page,
  mock,
}) => {
  await stubCamera(page);
  await stubBlindDetector(page);
  await seedSession(page);
  await mock(baseScenario);

  await page.goto(paths.scan);

  // Il conto, sopra l'inquadratura: chi tiene la scatola sa quanto sta
  // aspettando, ed è la cosa che prima non si sapeva.
  const countdown = page.locator(".nv-BarcodeScanner-countdownNumber");
  await expect(countdown).toBeVisible();
  await expect(page.getByText(words.scan.countdownHint)).toBeVisible();

  /*
   * A zero succede qualcosa, qualunque cosa sia: o si sta cercando, o non è
   * venuto fuori niente. Le due sono entrambe esiti; quello che non è più
   * possibile è restare a guardare una riga che dice di stare leggendo mentre
   * nessuno legge.
   */
  const searching = page.getByText(words.scan.searchingTitle);
  const failed = page.getByText("Non siamo riusciti", { exact: false });
  await expect(searching.or(failed).first()).toBeVisible({ timeout: 15_000 });

  // E la fotocamera non c'è più: la sua riga sotto la finestra è sparita con lei.
  await expect(page.getByText(words.scan.hintWithReading)).toHaveCount(0);
});
