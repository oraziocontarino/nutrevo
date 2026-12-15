/**
 * Writes `src/web/theme.css` from the tokens.
 *
 *   npm run tokens:css -w @nutrevo/design-system
 *
 * Deterministic: two runs produce the same bytes. The generated file is
 * committed and never edited by hand — change a token and run this again.
 */
import { writeFileSync } from "node:fs";
import { renderThemeCss } from "../src/tokens/css";

const target = new URL("../src/web/theme.css", import.meta.url);
writeFileSync(target, renderThemeCss(), "utf8");
