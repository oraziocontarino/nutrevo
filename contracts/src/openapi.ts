/**
 * Writes `contracts/openapi.json` from the registry (`npm run contracts:build`).
 *
 * The file is generated and committed: nobody opens it to fix it, the schema is changed
 * and the script is run again.
 *
 * The output is deterministic — no timestamps, no counters, keys sorted — so that
 * running the script twice gives the very same bytes and `contracts:check` only fails
 * on real drift.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { OpenApiGeneratorV31 } from "@asteasolutions/zod-to-openapi";
import { API_TAGS, registry } from "./registry.js";

/** Version of the API the document describes. */
export const API_VERSION = "1.0.0";

/** Where the generated document is written, next to `package.json`. */
export const OPENAPI_FILE = fileURLToPath(
  new URL("../openapi.json", import.meta.url),
);

type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/**
 * The same value with the keys of every object in alphabetical order.
 * JSON objects have no order, so this changes nothing but makes the bytes stable.
 */
function withSortedKeys(value: JsonValue): JsonValue {
  if (Array.isArray(value)) {
    return value.map(withSortedKeys);
  }

  if (value === null || typeof value !== "object") {
    return value;
  }

  const sorted: { [key: string]: JsonValue } = {};
  for (const key of Object.keys(value).sort()) {
    const entry = value[key];
    if (entry !== undefined) {
      sorted[key] = withSortedKeys(entry);
    }
  }

  return sorted;
}

/** The OpenAPI 3.1 document of the whole API. */
export function buildOpenApiDocument(): JsonValue {
  const generator = new OpenApiGeneratorV31(registry.definitions);

  const document = generator.generateDocument({
    openapi: "3.1.0",
    info: {
      title: "Nutrevo API",
      version: API_VERSION,
      description:
        "Pet food evaluation: the catalogue, the AI lookup and the proposals to change an evaluation. Generated from the Zod schemas of `contracts/`: do not edit by hand.",
    },
    servers: [{ url: "/", description: "Behind the reverse proxy" }],
    tags: API_TAGS.map((tag) => ({ ...tag })),
  });

  const asJson: JsonValue = JSON.parse(JSON.stringify(document));
  return withSortedKeys(asJson);
}

/** The document as the bytes that end up in the file. */
export function serializeOpenApiDocument(): string {
  return `${JSON.stringify(buildOpenApiDocument(), null, 2)}\n`;
}

/** Writes `contracts/openapi.json`. */
export function writeOpenApiDocument(): string {
  const contents = serializeOpenApiDocument();
  writeFileSync(OPENAPI_FILE, contents, "utf8");
  return contents;
}

const entryPoint = process.argv[1];
if (
  entryPoint !== undefined &&
  pathToFileURL(resolve(entryPoint)).href === import.meta.url
) {
  const contents = writeOpenApiDocument();
  process.stdout.write(
    `openapi.json written: ${String(contents.length)} bytes, ${String(contents.split("\n").length - 1)} lines\n`,
  );
}
