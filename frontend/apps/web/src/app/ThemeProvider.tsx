/**
 * Who owns the theme, now that the switch has moved into «Profilo».
 *
 * The chosen theme is one piece of state, and two components read it: the shell,
 * which applies it to `<html>` and follows the system when nothing was chosen,
 * and the profile screen, which shows the switch. Two `useState` would be two
 * truths, and the switch would show «chiaro» on a dark page after a reload.
 *
 * The file exports a component and its hook: a provider without the hook that
 * reads it is only half of the thing, and splitting them puts the context in a
 * third file nobody imports on purpose.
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
import {
  applyTheme,
  rememberTheme,
  storedTheme,
  systemTheme,
  watchSystemTheme,
  type Theme,
} from "../platform/theme";

type ThemeContextValue = {
  readonly theme: Theme;
  readonly chooseTheme: (next: Theme) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { readonly children: ReactNode }) {
  const [chosen, setChosen] = useState<Theme | null>(() => storedTheme());
  const [system, setSystem] = useState<Theme>(() => systemTheme());

  useEffect(() => watchSystemTheme(setSystem), []);

  const theme = chosen ?? system;
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const chooseTheme = useCallback((next: Theme) => {
    setChosen(next);
    rememberTheme(next);
  }, []);

  const value = useMemo(() => ({ theme, chooseTheme }), [theme, chooseTheme]);

  return <ThemeContext value={value}>{children}</ThemeContext>;
}

/** The chosen theme, or the system one for as long as nothing has been chosen. */
export function useAppTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (value === null) {
    throw new Error("useAppTheme() was called outside <ThemeProvider>");
  }
  return value;
}
