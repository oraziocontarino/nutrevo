import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

/** The workspace packages publish TypeScript sources: the aliases of
 *  `tsconfig.base.json`, written once more for the bundler. */
const packages = path.resolve(rootDir, "../../packages");

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: /^@nutrevo\/contracts$/,
        replacement: path.resolve(rootDir, "../../../contracts/src/index.ts"),
      },
      {
        find: /^@nutrevo\/contracts\//,
        replacement: path.resolve(rootDir, "../../../contracts/src") + "/",
      },
      {
        find: /^@nutrevo\/api-client$/,
        replacement: path.join(packages, "api-client/src/index.ts"),
      },
      {
        find: /^@nutrevo\/api-client\//,
        replacement: path.join(packages, "api-client/src") + "/",
      },
      {
        find: /^@nutrevo\/business-logic$/,
        replacement: path.join(packages, "business-logic/src/index.ts"),
      },
      {
        find: /^@nutrevo\/business-logic\//,
        replacement: path.join(packages, "business-logic/src") + "/",
      },
      {
        find: /^@nutrevo\/design-system\/tokens$/,
        replacement: path.join(packages, "design-system/src/tokens/index.ts"),
      },
      {
        find: /^@nutrevo\/design-system\/web$/,
        replacement: path.join(packages, "design-system/src/web/index.ts"),
      },
      {
        // The generated theme: the app imports it once, in `main.tsx`.
        find: /^@nutrevo\/design-system\/web\/theme\.css$/,
        replacement: path.join(packages, "design-system/src/web/theme.css"),
      },
      {
        find: /^@nutrevo\/design-system\/mobile$/,
        replacement: path.join(packages, "design-system/src/mobile/index.ts"),
      },
    ],
  },
});
