import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

/** What a value is when it could not be read. Never a crash: a build outside a
 *  git checkout is a legitimate build. */
const UNKNOWN = "sconosciuto";

/** The `version` of this package, read without trusting `JSON.parse`'s type. */
const packageVersion = (): string => {
  const parsed: unknown = JSON.parse(
    readFileSync(path.join(rootDir, "package.json"), "utf8"),
  );
  return typeof parsed === "object" &&
    parsed !== null &&
    "version" in parsed &&
    typeof parsed.version === "string"
    ? parsed.version
    : UNKNOWN;
};

/** The short sha of HEAD. A tarball with no `.git` still builds. */
const commitSha = (): string => {
  try {
    return execFileSync("git", ["rev-parse", "--short", "HEAD"], {
      cwd: rootDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return UNKNOWN;
  }
};

/** The workspace packages publish TypeScript sources: the aliases of
 *  `tsconfig.base.json`, written once more for the bundler. */
const packages = path.resolve(rootDir, "../../packages");

export default defineConfig({
  plugins: [react()],
  /** Which build is on screen: read in `src/app/buildInfo.ts`. */
  define: {
    __NV_VERSION__: JSON.stringify(packageVersion()),
    __NV_COMMIT__: JSON.stringify(commitSha()),
    __NV_BUILT_AT__: JSON.stringify(new Date().toISOString()),
  },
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
