/**
 * ThemeProvider — puts one of the two token themes in context.
 *
 * It follows the system setting through `useColorScheme()`, which is what the
 * web gets for free from `prefers-color-scheme`. Pass `theme` to force one:
 * that is for a screenshot test or for a user preference the app stores, not
 * for a component to decide.
 */
import { useMemo, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import { themes, type Theme, type ThemeName } from "../tokens";
import { ThemeContext } from "./themeContext";

export type ThemeProviderProps = {
  /** Forces a theme. Omit it and the system setting wins. */
  readonly theme?: ThemeName;
  readonly children: ReactNode;
};

export function ThemeProvider({ theme, children }: ThemeProviderProps) {
  const scheme = useColorScheme();
  const name: ThemeName = theme ?? (scheme === "dark" ? "dark" : "light");
  const value: Theme = useMemo(() => themes[name], [name]);

  return <ThemeContext value={value}>{children}</ThemeContext>;
}
