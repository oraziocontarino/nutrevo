/**
 * `TokenStorage` on top of `expo-secure-store`: the mobile half of the one
 * difference between the two apps (the web passes a `localStorage` one to the
 * same factory).
 *
 * **Why the secure store and not `AsyncStorage`.** A refresh token is a
 * long-lived credential. `AsyncStorage` is a plain file in the app's sandbox; the
 * secure store is the Keychain on iOS and the Keystore-backed shared preferences
 * on Android. A session token does not belong in a store anybody with the file
 * system can read.
 *
 * Nothing here ever throws. A device with no secure hardware, a store that
 * refuses to open, a value written by an older version of the app: each of those
 * leaves the app working with a session that only lives in memory, which is the
 * same contract the web half keeps.
 */
import * as SecureStore from "expo-secure-store";
import { StoredSessionSchema } from "@nutrevo/api-client";
import type { StoredSession, TokenStorage } from "@nutrevo/api-client";

/**
 * The key. `expo-secure-store` only accepts alphanumerics, `.`, `-` and `_`, so
 * this is not the web's `nutrevo.session` by accident.
 */
const KEY = "nutrevo_session";

export const secureStoreTokenStorage: TokenStorage = {
  async get(): Promise<StoredSession | null> {
    let raw: string | null = null;
    try {
      raw = await SecureStore.getItemAsync(KEY);
    } catch {
      return null;
    }
    if (raw === null) {
      return null;
    }
    // A session written by an older version of the app is dropped, not trusted.
    try {
      const parsed = StoredSessionSchema.safeParse(JSON.parse(raw));
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  },

  async set(session: StoredSession): Promise<void> {
    try {
      await SecureStore.setItemAsync(KEY, JSON.stringify(session));
    } catch {
      // Denied storage is not a reason to break the session held in memory.
    }
  },

  async clear(): Promise<void> {
    try {
      await SecureStore.deleteItemAsync(KEY);
    } catch {
      // Same: forgetting is best effort, the store has already forgotten.
    }
  },
};
