/**
 * The entry point: the theme first, then React.
 *
 * `theme.css` holds the tokens as CSS variables, and the attribute on `<html>`
 * is written before the first paint so the page never flashes the light theme at
 * somebody who asked for the dark one. From then on `AppLayout` owns it.
 */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@nutrevo/design-system/web/theme.css";
import { App } from "./App";
import { applyTheme, storedTheme, systemTheme } from "./platform/theme";
import "./index.css";

applyTheme(storedTheme() ?? systemTheme());

const container = document.getElementById("root");
if (container === null) {
  throw new Error(
    "index.html has no #root element to mount the application in",
  );
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
