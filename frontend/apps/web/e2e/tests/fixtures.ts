/**
 * The `test` every path of this suite is written with.
 *
 * It adds one fixture, `mock`, which installs a list of fakes and — once the test is
 * over — checks that **every** call the page made was answered by one of them. A
 * request nobody foresaw then fails the test that let it out, instead of being
 * noticed weeks later: that check is the rule of the `nutrevo-mocks` skill, and here
 * it is impossible to forget, because no test has to remember it.
 *
 * Nothing else lives in this file: a helper that knows about a screen belongs to the
 * test that uses it.
 */
import { test as base, expect } from "@playwright/test";
import {
  installMocks,
  type AnyMock,
  type InstalledMocks,
} from "../mocks/index";

export type MockFixtures = {
  /** Installs the fakes on the page. Call it before the first `page.goto`. */
  mock: (mocks: readonly AnyMock[]) => Promise<InstalledMocks>;
};

export const test = base.extend<MockFixtures>({
  // The second parameter is Playwright's `use`, renamed: `use` is a React hook name
  // and the lint of the repository reads it as one.
  mock: async ({ page }, provide) => {
    // A holder, not a plain `let`: the compiler cannot see that the callback below
    // runs before the line after `provide`.
    const state: { installed: InstalledMocks | null } = { installed: null };

    await provide(async (mocks) => {
      const installed = await installMocks(page, mocks);
      state.installed = installed;
      return installed;
    });

    state.installed?.assertEveryRequestMatched();
  },
});

export { expect };
