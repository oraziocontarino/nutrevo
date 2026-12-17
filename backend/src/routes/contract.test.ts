/**
 * Every route of the service against `contracts/openapi.json`, mechanically.
 *
 * The document is the one the frontend generates its client from: a path or an
 * `operationId` that drifts here is a hook that stops existing over there. So this
 * file does not read the routes by eye — it registers every route plugin on a bare
 * Fastify, collects what they declared through the `onRoute` hook, and compares.
 *
 * The surface is closed on both sides: the service must declare **exactly** the
 * forty-five operations of the document, no more and no fewer. An endpoint that is
 * not in `contracts/src/registry.ts` does not exist, and one that is in it and is
 * not served is a hook the frontend already generated against nothing.
 */
import { readFileSync } from "node:fs";
import Fastify from "fastify";
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from "fastify-type-provider-zod";
import { beforeAll, describe, expect, it } from "vitest";
import { OPENAPI_DOCUMENT_PATH } from "../app.js";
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

/** Every operation of the API the service serves today. */
const IMPLEMENTED_OPERATION_IDS = [
  "getHealth",
  "getCapabilities",
  "login",
  "refreshSession",
  "getCurrentUser",
  "listProducts",
  "getProduct",
  "getProductEvaluation",
  "listProductAlternatives",
  "createLookup",
  "getLookup",
  "selectLookupCandidate",
  "submitReviewEdit",
  "listEvaluationReviewEdits",
  "listReviewEdits",
  "approveReviewEdit",
  "rejectReviewEdit",
  "reportProduct",
  "listProductReports",
  "setProductReportStatus",
  "createProduct",
  "extractProduct",
  "retireProduct",
  "updateProduct",
  "getProviderUsage",
  "refineScanText",
  "listRankingCategories",
  "getRanking",
  "listFavorites",
  "addFavorite",
  "removeFavorite",
  "listHistory",
  "recordHistoryEntry",
  "deleteHistoryEntry",
  "getDietaryPreferences",
  "updateDietaryPreferences",
  "listPets",
  "createPet",
  "getPet",
  "updatePet",
  "deletePet",
  "register",
  "requestPasswordReset",
  "resetPassword",
  "changePassword",
  "getAuthProviders",
  "startOAuth",
  "completeOAuth",
] as const;

/**
 * The operations the contract describes and nobody serves **yet**.
 *
 * **Empty, and it is meant to stay empty.** It held the authentication round while
 * those seven routes were being written; they are served now. An operation that is
 * documented and unserved and not named here fails the test below, which is exactly
 * what should happen: the list is an admission, not a mechanism.
 */
const NOT_YET_SERVED: readonly string[] = [];

/** The document describes this many operations. */
const TOTAL_OPERATIONS = 48;

/** One operation as the service declares it. */
interface DeclaredRoute {
  readonly method: string;
  readonly url: string;
  readonly operationId: string;
  readonly statuses: readonly string[];
}

/** One operation as the document declares it. */
interface DocumentedRoute {
  readonly method: string;
  readonly url: string;
  readonly operationId: string;
  readonly statuses: readonly string[];
}

/** `/api/products/{productId}` as Fastify spells it. */
function toFastifyPath(openApiPath: string): string {
  return openApiPath.replace(/\{([^}]+)\}/g, ":$1");
}

/** Whether a value is a record we can walk. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Every operation of the document, flattened. */
function readDocument(): DocumentedRoute[] {
  const parsed: unknown = JSON.parse(
    readFileSync(OPENAPI_DOCUMENT_PATH, "utf8"),
  );

  if (!isRecord(parsed) || !isRecord(parsed["paths"])) {
    throw new Error("contracts/openapi.json has no paths");
  }

  const routes: DocumentedRoute[] = [];
  for (const [path, item] of Object.entries(parsed["paths"])) {
    if (!isRecord(item)) {
      continue;
    }

    for (const [method, operation] of Object.entries(item)) {
      if (!isRecord(operation)) {
        continue;
      }

      const operationId = operation["operationId"];
      const responses = operation["responses"];
      if (typeof operationId !== "string") {
        continue;
      }

      routes.push({
        method: method.toUpperCase(),
        url: toFastifyPath(path),
        operationId,
        statuses: isRecord(responses) ? Object.keys(responses).sort() : [],
      });
    }
  }

  return routes;
}

