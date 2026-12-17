/**
 * Chi non può entrare non riceve un parere sul modulo che ha compilato.
 *
 * Found by hand on a running gateway in December 2026: an anonymous
 * `POST /api/admin/products/:id/retire` answered **422**, about the shape of a body
 * it was never allowed to send. `GET /api/admin/product-reports` answered 401
 * correctly — and only because it had no body to validate. The cause was the
 * ordering: Fastify runs schema validation after `onRequest` but **before**
 * `preHandler`, and the guard was a `preHandler`.
 *
 * It is not a leak, it is an inversion: two checks that have a precedence were run
 * in the wrong order, and the stranger got told the shape of a route they cannot
 * use. The fix is in `plugins/auth.ts` — a route declares `config: { auth: … }` and
 * one `onRequest` hook enforces it.
 *
 * **This test is the one that keeps it fixed, and it chooses nothing by hand.** It
 * reads every operation of `contracts/openapi.json`, asks the route plugins which
 * of them are protected, and then calls each protected one anonymously with a body
 * and a path parameter that are both **deliberately invalid**. The only way to
 * answer `401` to that is to decide who is asking before judging what was sent. A
 * defect found by lighting up the stack has to become a test that runs without one,
 * or we find it again by lighting it up again.
 */
import { readFileSync } from "node:fs";
import Fastify from "fastify";
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from "fastify-type-provider-zod";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ProblemSchema } from "@nutrevo/contracts";
import { OPENAPI_DOCUMENT_PATH } from "../app.js";
import { startTestApp, type TestApp } from "../test/app.js";
import { adminRoutes } from "./admin.js";
import { authRoutes } from "./auth.js";
import { capabilitiesRoutes } from "./capabilities.js";
import { healthRoutes } from "./health.js";
import { lookupRoutes } from "./lookups.js";
import { meRoutes } from "./me.js";
import { petRoutes } from "./pets.js";
import { productReportRoutes } from "./productReports.js";
import { productRoutes } from "./products.js";
import { rankingRoutes } from "./rankings.js";
import { scanRoutes } from "./scan.js";
import { reviewEditRoutes } from "./reviewEdits.js";

/**
 * A path parameter that is **not** a valid identifier, and a body that is **not** a
 * valid request. Both are wrong on purpose: with a well formed call a `401` would
 * prove nothing about the order of the two checks.
 */
const A_BAD_ID = "not-an-id";
const A_BAD_BODY = { trespassing: true };

/** The document describes this many operations; none may be skipped in silence. */
const TOTAL_OPERATIONS = 48;

/**
 * The two operations that declare a `401` and are nevertheless **open**, with the
 * reason — an admission, not a mechanism, exactly like `NOT_YET_SERVED` next door.
 *
 * Everything else in the document that declares a `401` has to be a protected
 * route, and that is how this file knows which ones to try: it does not read the
 * markers to decide what should be protected, or a route that quietly lost its
 * marker would simply stop being tested.
 */
const OPEN_DESPITE_401: readonly { operationId: string; reason: string }[] = [
  {
    operationId: "login",
    reason:
      "il 401 è «queste credenziali non vanno», non «non sei entrato»: chi chiama non ha ancora una sessione, è lì per aprirla",
  },
  {
    operationId: "refreshSession",
    reason:
      "il 401 è «questo refresh token non vale più»: il token di accesso è scaduto per definizione, ed è il motivo per cui si sta chiamando",
  },
];

/** One operation, as the document and the plugins together describe it. */
interface Operation {
  readonly operationId: string;
  readonly method: string;
  /** The OpenAPI path, `{productId}` and all. */
  readonly path: string;
  /** What the route asks of its caller, `undefined` when the route is open. */
  readonly auth: "user" | "admin" | undefined;
  /** Whether the document declares a `401` for it. */
  readonly declares401: boolean;
  /** Whether the route validates a body. */
  readonly hasBody: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** `/api/products/{productId}` as Fastify spells it. */
const toFastifyPath = (path: string): string =>
  path.replace(/\{([^}]+)\}/g, ":$1");

/** What the plugins declare: the marker and whether there is a body to validate. */
async function readDeclarations(): Promise<
  Map<string, { auth: "user" | "admin" | undefined; hasBody: boolean }>
> {
  const app = Fastify().withTypeProvider<ZodTypeProvider>();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  const declared = new Map<
    string,
    { auth: "user" | "admin" | undefined; hasBody: boolean }
  >();

  app.addHook("onRoute", (route) => {
    const schema: unknown = route.schema;
    if (!isRecord(schema)) {
      return;
    }
    const operationId = schema["operationId"];
    if (typeof operationId !== "string") {
      return;
    }
    // `config` is absent on a route that declared none, which is exactly what an
    // open route looks like: read it as data rather than trusting the type.
    const config: unknown = route.config;
    const auth = isRecord(config) ? config["auth"] : undefined;

    declared.set(operationId, {
      auth: auth === "user" || auth === "admin" ? auth : undefined,
      hasBody: schema["body"] !== undefined,
    });
  });

  await app.register(healthRoutes);
  await app.register(capabilitiesRoutes);
  await app.register(authRoutes);
  await app.register(productRoutes);
  await app.register(lookupRoutes);
  await app.register(reviewEditRoutes);
  await app.register(productReportRoutes);
  await app.register(adminRoutes);
  await app.register(rankingRoutes);
  await app.register(scanRoutes);
  await app.register(meRoutes);
  await app.register(petRoutes);
  await app.ready();
  await app.close();

  return declared;
}

