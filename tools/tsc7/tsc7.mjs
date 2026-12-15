#!/usr/bin/env node
/**
 * nutrevo-tsc — runs the TypeScript 7 native compiler, from any directory.
 *
 *   nutrevo-tsc --noEmit -p tsconfig.json     # typecheck
 *   nutrevo-tsc -p tsconfig.build.json        # emit
 *
 * Why this wrapper exists: the bare `typescript` package is pinned to 6.x,
 * because typescript-eslint, @rtk-query/codegen-openapi and the editor need
 * its JavaScript API and its `types` entry, which the 7.x native (Go)
 * package does not ship. The 7.x compiler is installed under the alias
 * `typescript-native`. Both packages declare a `tsc` bin, so whichever one
 * npm links into node_modules/.bin/tsc depends on the install order and is
 * not guaranteed: nothing here relies on it.
 *
 * Resolution starts from this file's own location (hence from the repository
 * root), never from the current directory, and the arguments are passed
 * through unchanged, with the child's exit code propagated.
 *
 * Touches no files of its own.
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** The alias under which package.json installs the TypeScript 7 compiler. */
const NATIVE_PACKAGE = "typescript-native";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "..", "..");

/** Hoisted to the root in practice; the local copy is the fallback. */
const roots = [repoRoot, here];

const installed = roots
  .map((root) => join(root, "node_modules", NATIVE_PACKAGE))
  .find((directory) => existsSync(join(directory, "package.json")));

if (installed === undefined) {
  console.error(
    `nutrevo-tsc: ${NATIVE_PACKAGE} is not installed. Run \`npm install\` at ${repoRoot}.`,
  );
  process.exit(1);
}

const manifest = JSON.parse(
  readFileSync(join(installed, "package.json"), "utf8"),
);
const major = Number.parseInt(String(manifest.version), 10);
if (!(major >= 7)) {
  console.error(
    `nutrevo-tsc: ${NATIVE_PACKAGE} resolves to TypeScript ${manifest.version}, expected 7 or later.`,
  );
  process.exit(1);
}

const compiler = join(installed, "bin", "tsc");
if (!existsSync(compiler)) {
  console.error(`nutrevo-tsc: no compiler entry point at ${compiler}.`);
  process.exit(1);
}

const run = spawnSync(process.execPath, [compiler, ...process.argv.slice(2)], {
  stdio: "inherit",
});

if (run.error !== undefined) {
  console.error(`nutrevo-tsc: ${run.error.message}`);
  process.exit(1);
}

process.exit(run.signal !== null ? 1 : (run.status ?? 1));
