/**
 * Lo sweep: la lattina gira, e la lettura esce DAL giro.
 *
 * È il percorso che il protocollo a rotazione esiste per far funzionare
 * (`SCAN-SWEEP.md`): durante i cinque secondi la scena scorre — una fascia di
 * stampa che attraversa il mirino, che è esattamente ciò che fa un cilindro
 * girato davanti a una fotocamera ferma — i fotogrammi buoni si raccolgono
 * MUOVENDOSI, sei letture sulla banda centrale si uniscono per accordo, il
 * `textGate` lascia passare, e una sola chiamata di raffinamento (finta, come
 * tutto il resto della suite) trasforma il testo in una proposta.
 *
 * A differenza di `scanCountdown.e2e.ts`, che prova la macchina fermandola su
 * un esito qualunque, questo test pretende l'esito BUONO: qui dentro gira il
 * `tesseract` vero — servito dal nostro origin, come in produzione — su un
 * canvas sintetico, e la scena è disegnata apposta per essere leggibile: una
 * riga di stampatello grande, nera su fondo chiaro, che avanza lentamente.
 * L'asserzione non è sul testo grezzo (dipende dal motore), è su ciò che la
 * catena promette: se dalle letture esce qualcosa che vale un raffinamento,
 * il raffinamento parte **una volta sola** e la proposta arriva.
 *
 * Nessun `waitForTimeout`: si aspettano gli stati, non gli orologi.
 */
import { paths } from "../../src/app/paths";
import { it as words } from "../../src/i18n/it";
import { scanSearchForReading } from "@nutrevo/i18n";
import { baseScenario, refineScanTextMock, seedSession } from "../mocks/index";
import { stubBlindDetector, stubCamera } from "../camera";
import { expect, test } from "./fixtures";

/** Il testo che il finto rimanda indietro: deve arrivare in anteprima. */
const REFINED_TEXT = "Purina One Adult Chicken";

test("una confezione che gira durante il conto porta a una proposta", async ({
  page,
  mock,
}) => {
  // Il giro completo vale più del default: download del motore, cinque secondi
  // di raccolta, sei letture in sequenza. È tempo di lavoro vero, non di attesa
  // morta — e il test fallisce comunque se qualcosa si appende.
  test.setTimeout(180_000);

  await stubCamera(page, { sweep: true });
  await stubBlindDetector(page);
  await seedSession(page);
  await mock([...baseScenario, refineScanTextMock()]);

  const refined: unknown[] = [];
  page.on("request", (request) => {
    if (
      request.method() === "POST" &&
      new URL(request.url()).pathname === "/api/scan/refinements"
    ) {
      refined.push(request.postDataJSON());
    }
  });

  await page.goto(paths.scan);

  // Il mirino chiede il gesto giusto mentre il conto scorre: la riga che
  // compariva era «Tieni fermo».
  await expect(page.getByText(/ruota/i).first()).toBeVisible();

  // E a zero, ciò che le letture hanno ricomposto arriva al raffinamento.
  await expect
    .poll(() => refined.length, { timeout: 120_000 })
    .toBeGreaterThan(0);

  // Una chiamata sola: cinque secondi di raccolta comprano sei letture locali
  // e un testo unito, non sei richieste. E l'anteprima mostra ciò che il
  // finto ha rimandato: la lettura ripulita, parola per parola.
  await expect(page.getByText(REFINED_TEXT, { exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: words.scan.readingTitle }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: scanSearchForReading("Purina One", "Adult Chicken"),
    }),
  ).toBeVisible();

  // Il testo spedito è l'unione delle letture, non un fotogramma: porta più di
  // una parola e un peso minimo, che è esattamente la soglia del `textGate`.
  expect(refined).toHaveLength(1);
  const sent: unknown = refined[0];
  const text =
    typeof sent === "object" && sent !== null
      ? String(Reflect.get(sent, "text"))
      : "";
  expect(
    text.split(/\s+/).filter((word) => word.length > 0).length,
  ).toBeGreaterThanOrEqual(2);
  expect(text.replace(/[^A-Za-zÀ-ù0-9]/g, "").length).toBeGreaterThanOrEqual(
    12,
  );
});
