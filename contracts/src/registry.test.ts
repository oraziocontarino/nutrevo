/**
 * The rules every operation of the contract must respect.
 *
 * They are checked on the document built from `registry.ts`, not on the committed
 * `openapi.json`: when one of them breaks, what is wrong is the source.
 *
 * The document is walked with type guards and never with a cast: a shape that is not
 * what it claims fails here, loudly, instead of being asserted away.
 */
import { describe, expect, it } from "vitest";
import { API_PATH_PREFIX, API_TAGS, PROBLEM_MEDIA_TYPE } from "./registry.js";
import { buildOpenApiDocument, serializeOpenApiDocument } from "./openapi.js";
import { PROBLEM_CODES } from "./schemas/problem.js";

/** Whether a value is a plain object, so its keys can be read. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The value at `key`, as an object, or a failure that says where it was not one. */
function objectAt(
  value: Record<string, unknown>,
  key: string,
  where: string,
): Record<string, unknown> {
  const entry = value[key];
  if (!isRecord(entry)) {
    throw new Error(`${where}: \`${key}\` is not an object`);
  }
  return entry;
}

const HTTP_METHODS = [
  "get",
  "post",
  "put",
  "patch",
  "delete",
  "head",
  "options",
];

const built = buildOpenApiDocument();
if (!isRecord(built)) {
  throw new Error("the OpenAPI document is not an object");
}
const document = built;
const paths = objectAt(document, "paths", "document");
const components = objectAt(document, "components", "document");
const schemas = objectAt(components, "schemas", "components");

interface Operation {
  readonly path: string;
  readonly method: string;
  readonly operation: Record<string, unknown>;
}

const operations: readonly Operation[] = Object.keys(paths).flatMap((path) => {
  const item = objectAt(paths, path, "paths");
  return Object.keys(item)
    .filter((method) => HTTP_METHODS.includes(method))
    .map((method) => ({
      path,
      method,
      operation: objectAt(item, method, `${method} ${path}`),
    }));
});

/** Every `$ref` found anywhere in the document. */
function collectRefs(value: unknown, found: string[] = []): string[] {
  if (Array.isArray(value)) {
    for (const entry of value) {
      collectRefs(entry, found);
    }
    return found;
  }
  if (!isRecord(value)) {
    return found;
  }
  for (const key of Object.keys(value)) {
    const entry = value[key];
    if (key === "$ref" && typeof entry === "string") {
      found.push(entry);
    } else {
      collectRefs(entry, found);
    }
  }
  return found;
}

/** The statuses of an operation that mean something went wrong. */
function errorStatuses(operation: Record<string, unknown>): string[] {
  const responses = objectAt(operation, "responses", "operation");
  return Object.keys(responses).filter((status) => Number(status) >= 400);
}

/**
 * The problem code an error answer declares.
 *
 * Every error description ends with its code between backticks, written there by the
 * `problem()` helper of the registry, so the document can be checked on its own.
 */
function declaredCode(description: unknown): string | null {
  if (typeof description !== "string") {
    return null;
  }
  return /\(`([a-z_]+)`\)$/.exec(description)?.[1] ?? null;
}

describe("the OpenAPI document", () => {
  it("is OpenAPI 3.1 and says where the API is served", () => {
    expect(document["openapi"]).toBe("3.1.0");
    expect(document["servers"]).toEqual([
      { description: expect.any(String), url: "/" },
    ]);
  });

  it("describes the thirty-three operations of Nutrevo", () => {
    expect(operations).toHaveLength(33);
  });

  it("resolves every $ref it holds", () => {
    const names = Object.keys(schemas);
    const refs = [...new Set(collectRefs(document))];

    expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) {
      expect(ref.startsWith("#/components/schemas/")).toBe(true);
      expect(names).toContain(ref.slice("#/components/schemas/".length));
    }
  });

  it("declares the bearer scheme the authenticated operations point at", () => {
    const security = objectAt(components, "securitySchemes", "components");
    expect(Object.keys(security)).toEqual(["bearerAuth"]);
  });

  it("is written the same way every time", () => {
    expect(serializeOpenApiDocument()).toBe(serializeOpenApiDocument());
    expect(serializeOpenApiDocument().endsWith("\n")).toBe(true);
  });
});

