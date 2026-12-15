/**
 * Every entry of the whitelist has its test here. An entry that stops matching — because
 * an `operationId` was renamed, or a status changed — has to be noticed by the suite and
 * not by a user staring at a screen that says nothing.
 */
import { describe, expect, it } from "vitest";
import {
  API_ERROR_WHITELIST,
  findWhitelistEntry,
  isWhitelisted,
} from "./whitelist.js";
import type { AppApiError } from "./types.js";

function httpError(partial: Partial<AppApiError>): AppApiError {
  return {
    endpoint: "getProduct",
    kind: "http",
    status: 500,
    code: null,
    ...partial,
  };
}

describe("the whitelist as a type", () => {
  it("gives every entry a reason that says who handles the error", () => {
    for (const entry of API_ERROR_WHITELIST) {
      expect(entry.reason.length).toBeGreaterThan(20);
      expect(entry.endpoint).toBeDefined();
    }
  });

  it("matches when every declared field matches", () => {
    const entry = findWhitelistEntry(
      httpError({
        endpoint: "login",
        status: 401,
        code: "invalid_credentials",
      }),
    );
    expect(entry?.reason).toContain("campo password");
  });

  it("does not match when one declared field differs", () => {
    // Same endpoint and status, another code: the sign in form knows nothing about it.
    expect(
      isWhitelisted(
        httpError({ endpoint: "login", status: 401, code: "session_expired" }),
      ),
    ).toBe(false);
    // Same code, another endpoint.
    expect(
      isWhitelisted(
        httpError({
          endpoint: "getCurrentUser",
          status: 401,
          code: "invalid_credentials",
        }),
      ),
    ).toBe(false);
  });

  it("does not match when a declared field is missing from the error", () => {
    // The body carried no code: nothing proves this is the expected failure.
    expect(
      isWhitelisted(httpError({ endpoint: "login", status: 401, code: null })),
    ).toBe(false);
  });

  it("leaves an unlisted error to the middleware", () => {
    expect(
      isWhitelisted(
        httpError({
          endpoint: "getRanking",
          status: 404,
          code: "ranking_not_found",
        }),
      ),
    ).toBe(false);
    expect(
      isWhitelisted(httpError({ endpoint: "listProducts", status: 500 })),
    ).toBe(false);
  });

  it("ignores the fields an entry does not declare", () => {
    const entry = findWhitelistEntry(httpError({ endpoint: "a" }), [
      { endpoint: "a", reason: "whatever happens to `a`, `a` handles it" },
    ]);
    expect(entry).toBeDefined();
  });
});

describe("the entries the project really has", () => {
  it("lets the sign in form show invalid credentials under the password field", () => {
    expect(
      isWhitelisted(
        httpError({
          endpoint: "login",
          status: 401,
          code: "invalid_credentials",
        }),
      ),
    ).toBe(true);
  });

  it("lets the search screen offer the AI search instead of an alert", () => {
    expect(
      isWhitelisted(
        httpError({
          endpoint: "createLookup",
          status: 404,
          code: "product_not_found",
        }),
      ),
    ).toBe(true);
  });

  it.each([
    "login",
    "submitReviewEdit",
    "createLookup",
    "updateDietaryPreferences",
  ])("lets the form of %s place its own 422 issues", (endpoint) => {
    expect(
      isWhitelisted(
        httpError({ endpoint, status: 422, code: "validation_failed" }),
      ),
    ).toBe(true);
  });

  it("does not whitelist a 422 of an endpoint without a form behind it", () => {
    expect(
      isWhitelisted(
        httpError({
          endpoint: "recordHistoryEntry",
          status: 422,
          code: "validation_failed",
        }),
      ),
    ).toBe(false);
  });

  it("keeps quiet about a favourite that is already a favourite", () => {
    expect(
      isWhitelisted(
        httpError({
          endpoint: "addFavorite",
          status: 409,
          code: "favorite_already_exists",
        }),
      ),
    ).toBe(true);
  });
});
