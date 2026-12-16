/**
 * A barcode is read and the product behind it is served.
 *
 * Headless Chromium is given a fake camera and a granted permission
 * (`--use-fake-device-for-media-stream`, `--use-fake-ui-for-media-stream`, in
 * `playwright.config.ts`), so the path the reader actually walks is the one proved
 * here: the page opens, the camera starts by itself, the code is read, the
 * viewfinder goes away and the sheet of the product arrives — **without anything
 * being pressed**.
 *
 * What is replaced is a single **browser API**, `BarcodeDetector`, with a stub that
 * reads one code; never a piece of the application, which runs exactly as it ships.
 *
 * The second test is the other way in, the one offered only to a reader whose
 * camera cannot be used: `getUserMedia` refuses with `NotAllowedError`, and the
 * picture of the code has to appear and work.
 */
import type { Page } from "@playwright/test";
import { paths } from "../../src/app/paths";
import { it as words, scoreAccessibleLabel } from "../../src/i18n/it";
import {
  anEvaluation,
  aProduct,
  aResolvedLookup,
  A_BARCODE,
  baseScenario,
  createLookupMock,
  seedSession,
} from "../mocks/index";
import { expect, test } from "./fixtures";

/** A one pixel PNG: the decoder is a stub, so the picture only has to be a picture. */
const A_PICTURE =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

/**
 * The browser API the component looks for, answering one code. Installed before
 * anything on the page runs, exactly where `globalThis.BarcodeDetector` would be.
 */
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

/** A camera the reader has refused: the only failure every browser words alike. */
async function refuseCamera(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const getUserMedia = (): Promise<never> => {
      const error = new Error("Permission denied");
      error.name = "NotAllowedError";
      return Promise.reject(error);
    };
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });
  });
}

test("the camera starts on its own and the code it reads opens the product's sheet", async ({
  page,
  mock,
}) => {
  const product = aProduct();
  const evaluation = anEvaluation({ productId: product.id });

  await stubDetector(page, A_BARCODE);

  const asked: unknown[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/api/lookups")) {
      asked.push(request.postDataJSON());
    }
  });

  await seedSession(page);
  await mock([
    ...baseScenario,
    createLookupMock([aResolvedLookup({ product, evaluation })]),
  ]);

  await page.goto(paths.scan);

  // Nothing is pressed between here and the product: no «accendi la fotocamera»,
  // no «cerca questo codice». Arriving on the page was the whole gesture.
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

  // The viewfinder is gone with the camera, and so is its hint.
  await expect(page.getByText(words.scan.hint)).toHaveCount(0);

  // The search was started by the code that was read, not by a typed query.
  expect(asked).toEqual([{ barcode: A_BARCODE }]);
});

test("a refused camera offers the picture of the code, and the picture works", async ({
  page,
  mock,
}) => {
  const product = aProduct();
  const evaluation = anEvaluation({ productId: product.id });

  await stubDetector(page, A_BARCODE);
  await refuseCamera(page);

  await seedSession(page);
  await mock([
    ...baseScenario,
    createLookupMock([aResolvedLookup({ product, evaluation })]),
  ]);

  await page.goto(paths.scan);

  await expect(page.getByText(words.scan.permissionDeniedTitle)).toBeVisible();

  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: words.scan.uploadLabel }).click();
  await (await chooser).setFiles({
    name: "codice.png",
    mimeType: "image/png",
    buffer: Buffer.from(A_PICTURE, "base64"),
  });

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
});
