/**
 * The camera and the decoder, replaced — the only two browser APIs this suite
 * fakes, and the reason it can prove the path the reader actually walks.
 *
 * ## Why `getUserMedia` is stubbed, and not merely flagged
 *
 * The suite used to rely on `--use-fake-device-for-media-stream`, which gives
 * headless Chromium a generated capture device. It works, and it is **shared**:
 * with `fullyParallel` several browsers reach for the same device at once, and
 * every so often one of them is refused. The page then does the right thing and
 * says «La fotocamera non è disponibile», the barcode is never read, and
 * whatever the test was waiting for never arrives.
 *
 * That is the flake. It was reported as `scanNameNeeded` and as `scanNotFound`
 * and it is neither: it is **one cause in the scanning path**, and the assertion
 * that happens to fail is simply the first one after the camera. Measured here
 * before being fixed — ten whole runs put it at one failure, and the same three
 * files repeated ten times over four workers failed six — which is what a
 * contended resource looks like.
 *
 * So the device goes away. A canvas drawing itself at a steady rate is a real
 * `MediaStream`, belongs to the page that made it, and cannot be taken by
 * anybody else: nothing is shared, so nothing can be contended. It also makes
 * the picture **deterministic**, which the generated device was not — its
 * rolling pattern was free movement that the frame gate could read as a hand.
 *
 * A flaky test teaches people to re-run instead of to read, and the day it
 * fails for a real reason nobody believes it. That is why this is a fix and not
 * a retry.
 */
import type { Page } from "@playwright/test";

/** How many frames a second the fake camera paints. Enough for a 250 ms poll. */
const FAKE_CAMERA_FPS = 30;

/** The size the real constraints ask for, so the crop arithmetic sees real numbers. */
const FAKE_CAMERA_WIDTH = 1920;
const FAKE_CAMERA_HEIGHT = 1080;

/**
 * Gives the page a camera of its own.
 *
 * Call it **before** `page.goto`. The stream is a canvas painted with a steady,
 * well lit, high contrast pattern: bright enough and busy enough to pass
 * `frameGate`, and unmoving, so a test that wants the still window to close can
 * have it and one that does not is not surprised by it.
 */
export async function stubCamera(page: Page): Promise<void> {
  await page.addInitScript(
    ({
      fps,
      width,
      height,
    }: {
      fps: number;
      width: number;
      height: number;
    }) => {
      /*
       * Built on the first call and not at init time, and that is not tidiness.
       *
       * An init script runs before the document exists. A canvas made there and
       * captured there produces a stream that never yields a frame on WebKit —
       * measured: the identical code run after load works on both engines, run
       * at init time it works on neither reliably. Making it when the page asks
       * for a camera is also the more faithful arrangement: that is when a
       * camera starts.
       */
      let stream: unknown = null;

      const open = (): unknown => {
        if (stream !== null) return stream;

        const canvas = globalThis.document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");

        const paint = (): void => {
          if (context === null) return;
          context.fillStyle = "#f0efe8";
          context.fillRect(0, 0, width, height);
          // Something dark, large and stationary in the middle of the window: a
          // pack, as far as an 8×8 thumbnail is concerned.
          context.fillStyle = "#1c1c1c";
          context.fillRect(
            width * 0.36,
            height * 0.4,
            width * 0.28,
            height * 0.2,
          );
        };
        paint();
        // Repainted for ever: a canvas that is never drawn to stops producing
        // frames, and the video then never reaches `readyState` 2.
        globalThis.setInterval(paint, 1000 / fps);

        const capture: unknown = Reflect.get(canvas, "captureStream");
        if (typeof capture !== "function") return null;
        stream = Reflect.apply(capture, canvas, [fps]);

        return stream;
      };

      /*
       * `defineProperty` on `navigator`, replacing the whole `mediaDevices`
       * object — and not `Reflect.set` of `getUserMedia` on the existing one.
       *
       * Measured: assigning the method shadows the prototype's on Chromium and
       * is silently refused on WebKit, so the real `getUserMedia` ran there,
       * found no camera, and the page said «Fotocamera non autorizzata». It is
       * the same move `barcodeScan.e2e.ts` already uses to *refuse* a camera,
       * which is why that one test kept passing on WebKit while the rest did
       * not.
       */
      Object.defineProperty(globalThis.navigator, "mediaDevices", {
        configurable: true,
        value: {
          getUserMedia: async () => {
            const opened = open();
            if (opened === null) {
              const error = new Error("No fake camera in this browser");
              error.name = "NotFoundError";
              throw error;
            }

            return opened;
          },
        },
      });
    },
    {
      fps: FAKE_CAMERA_FPS,
      width: FAKE_CAMERA_WIDTH,
      height: FAKE_CAMERA_HEIGHT,
    },
  );
}

/**
 * A decoder that reads one code, whatever it is shown.
 *
 * `BarcodeDetector` is the other browser API the scanning path cannot be proved
 * without: the picture above has no barcode in it, and painting one that a real
 * decoder would read would be testing the decoder rather than the screen.
 */
export async function stubDetector(page: Page, barcode: string): Promise<void> {
  await page.addInitScript((code: string) => {
    class StubBarcodeDetector {
      detect(): Promise<readonly { rawValue: string }[]> {
        return Promise.resolve([{ rawValue: code }]);
      }
    }
    Reflect.set(globalThis, "BarcodeDetector", StubBarcodeDetector);
  }, barcode);
}

/** Both of them, which is what every scanning path wants. */
export async function stubScanner(page: Page, barcode: string): Promise<void> {
  await stubCamera(page);
  await stubDetector(page, barcode);
}