/** Every operation the route plugins declare. */
async function readDeclaredRoutes(): Promise<DeclaredRoute[]> {
  const app = Fastify().withTypeProvider<ZodTypeProvider>();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  const declared: DeclaredRoute[] = [];
  app.addHook("onRoute", (route) => {
    const schema: unknown = route.schema;
    if (!isRecord(schema)) {
      return;
    }

    const operationId = schema["operationId"];
    if (typeof operationId !== "string") {
      return;
    }

    // Fastify adds a HEAD next to every GET; the contract describes the GET.
    const method = Array.isArray(route.method)
      ? (route.method[0] ?? "")
      : route.method;
    if (method === "HEAD") {
      return;
    }

    const response = schema["response"];
    declared.push({
      method,
      url: route.url,
      operationId,
      statuses: isRecord(response) ? Object.keys(response).sort() : [],
    });
  });

  // Nothing is decorated here, and nothing needs to be: a route asks for its
  // caller with `config: { auth: … }`, which is data rather than a decorator it
  // reads while it registers, and a handler reaches for `app.lookups` only when it
  // runs. This instance is readied and closed without a single request.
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

let declared: DeclaredRoute[];
let documented: DocumentedRoute[];

beforeAll(async () => {
  declared = await readDeclaredRoutes();
  documented = readDocument();
});

describe("the routes match contracts/openapi.json", () => {
  it("declares exactly the operations of the document, and no more", () => {
    expect(declared.map((route) => route.operationId).sort()).toStrictEqual(
      [...IMPLEMENTED_OPERATION_IDS].sort(),
    );
  });

  it("covers every operation the document describes, but the ones still to be written", () => {
    expect(IMPLEMENTED_OPERATION_IDS).toHaveLength(
      TOTAL_OPERATIONS - NOT_YET_SERVED.length,
    );
    expect(documented).toHaveLength(TOTAL_OPERATIONS);

    const served = new Set(declared.map((route) => route.operationId));
    for (const route of documented) {
      if (NOT_YET_SERVED.includes(route.operationId)) {
        expect(
          served.has(route.operationId),
          `${route.operationId} is served: take it out of NOT_YET_SERVED`,
        ).toBe(false);
        continue;
      }
      expect(
        served.has(route.operationId),
        `${route.operationId} is in the document and nobody serves it`,
      ).toBe(true);
    }
  });

  it("knows every one of them from the document", () => {
    const known = new Set(documented.map((route) => route.operationId));
    for (const operationId of IMPLEMENTED_OPERATION_IDS) {
      expect(
        known.has(operationId),
        `${operationId} is not in the document`,
      ).toBe(true);
    }
  });

  it("serves each one at the method and the path the document gives it", () => {
    for (const route of declared) {
      const inDocument = documented.find(
        (candidate) => candidate.operationId === route.operationId,
      );

      expect(
        inDocument,
        `${route.operationId} is not in the document`,
      ).toBeDefined();
      expect(
        `${route.method} ${route.url}`,
        `${route.operationId} is served elsewhere`,
      ).toBe(`${inDocument?.method ?? ""} ${inDocument?.url ?? ""}`);
    }
  });

  it("declares a schema for every answer the document declares", () => {
    for (const route of declared) {
      const inDocument = documented.find(
        (candidate) => candidate.operationId === route.operationId,
      );

      expect(
        route.statuses,
        `${route.operationId} does not answer the statuses of the contract`,
      ).toStrictEqual(inDocument?.statuses ?? []);
    }
  });

  it("declares at least one response schema per route, which is what types the handler", () => {
    for (const route of declared) {
      expect(
        route.statuses.length,
        `${route.operationId} has no response schema`,
      ).toBeGreaterThan(0);
    }
  });
});
