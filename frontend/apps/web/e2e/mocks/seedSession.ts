/**
 * Signing a test in, the way a returning reader is signed in.
 *
 * There is no door into the Redux store from outside: the app builds it itself, and
 * the one thing it reads at start up is `TokenStorage`. On the web that is
 * `localStorage` under `nutrevo.session`, holding exactly a `LoginResponse` — the
 * schema `StoredSessionSchema` checks it against. So a test parks a session there
 * before the first script runs and the app rehydrates it, instead of driving the sign
 * in form in front of every other path.
 *
 * `page.addInitScript` runs before anything on the page, including a reload, so the
 * session survives the navigations a test makes.
 */
import type { Page } from "@playwright/test";
import { LoginResponseSchema, type LoginResponse } from "@nutrevo/contracts";
import { aSession } from "./factories/auth";

/** The key `localStorageTokenStorage` of the web app reads and writes. */
export const SESSION_STORAGE_KEY = "nutrevo.session";

/**
 * Parks a session in the browser, so the app starts signed in.
 *
 * The session goes through the contract's own schema first: a fixture that the app
 * would silently drop as unreadable would make a test fail for a reason nobody could
 * see.
 */
export async function seedSession(
  page: Page,
  session: LoginResponse = aSession(),
): Promise<void> {
  const parsed = LoginResponseSchema.safeParse(session);
  if (!parsed.success) {
    throw new Error(
      `seedSession was given something that is not a LoginResponse: ${JSON.stringify(parsed.error)}`,
    );
  }

  const stored = JSON.stringify(session);
  await page.addInitScript(
    ([key, value]: readonly [string, string]) => {
      window.localStorage.setItem(key, value);
    },
    [SESSION_STORAGE_KEY, stored] as const,
  );
}
