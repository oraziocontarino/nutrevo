/**
 * Playwright, headless, with every API faked (`e2e/mocks/`, skill `nutrevo-mocks`).
 *
 * The suite talks to no backend: Playwright builds the application and serves it with
 * `vite preview`, and the mocks answer every `/api` call inside the browser.
 */
import { defineConfig, devices } from "@playwright/test";

const isCI = Boolean(process.env["CI"]);

/** The port of `vite preview`, fixed so that the tests know where to look. */
const PORT = 4173;
const BASE_URL = `http://localhost:${String(PORT)}`;

export default defineConfig({
  testDir: "e2e/tests",
  /**
   * The suffix tells the two runners apart. Vitest collects `*.test.ts` and
   * `*.spec.ts` wherever they are, `e2e/` included, and would try to run a Playwright
   * file as a unit test: the end-to-end paths are `*.e2e.ts`, the unit tests of
   * `e2e/mocks/` keep `*.test.ts`, and neither runner ever picks up the other's.
   */
  testMatch: "**/*.e2e.ts",
  fullyParallel: true,
  // A forgotten `.only` passes in silence otherwise.
  forbidOnly: isCI,
  // A flaky test is a broken test: it is fixed, not retried.
  retries: 0,
  reporter: "line",

  use: {
    baseURL: BASE_URL,
    // Headless always, in CI and on a laptop: `--headed` is for watching an investigation.
    headless: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },

  /**
   * Two engines, and the second one is not symmetry — it is the engine the
   * reader who reported the scanning failure is actually using.
   *
   * On iOS **every** browser is WebKit: Apple allows no other, so Brave there is
   * Safari wearing a different coat. This suite ran on Chromium alone, which
   * means the one report we had was of a failure on an engine nothing here
   * touched. That is not testing, it is hoping.
   *
   * WebKit runs the **scanning path only**, and that is a budget decision
   * rather than a belief that the rest is engine-independent: the scan is where
   * the engine-specific machinery is — `getUserMedia`, a `<video>` element,
   * canvas pixel work, a WebAssembly worker — and running ninety-odd paths
   * twice to learn nothing new is time nobody gets back. Widen it the day a
   * failure turns up outside the scan.
   *
   * **Neither project is given a fake camera device any more.** The flags that
   * did it — `--use-fake-device-for-media-stream` and its permission twin —
   * hand headless Chromium a *shared* capture device, and with `fullyParallel`
   * several browsers reach for it at once and one of them is occasionally
   * refused. That was the flake: measured at one failure in ten whole runs, and
   * six in thirty when the three scanning files were repeated over four
   * workers, surfacing each time as whichever assertion came first after the
   * camera. `e2e/camera.ts` now gives each page a camera of its own, made of a
   * canvas, which nothing else can take; and WebKit has no such flags at all,
   * so the stub is what makes the scanning path provable there in the first
   * place.
   */
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "webkit",
      use: { ...devices["Desktop Safari"] },
      testMatch: [
        "**/scan*.e2e.ts",
        "**/barcodeScan.e2e.ts",
        "**/tesseractAssets.e2e.ts",
      ],
    },
  ],

  webServer: {
    command: `npm run build && npm run preview -- --port ${String(PORT)} --strictPort`,
    url: BASE_URL,
    reuseExistingServer: !isCI,
    timeout: 120_000,
  },
});
