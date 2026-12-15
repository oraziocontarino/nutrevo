#!/usr/bin/env node
/**
 * contracts:check — proves that the generated artefacts match their source.
 *
 *   npm run contracts:check        (from the root of the repository)
 *
 * What it does: takes the bytes of `contracts/openapi.json` and of every file under
 * `frontend/packages/api-client/src/generated/`, runs `contracts:build` and
 * `api:codegen`, and compares the result with what it took. Equal means the committed
 * artefacts are the ones the Zod schemas in `contracts/src/` produce today.
 *
 * Why it is not `git diff --exit-code` any more. That compared the working tree with
 * HEAD, which answers a different question: «has anything been committed yet». Change
 * a contract, regenerate it correctly, and the old check was red until the commit —
 * so «green first, then commit» became circular and the only way out was to commit
 * something nobody had verified. A check must not depend on what is committed, nor on
 * what else is uncommitted next to it.
 *
 * **This check does not mutate the working tree.** If the regeneration produces
 * something different, the original bytes are put back before exiting, including any
 * file the regeneration created or removed. Whoever runs `npm run verify` on a dirty
 * tree must find it exactly as they left it: a check that silently stages its own fix
 * is a check whose red you learn to ignore. The fix is one documented command, printed
 * in the error, and it is the human who decides to run it.
 *
 * Touches, and only in order to put them back: contracts/openapi.json and
 * frontend/packages/api-client/src/generated/**.
 */
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * What is generated, relative to the root: a file and a directory tree.
 *
 * Listed by hand rather than derived: an artefact that stops being checked must be an
 * edit to this line, visible in a diff, not the side effect of a renamed folder.
 */
const GENERATED_PATHS = [
  "contracts/openapi.json",
  "frontend/packages/api-client/src/generated",
];

/** The commands that rebuild them, in the order the contract-first flow runs them. */
const REGENERATE = [
  ["npm", "run", "contracts:build"],
  ["npm", "run", "api:codegen"],
];

/** Every file under a path, as paths relative to the root. A missing path yields none. */
function filesUnder(relativePath) {
  const absolute = join(repoRoot, relativePath);

  let stats;
  try {
    stats = statSync(absolute);
  } catch {
    return [];
  }

  if (stats.isFile()) {
    return [relativePath];
  }

  return readdirSync(absolute, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      relative(repoRoot, join(entry.parentPath, entry.name)).replaceAll(
        "\\",
        "/",
      ),
    )
    .sort();
}

/** The bytes of every generated file, keyed by its path relative to the root. */
function snapshot() {
  const bytes = new Map();
  for (const path of GENERATED_PATHS) {
    for (const file of filesUnder(path)) {
      bytes.set(file, readFileSync(join(repoRoot, file)));
    }
  }
  return bytes;
}

/**
 * How `after` differs from `before`, as three sorted lists of paths.
 *
 * Buffers are compared byte for byte: a regeneration that only reorders whitespace is
 * still a drift, because the committed file is what the next `npm ci` ships.
 */
function driftBetween(before, after) {
  const changed = [];
  const added = [];
  const removed = [];

  for (const [path, bytes] of after) {
    const previous = before.get(path);
    if (previous === undefined) {
      added.push(path);
    } else if (!previous.equals(bytes)) {
      changed.push(path);
    }
  }

  for (const path of before.keys()) {
    if (!after.has(path)) {
      removed.push(path);
    }
  }

  return {
    changed: changed.sort(),
    added: added.sort(),
    removed: removed.sort(),
  };
}

/** Puts the tree back exactly as `before` describes it. */
function restore(before, after) {
  for (const path of after.keys()) {
    if (!before.has(path)) {
      rmSync(join(repoRoot, path), { force: true });
    }
  }

  for (const [path, bytes] of before) {
    const absolute = join(repoRoot, path);
    const current = after.get(path);
    if (current !== undefined && current.equals(bytes)) {
      continue;
    }
    mkdirSync(dirname(absolute), { recursive: true });
    writeFileSync(absolute, bytes);
  }
}

/** Stops with one readable sentence and the exit code that says the check failed. */
function fail(lines) {
  for (const line of lines) {
    process.stderr.write(`contracts:check: ${line}\n`);
  }
  process.exit(1);
}

const before = snapshot();

for (const [command, ...args] of REGENERATE) {
  const run = spawnSync(command, args, { cwd: repoRoot, stdio: "inherit" });

  if (run.error !== undefined || run.status !== 0) {
    // Nothing is restored here on purpose: a regeneration that crashed may have left a
    // half written file, and the operator needs to see it to understand why.
    fail([
      `\`${[command, ...args].join(" ")}\` failed — the contract itself does not build.`,
      "Fix contracts/src/ first; the comparison below never ran.",
    ]);
  }
}

const after = snapshot();
const { changed, added, removed } = driftBetween(before, after);

if (changed.length + added.length + removed.length === 0) {
  process.stdout.write(
    `contracts:check: ${String(before.size)} generated files match contracts/src/.\n`,
  );
  process.exit(0);
}

restore(before, after);

fail([
  "the generated files do not match the schemas in contracts/src/.",
  ...changed.map((path) => `  out of date: ${path}`),
  ...added.map((path) => `  missing from the repository: ${path}`),
  ...removed.map((path) => `  no longer generated, still committed: ${path}`),
  "Run `npm run contracts:build && npm run api:codegen`, then commit what they write.",
  "Your working tree was left untouched: this check put every file back as it found it.",
]);
