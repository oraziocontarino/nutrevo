/**
 * Who owns the theme, now that the switch lives in «Profilo».
 *
 * The design system's `ThemeProvider` takes a theme and puts it in context; it
 * deliberately does not decide which. The choice is one piece of state and two
 * things read it — the provider below, and the switch on the profile screen —
 * so it is held once, here, and handed down. Two `useState` would be two truths
 * and the switch would say «chiaro» on a dark screen after a restart.
 *
 * Nothing chosen means the system setting, which is what the design system's
 * provider already does on its own: that is why `theme` is only passed once the
 * reader has actually chosen, and left out otherwise.
 *
 * The file exports a component and its hook on purpose: a provider without the
 * hook that reads it is half a thing, and splitting them puts the context in a
 * third file nobody imports deliberately.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { ThemeProvider as TokensThemeProvider } from "@nutrevo/design-system/mobile";
import type { ThemeName } from "@nutrevo/design-system/tokens";
import { rememberTheme, storedTheme } from "../platform/themeStorage";

type AppThemeValue = {
  /** The theme in force, or `null` for as long as the system decides. */
  readonly chosen: ThemeName | null;
  readonly chooseTheme: (next: ThemeName) => void;
};

const AppThemeContext = createContext<AppThemeValue | null>(null);

export function AppThemeProvider({
  children,
}: {
  readonly children: ReactNode;
}) {
  const [chosen, setChosen] = useState<ThemeName | null>(null);

  // The store is asynchronous here, unlike the web's `localStorage`: the first
  // frame follows the system and the stored choice arrives immediately after.
  // Reading it synchronously is not on offer, and a splash screen for one word
  // would cost more than the single repaint it saves.
  useEffect(() => {
    let alive = true;
    void storedTheme().then((stored) => {
      if (alive && stored !== null) {
        setChosen(stored);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  const chooseTheme = useCallback((next: ThemeName) => {
    setChosen(next);
    void rememberTheme(next);
  }, []);

  const value = useMemo(() => ({ chosen, chooseTheme }), [chosen, chooseTheme]);

  return (
    <AppThemeContext value={value}>
      <TokensThemeProvider {...(chosen === null ? {} : { theme: chosen })}>
        {children}
      </TokensThemeProvider>
    </AppThemeContext>
  );
}

/** The chosen theme, and the way to change it. */
export function useAppTheme(): AppThemeValue {
  const value = useContext(AppThemeContext);
  if (value === null) {
    throw new Error("useAppTheme() was called outside <AppThemeProvider>");
  }
  return value;
}
