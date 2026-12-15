/**
 * `TokenStorage` on top of `localStorage`: the web half of the one difference
 * between the two apps (mobile passes `expo-secure-store` to the same factory).
 *
 * The interface is asynchronous because mobile's storage is; `localStorage` is not,
 * so every method just resolves. Nothing here ever throws: a browser in private
 * mode, or one that refuses storage altogether, has to leave the app working with a
 * session that only lives in memory.
 */
import { StoredSessionSchema } from "@nutrevo/api-client";
import type { StoredSession, TokenStorage } from "@nutrevo/api-client";

const KEY = "nutrevo.session";

export const localStorageTokenStorage: TokenStorage = {
  get(): Promise<StoredSession | null> {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(KEY);
    } catch {
      return Promise.resolve(null);
    }
    if (raw === null) {
      return Promise.resolve(null);
    }
    // A session written by an older version of the app is dropped, not trusted.
    try {
      const parsed = StoredSessionSchema.safeParse(JSON.parse(raw));
      return Promise.resolve(parsed.success ? parsed.data : null);
    } catch {
      return Promise.resolve(null);
    }
  },

  set(session: StoredSession): Promise<void> {
    try {
      localStorage.setItem(KEY, JSON.stringify(session));
    } catch {
      // Denied storage is not a reason to break the session held in memory.
    }
    return Promise.resolve();
  },

  clear(): Promise<void> {
    try {
      localStorage.removeItem(KEY);
    } catch {
      // Same: forgetting is best effort, the store has already forgotten.
    }
    return Promise.resolve();
  },
};
