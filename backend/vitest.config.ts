import { defineConfig } from "vitest/config";

/**
 * Why this file exists: several tests of this package start a real MongoDB in
 * memory and connect to it. Downloading nothing and booting a server still costs
 * seconds, and Nx runs the projects of the monorepo side by side, so the machine
 * is busy when they do.
 *
 * With Vitest's default of 5 seconds those tests passed on their own and failed
 * roughly one run in three inside `npm run verify` — which is the worst kind of
 * failure, because it teaches whoever sees it to run the command again instead of
 * reading it. A check that lies now and then is worse than a check that is missing.
 *
 * The number is deliberately generous. It is not a deadline anybody should be
 * close to: a test that genuinely hangs still fails, just later, and no real test
 * of this package takes anywhere near this long.
 */
export default defineConfig({
  test: {
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
