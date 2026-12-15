/**
 * Where the chosen theme is remembered between launches — the phone's half of
 * what `localStorage` does for the web app in `apps/web/src/platform/theme.ts`.
 *
 * **Why the secure store for something that is not a secret.** It is already a
 * dependency of this application, and a new one is a decision that is not ours
 * to take. `AsyncStorage` would be the ordinary home for a preference, and it is
 * the obvious thing to move to the day it arrives for another reason; until then
 * a one-word preference in the Keychain costs nothing and adds no package. The
 * key is deliberately not the session's.
 *
 * Nothing here throws. A store that refuses to open leaves the application
 * following the system setting, which is what it does before anything has been
 * chosen anyway.
 */
import * as SecureStore from "expo-secure-store";
import type { ThemeName } from "@nutrevo/design-system/tokens";

/** `expo-secure-store` only accepts alphanumerics, `.`, `-` and `_`. */
const KEY = "nutrevo_theme";

/** A stored value is read, never trusted: anything else means «nothing chosen». */
function readThemeName(raw: string | null): ThemeName | null {
  return raw === "light" || raw === "dark" ? raw : null;
}

export async function storedTheme(): Promise<ThemeName | null> {
  try {
    return readThemeName(await SecureStore.getItemAsync(KEY));
  } catch {
    return null;
  }
}

export async function rememberTheme(theme: ThemeName): Promise<void> {
  try {
    await SecureStore.setItemAsync(KEY, theme);
  } catch {
    // The choice still holds for this run: it lives in React state as well.
  }
}
