/**
 * The theme attribute on `<html>`, which is what `theme.css` keys its dark values
 * off: `:root { … }` and `[data-theme="dark"] { … }`.
 *
 * The system preference is the default and stays live: a reader who flips their
 * operating system to dark at dusk sees the app follow, unless they have chosen a
 * theme here, in which case their choice wins until they undo it.
 */
export type Theme = "light" | "dark";

const STORAGE_KEY = "nutrevo.theme";

const isTheme = (value: unknown): value is Theme =>
  value === "light" || value === "dark";

/** The theme the reader chose on this browser, or `null` when they never did. */
export function storedTheme(): Theme | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return isTheme(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function rememberTheme(theme: Theme | null): void {
  try {
    if (theme === null) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, theme);
    }
  } catch {
    // A browser that refuses storage still gets the theme, just not the memory of it.
  }
}

const darkQuery = (): MediaQueryList | null =>
  typeof matchMedia === "function"
    ? matchMedia("(prefers-color-scheme: dark)")
    : null;

/** What the operating system is asking for right now. */
export function systemTheme(): Theme {
  return darkQuery()?.matches === true ? "dark" : "light";
}

/** Calls back whenever the operating system preference changes. */
export function watchSystemTheme(onChange: (theme: Theme) => void): () => void {
  const query = darkQuery();
  if (query === null) {
    return () => undefined;
  }
  const listener = (event: MediaQueryListEvent): void => {
    onChange(event.matches ? "dark" : "light");
  };
  query.addEventListener("change", listener);
  return () => {
    query.removeEventListener("change", listener);
  };
}

/** Writes the theme where the stylesheet reads it. */
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset["theme"] = theme;
  document.documentElement.style.colorScheme = theme;
}
