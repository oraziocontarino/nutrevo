import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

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

/* ------------------------------------------------------------------ *
 * The optical reader's engine, served by us
 * ------------------------------------------------------------------ */

/**
 * By default `tesseract.js` fetches three things from `cdn.jsdelivr.net` the
 * first time somebody points the camera at a pack: its worker script, its
 * WebAssembly core and the Italian model. Three third-party requests, from a
 * browser that may refuse them — Brave on iOS has its shields on out of the box
 * — and from a shop with one bar of signal. A refused request rejects and can be
 * reported; a **blocked** one neither resolves nor rejects, and the reader waits
 * for ever in front of a line that says «sto preparando il lettore…».
 *
 * So they are ours. Not copied into `public/` by hand: a hand-made copy is a
 * file that one day no longer matches the library it came from, and the failure
 * would be a worker that loads and then will not run. They are read out of
 * `node_modules` at build time, which means the installed, pinned version is the
 * one that ships, always.
 *
 * The paths are **fixed and unhashed**, which is the one thing the usual `?url`
 * asset handling cannot do: `corePath` and `langPath` are directories the
 * library appends a filename to — it chooses the WebAssembly build that matches
 * the browser's SIMD support, and the model file that matches the language — so
 * there is nothing for a hashed name to point at. They are immutable content at
 * a stable address, which is also exactly what a long cache header wants.
 *
 * `@nutrevo/business-logic`'s `ocr.ts` holds the other half of this prefix, and
 * the two are held together by `e2e/tests/tesseractAssets.e2e.ts`, which asks
 * the server for every one of these paths. A typo would otherwise surface as
 * «the reader did not load», which is the symptom this exists to remove.
 */
const requireFromHere = createRequire(import.meta.url);

/** Resolves a file inside an installed package, without trusting its `exports`. */
const inPackage = (pkg: string, file: string): string =>
  path.join(path.dirname(requireFromHere.resolve(`${pkg}/package.json`)), file);

/**
 * What is served where.
 *
 * **Three cores and not one.** The library picks among them at run time with a
 * WebAssembly feature test: relaxed SIMD where the browser has it, plain SIMD
 * where it has only that, and the unaccelerated build otherwise — which is what
 * keeps the reading working on a Safari older than 16.4. Only the LSTM-only
 * builds are here: that is the engine this project uses, and the builds that
 * also carry the legacy one are a megabyte heavier each for nothing.
 *
 * A reader downloads exactly one of them. The other two cost the deployment
 * disk and cost nobody bandwidth.
 */
const TESSERACT_ASSETS: Readonly<Record<string, string>> = {
  "tesseract/worker.min.js": inPackage("tesseract.js", "dist/worker.min.js"),
  "tesseract/core/tesseract-core-lstm.wasm.js": inPackage(
    "tesseract.js-core",
    "tesseract-core-lstm.wasm.js",
  ),
  "tesseract/core/tesseract-core-simd-lstm.wasm.js": inPackage(
    "tesseract.js-core",
    "tesseract-core-simd-lstm.wasm.js",
  ),
  "tesseract/core/tesseract-core-relaxedsimd-lstm.wasm.js": inPackage(
    "tesseract.js-core",
    "tesseract-core-relaxedsimd-lstm.wasm.js",
  ),
  "tesseract/lang/ita.traineddata.gz": inPackage(
    "@tesseract.js-data/ita",
    "4.0.0_best_int/ita.traineddata.gz",
  ),
};

function tesseractAssets(): Plugin {
  return {
    name: "nutrevo-tesseract-assets",

    /** The build: each file emitted at its own fixed path inside `dist`. */
    generateBundle() {
      for (const [served, from] of Object.entries(TESSERACT_ASSETS)) {
        this.emitFile({
          type: "asset",
          fileName: served,
          source: readFileSync(from),
        });
      }
    },

    /**
     * Development: the same paths, straight out of `node_modules`.
     *
     * Without this the reading would work in a build and not while somebody is
     * writing the screen, which is the difference nobody remembers and everybody
     * loses an afternoon to.
     */
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const url = (request.url ?? "").split("?")[0] ?? "";
        const from = TESSERACT_ASSETS[url.replace(/^\//, "")];
        if (from === undefined) {
          next();

          return;
        }
        response.setHeader(
          "content-type",
          url.endsWith(".js") ? "text/javascript" : "application/octet-stream",
        );
        response.end(readFileSync(from));
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tesseractAssets()],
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
