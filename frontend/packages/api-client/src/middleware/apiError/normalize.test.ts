import { describe, expect, it } from "vitest";
import { problemTypeOf } from "@nutrevo/contracts";
import { normalizeApiError } from "./normalize.js";

const validProblem = {
  type: problemTypeOf("product_not_found"),
  title: "Product not found",
  status: 404,
  code: "product_not_found",
  detail: "No product with this identifier is in the catalogue",
  traceId: "7b1c8a4e2b9d1f0a",
};

describe("normalizeApiError", () => {
  it("reads code, title, detail and traceId out of a problem+json body", () => {
    const error = normalizeApiError("getProduct", {
      status: 404,
      data: validProblem,
    });

    expect(error).toEqual({
      endpoint: "getProduct",
      kind: "http",
      status: 404,
      code: "product_not_found",
      title: "Product not found",
      detail: "No product with this identifier is in the catalogue",
      traceId: "7b1c8a4e2b9d1f0a",
    });
  });

  it("carries the field issues of a 422 so a form can place them", () => {
    const error = normalizeApiError("submitReviewEdit", {
      status: 422,
      data: {
        type: problemTypeOf("validation_failed"),
        title: "The request does not pass validation",
        status: 422,
        code: "validation_failed",
        issues: [
          {
            path: "rationale",
            code: "too_small",
            key: "string.required",
            params: { minimum: 1 },
            debugMessage: "Too small: expected string to have >=1 characters",
          },
        ],
      },
    });

    expect(error.code).toBe("validation_failed");
    expect(error.issues).toEqual([
      {
        path: "rationale",
        code: "too_small",
        key: "string.required",
        params: { minimum: 1 },
        debugMessage: "Too small: expected string to have >=1 characters",
      },
    ]);
  });

  it("trusts nothing of a body that is not a Problem", () => {
    const error = normalizeApiError("getProduct", {
      status: 404,
      // A code that is not in the closed enum, and no `type`: not a Problem.
      data: { code: "make_me_up", title: "Trust me", status: 404 },
    });

    expect(error).toEqual({
      endpoint: "getProduct",
      kind: "http",
      status: 404,
      code: null,
    });
  });

  it("treats an html error page as a body that said nothing", () => {
    const error = normalizeApiError("getHealth", {
      status: 503,
      data: "<html>503 Service Unavailable</html>",
    });

    expect(error.kind).toBe("http");
    expect(error.status).toBe(503);
    expect(error.code).toBeNull();
  });

  it.each(["FETCH_ERROR", "TIMEOUT_ERROR"])(
    "calls %s offline, with no status",
    (status) => {
      const error = normalizeApiError("listProducts", {
        status,
        error: "TypeError: Failed to fetch",
      });

      expect(error).toEqual({
        endpoint: "listProducts",
        kind: "offline",
        status: null,
        code: null,
      });
    },
  );

  it("keeps the original status of a PARSING_ERROR", () => {
    const error = normalizeApiError("listProducts", {
      status: "PARSING_ERROR",
      originalStatus: 200,
      data: "not json",
      error: "Unexpected token",
    });

    expect(error.kind).toBe("parsing");
    expect(error.status).toBe(200);
    expect(error.code).toBeNull();
  });

  it("falls back to unknown for a SerializedError thrown inside the client", () => {
    const error = normalizeApiError("getProduct", {
      name: "TypeError",
      message: "x is not a function",
    });

    expect(error.kind).toBe("unknown");
    expect(error.status).toBeNull();
    expect(error.detail).toBe("x is not a function");
  });

  it("survives a rejection that is not an object at all", () => {
    expect(normalizeApiError("getProduct", undefined)).toEqual({
      endpoint: "getProduct",
      kind: "unknown",
      status: null,
      code: null,
    });
  });
});
