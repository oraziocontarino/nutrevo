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

  // One browser: the application is the same everywhere, and the suite is faster.
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],

  webServer: {
    command: `npm run build && npm run preview -- --port ${String(PORT)} --strictPort`,
    url: BASE_URL,
    reuseExistingServer: !isCI,
    timeout: 120_000,
  },
});
