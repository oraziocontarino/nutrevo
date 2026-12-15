/**
 * The active theme, carried by context.
 *
 * Platform note: React Native has no CSS custom properties, so the trick the
 * web plays — one `[data-theme="dark"]` block in `theme.css` and every value
 * resolved by the engine — is not available. The same two token sets travel
 * through a context instead, and a component reads them with `useTheme()`.
 *
 * This file holds no component on purpose: `ThemeProvider.tsx` next to it does,
 * and a file that exports both breaks fast refresh.
 */
import { createContext, useContext } from "react";
import { lightTheme, type Theme } from "../tokens";

/** Light until a provider says otherwise: a component rendered alone still works. */
export const ThemeContext = createContext<Theme>(lightTheme);

/** The active theme. Every colour a mobile component paints comes from here. */
export const useTheme = (): Theme => useContext(ThemeContext);