describe("every operation", () => {
  it.each(operations)("$method $path is served under /api", ({ path }) => {
    expect(path.startsWith(API_PATH_PREFIX)).toBe(true);
  });

  it.each(operations)(
    "$method $path carries an operationId and exactly one tag",
    ({ operation }) => {
      expect(operation["operationId"]).toMatch(/^[a-z][A-Za-z0-9]*$/);
      expect(operation["tags"]).toHaveLength(1);
    },
  );

  it("gives each operationId to one operation only", () => {
    const ids = operations.map(({ operation }) => operation["operationId"]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("tags every operation with a tag the document declares", () => {
    const declared = API_TAGS.map((tag) => tag.name);
    for (const { operation, method, path } of operations) {
      const tags = operation["tags"];
      expect(Array.isArray(tags), `${method} ${path}`).toBe(true);
      for (const tag of Array.isArray(tags) ? tags : []) {
        expect(declared, `${method} ${path}`).toContain(tag);
      }
    }
  });

  it.each(operations)(
    "$method $path answers at least one error, as problem+json",
    ({ operation }) => {
      const responses = objectAt(operation, "responses", "operation");
      const statuses = errorStatuses(operation);

      expect(statuses.length).toBeGreaterThan(0);
      for (const status of statuses) {
        const response = objectAt(responses, status, `response ${status}`);
        const content = objectAt(response, "content", `response ${status}`);
        expect(Object.keys(content)).toEqual([PROBLEM_MEDIA_TYPE]);
      }
    },
  );

  it.each(operations)(
    "$method $path names, for every error, a code of ProblemCodeSchema",
    ({ operation }) => {
      const responses = objectAt(operation, "responses", "operation");
      for (const status of errorStatuses(operation)) {
        const response = objectAt(responses, status, `response ${status}`);
        const code = declaredCode(response["description"]);
        expect(code, `status ${status}`).not.toBeNull();
        expect(PROBLEM_CODES, `status ${status}`).toContain(code);
      }
    },
  );

  it("keeps every personal endpoint, and every write, behind the bearer token", () => {
    // The catalogue is open on purpose. Signing in is not: these are the writes
    // that exist to get a token in the first place — one cannot send a token one
    // does not have yet, nor one whose password has been forgotten — so they are
    // named here and nowhere else.
    const PUBLIC_WRITES = [
      "login",
      "refreshSession",
      "register",
      "requestPasswordReset",
      "resetPassword",
      "completeOAuth",
    ];
    const WRITING_METHODS = ["post", "put", "patch", "delete"];

    const unprotected = operations
      .filter(({ method, operation }) => {
        const tags = operation["tags"];
        const personal = Array.isArray(tags) && tags.includes("me");
        const writes = WRITING_METHODS.includes(method);
        const allowed =
          typeof operation["operationId"] === "string" &&
          PUBLIC_WRITES.includes(operation["operationId"]);
        if (!personal && (!writes || allowed)) {
          return false;
        }
        const security = operation["security"];
        return (
          !Array.isArray(security) ||
          !security.some(
            (entry) => isRecord(entry) && entry["bearerAuth"] !== undefined,
          )
        );
      })
      .map(({ method, path }) => `${method} ${path}`);

    expect(unprotected).toEqual([]);
  });

  it("never lets an open operation answer `unauthorized`", () => {
    // An open operation has no token to be missing. It may still answer 401 about
    // the credentials it was *given*: `login` says `invalid_credentials` and
    // `refreshSession` says `session_expired`. What it must never claim is
    // `unauthorized`, which means "you did not send a bearer token".
    const contradictory = operations
      .filter(({ operation }) => {
        const security = operation["security"];
        if (!Array.isArray(security) || security.length !== 0) {
          return false;
        }
        const responses = objectAt(operation, "responses", "operation");
        return errorStatuses(operation).some((status) => {
          const response = objectAt(responses, status, `response ${status}`);
          return declaredCode(response["description"]) === "unauthorized";
        });
      })
      .map(({ method, path }) => `${method} ${path}`);

    expect(contradictory).toEqual([]);
  });

  it("says on its own whether it needs the bearer token", () => {
    // None of them falls back to a document wide default: the open ones say
    // `security: []`, and a new operation that forgets to choose shows up here.
    const undeclared = operations
      .filter(({ operation }) => operation["security"] === undefined)
      .map(({ method, path }) => `${method} ${path}`);

    expect(undeclared).toEqual([]);
  });
});
