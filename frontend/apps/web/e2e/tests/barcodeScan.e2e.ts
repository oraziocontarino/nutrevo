/**
 * A barcode is read and the product behind it is served.
 *
 * The camera is the one thing a headless browser cannot give, so the test takes the
 * other way in, the one the component already offers every reader on Safari and
 * Firefox: the picture of the code. What is replaced is a **browser API**,
 * `BarcodeDetector`, with a stub that reads one code — never a piece of the
 * application, which runs exactly as it ships.
 */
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

test("a barcode read off a picture opens the sheet of the product it belongs to", async ({
  page,
  mock,
}) => {
  const product = aProduct();
  const evaluation = anEvaluation({ productId: product.id });

  // The browser API the component looks for, answering one code. Installed before
  // anything on the page runs, exactly where `globalThis.BarcodeDetector` would be.
  await page.addInitScript((barcode: string) => {
    class StubBarcodeDetector {
      detect(): Promise<readonly { rawValue: string }[]> {
        return Promise.resolve([{ rawValue: barcode }]);
      }
    }
    Reflect.set(globalThis, "BarcodeDetector", StubBarcodeDetector);
  }, A_BARCODE);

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

  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: words.scan.uploadLabel }).click();
  await (
    await chooser
  ).setFiles({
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

  // The search was started by the code that was read, not by a typed query.
  expect(asked).toEqual([{ barcode: A_BARCODE }]);
});