/** Every operation of the document, joined with what the plugins declared. */
async function readOperations(): Promise<Operation[]> {
  const parsed: unknown = JSON.parse(
    readFileSync(OPENAPI_DOCUMENT_PATH, "utf8"),
  );
  if (!isRecord(parsed) || !isRecord(parsed["paths"])) {
    throw new Error("contracts/openapi.json has no paths");
  }

  const declared = await readDeclarations();
  const operations: Operation[] = [];

  for (const [path, item] of Object.entries(parsed["paths"])) {
    if (!isRecord(item)) continue;
    for (const [method, operation] of Object.entries(item)) {
      if (!isRecord(operation)) continue;
      const operationId = operation["operationId"];
      if (typeof operationId !== "string") continue;

      const responses = operation["responses"];
      const declaration = declared.get(operationId);
      operations.push({
        operationId,
        method: method.toUpperCase(),
        path,
        auth: declaration?.auth,
        declares401: isRecord(responses) && "401" in responses,
        hasBody: declaration?.hasBody ?? false,
      });
    }
  }

  return operations;
}

let operations: Operation[];
let harness: TestApp;

beforeAll(async () => {
  operations = await readOperations();
  harness = await startTestApp();
}, 120_000);

afterAll(async () => {
  await harness.stop();
});

describe("the protected surface, enumerated from the contract", () => {
  it("reads every operation the document describes", () => {
    expect(operations).toHaveLength(TOTAL_OPERATIONS);
  });

  /*
   * The check that makes the rest of this file mean something: the set of routes
   * the service **marks** as protected has to be the set the contract **says** is
   * protected. A route that lost its marker drops out of the first set and turns
   * this red, instead of quietly dropping out of the calls below.
   */
  it("marks exactly the operations the contract says are protected", () => {
    const open = new Set(OPEN_DESPITE_401.map((one) => one.operationId));

    const shouldBeProtected = operations
      .filter((one) => one.declares401 && !open.has(one.operationId))
      .map((one) => one.operationId)
      .sort();

    const isProtected = operations
      .filter((one) => one.auth !== undefined)
      .map((one) => one.operationId)
      .sort();

    expect(isProtected).toEqual(shouldBeProtected);
    // Twenty-two the day this was written, and the number is here so that a change
    // that emptied both sets at once could not pass by testing nothing.
    expect(isProtected).toHaveLength(31);
  });

  it("declares a 401 in the document for everything it protects", () => {
    const silent = operations
      .filter((one) => one.auth !== undefined && !one.declares401)
      .map((one) => one.operationId);
    // A route that refuses anonymous callers and does not say so in the contract
    // is a `401` the generated client was never told about.
    expect(silent).toEqual([]);
  });

  it("gives a reason for every operation left open despite its 401", () => {
    for (const exception of OPEN_DESPITE_401) {
      expect(exception.reason.length).toBeGreaterThan(20);
      const operation = operations.find(
        (one) => one.operationId === exception.operationId,
      );
      expect(operation?.auth).toBeUndefined();
      expect(operation?.declares401).toBe(true);
    }
  });
});

describe("authentication decides before validation", () => {
  /*
   * The case the defect was: a protected route **with a body**. The body sent is
   * invalid, so a service that validated first would answer 422 — which is what it
   * used to do on eleven of these.
   */
  it("answers 401 to an anonymous caller with a body that makes no sense", async () => {
    const withBody = operations.filter(
      (one) => one.auth !== undefined && one.hasBody,
    );
    expect(withBody.length).toBeGreaterThan(0);

    for (const operation of withBody) {
      const response = await harness.app.inject({
        method: operation.method as "POST",
        url: toFastifyPath(operation.path).replace(/:[A-Za-z]+/g, A_BAD_ID),
        payload: A_BAD_BODY,
      });

      expect(
        { operationId: operation.operationId, status: response.statusCode },
        `${operation.method} ${operation.path} must refuse the caller before the body`,
      ).toEqual({ operationId: operation.operationId, status: 401 });

      // And it says so in the one shape every error of this service has.
      expect(ProblemSchema.parse(response.json()).code).toBe("unauthorized");
    }
  }, 60_000);

  it("answers 401 to every protected operation, body or not", async () => {
    const protectedOnes = operations.filter((one) => one.auth !== undefined);

    for (const operation of protectedOnes) {
      const response = await harness.app.inject({
        method: operation.method as "GET",
        url: toFastifyPath(operation.path).replace(/:[A-Za-z]+/g, A_BAD_ID),
        ...(operation.hasBody ? { payload: A_BAD_BODY } : {}),
      });

      expect(
        { operationId: operation.operationId, status: response.statusCode },
        `${operation.method} ${operation.path} must answer 401 to a stranger`,
      ).toEqual({ operationId: operation.operationId, status: 401 });
    }
  }, 60_000);

  it("leaves the open routes open, so the marker is not a blanket", async () => {
    const health = await harness.app.inject({
      method: "GET",
      url: "/api/health",
    });
    expect(health.statusCode).toBe(200);

    // An open route with a body still answers about the body, which is right:
    // there is nobody to refuse first.
    const login = await harness.app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: A_BAD_BODY,
    });
    expect(login.statusCode).toBe(422);
  });
});
