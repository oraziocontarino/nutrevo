/**
 * La guida del giro: decorazione che si muove, e che sa stare ferma.
 *
 * È il pezzo della schermata che i test unitari non possono vedere: `jsdom` non
 * calcola gli stili, quindi le keyframes e il `prefers-reduced-motion` del
 * `BarcodeScanner.css` qui diventano asserzioni vere, con il browser vero. È lo
 * stesso motivo per cui `scanCountdown.e2e.ts` guarda il numero: la guida *è*
 * il messaggio di quell'ondata (`docs/tech/SCAN-SWEEP.md`, «L'animazione
 * guida»), e un messaggio che nessun test legge può sparire in silenzio — come
 * sparò il quadrato bianco che insegnava il gesto sbagliato.
 *
 * Si pretende l'esistenza, l'aria (decorazione: l'overlay resta `aria-hidden`
 * e senza comandi) e il comportamento ai due stati del movimento: animata di
 * default, statica quando il sistema dice «riduci». Nessun `waitForTimeout`.
 */
import { paths } from "../../src/app/paths";
import { baseScenario, seedSession } from "../mocks/index";
import { stubBlindDetector, stubCamera } from "../camera";
import { expect, test } from "./fixtures";

test("la guida ruota, resta decorazione, e si ferma col movimento ridotto", async ({
  page,
  mock,
}) => {
  await stubCamera(page);
  await stubBlindDetector(page);
  await seedSession(page);
  await mock(baseScenario);

  await page.goto(paths.scan);

  // La guida c'è, sopra la finestra.
  const guide = page.locator(".nv-BarcodeScanner-guide");
  await expect(guide).toBeVisible();
  await expect(guide.locator(".nv-BarcodeScanner-guideBand")).toHaveCount(1);
  await expect(guide.locator(".nv-BarcodeScanner-guideArrow")).toHaveCount(1);

  // Decorazione da cima a fondo: l'overlay è nascosto, e dentro non c'è
  // niente da premere, nominare o raggiungere.
  await expect(page.locator(".nv-BarcodeScanner-viewfinder")).toHaveAttribute(
    "aria-hidden",
    "true",
  );
  await expect(
    page
      .locator(".nv-BarcodeScanner-viewfinder")
      .locator("button, a, input, [role], [tabindex], [aria-label]"),
  ).toHaveCount(0);

  // Il movimento: le due Tacche girano col ciclo del token `slow`.
  const mark = guide.locator(".nv-BarcodeScanner-guideMark").first();
  await expect(mark).toHaveCSS("animation-name", "nv-BarcodeScanner-turn");

  // E `prefers-reduced-motion` non nasconde la guida: la lascia ferma, fascia
  // e freccia al loro posto — la frase senza il film.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(mark).toHaveCSS("animation-name", "none");
  await expect(guide).toBeVisible();
});
