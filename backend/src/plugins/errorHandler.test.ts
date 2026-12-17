import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ProblemSchema, ValidationProblemSchema } from "@nutrevo/contracts";
import { AppError, dottedPathOf, statusForCode } from "./errorHandler.js";
import { startTestApp, type TestApp } from "../test/app.js";

let harness: TestApp;

beforeAll(async () => {
  harness = await startTestApp();

  // A route that only exists for this file: it is the shortest way to prove that an
  // unforeseen failure comes out as `internal_error` and leaks nothing.
  harness.app.get("/test/boom", () => {
    throw new Error("a secret internal message with a stack");
  });

  harness.app.get("/test/known", () => {
    throw new AppError("product_not_found", { detail: "nothing here" });
  });

  await harness.app.ready();
}, 120_000);

afterAll(async () => {
  await harness.stop();
});

describe("dottedPathOf", () => {
  it("turns the instance path of fastify into what setError wants", () => {
    expect(dottedPathOf("/recipe/ingredients/0/name")).toBe(
      "recipe.ingredients.0.name",
    );
    expect(dottedPathOf("/email")).toBe("email");
    expect(dottedPathOf("")).toBe("");
  });
});

describe("every error comes out as problem+json", () => {
  it("answers an unforeseen failure with internal_error and no stack", async () => {
    const response = await harness.app.inject({
      method: "GET",
      url: "/test/boom",
    });

    expect(response.statusCode).toBe(500);
    expect(response.headers["content-type"]).toContain(
      "application/problem+json",
    );

    const problem = ProblemSchema.parse(response.json());
    expect(problem.code).toBe("internal_error");
    expect(problem.traceId).toBeDefined();
    expect(response.body).not.toContain("a secret internal message");
    expect(response.body).not.toContain("stack");
  });

  it("answers a known failure with its code and its status", async () => {
    const response = await harness.app.inject({
      method: "GET",
      url: "/test/known",
    });

    expect(response.statusCode).toBe(404);
    const problem = ProblemSchema.parse(response.json());
    expect(problem.code).toBe("product_not_found");
    expect(problem.detail).toBe("nothing here");
    expect(problem.instance).toBe("/test/known");
  });

  it("answers an unknown path with a problem, not with fastify's own body", async () => {
    const response = await harness.app.inject({
      method: "GET",
      url: "/api/nothing-here",
    });

    expect(response.statusCode).toBe(404);
    expect(response.headers["content-type"]).toContain(
      "application/problem+json",
    );
    expect(ProblemSchema.parse(response.json()).code).toBe("not_found");
  });
});

describe("a body that does not pass validation", () => {
  it("answers 422 with the issues and their dotted path", async () => {
    const response = await harness.app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: "not-an-address", password: "short" },
    });

    expect(response.statusCode).toBe(422);
    const problem = ValidationProblemSchema.parse(response.json());

    expect(problem.code).toBe("validation_failed");
    const paths = problem.issues.map((issue) => issue.path).sort();
    expect(paths).toStrictEqual(["email", "password"]);
    for (const issue of problem.issues) {
      // The key is what the client words; `debugMessage` is the English of a log.
      expect(issue.key.length).toBeGreaterThan(0);
      expect(issue.debugMessage.length).toBeGreaterThan(0);
      expect(issue.code.length).toBeGreaterThan(0);
    }
  });

  it("answers 422 for a query string that does not pass either", async () => {
    const response = await harness.app.inject({
      method: "GET",
      url: "/api/products?page=0",
    });

    expect(response.statusCode).toBe(422);
    const problem = ValidationProblemSchema.parse(response.json());
    expect(problem.issues[0]?.path).toBe("page");
  });
});

describe("statusForCode", () => {
  it("answers the status docs/tech/API.md gives each code", () => {
    expect(statusForCode("validation_failed")).toBe(422);
    expect(statusForCode("lookup_expired")).toBe(410);
    expect(statusForCode("favorite_already_exists")).toBe(409);
    expect(statusForCode("payload_too_large")).toBe(413);
    expect(statusForCode("ai_invalid_response")).toBe(502);
    expect(statusForCode("internal_error")).toBe(500);
  });
});
