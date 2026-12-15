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

  it.each(["getLookup", "selectLookupCandidate"])(
    "lets the lookup hooks fail %s on a search that is no longer there",
    (endpoint) => {
      expect(
        isWhitelisted(
          httpError({ endpoint, status: 404, code: "lookup_not_found" }),
        ),
      ).toBe(true);
    },
  );

  it.each(["getLookup", "selectLookupCandidate"])(
    "lets the lookup hooks fail %s on a search that expired",
    (endpoint) => {
      expect(
        isWhitelisted(
          httpError({ endpoint, status: 410, code: "lookup_expired" }),
        ),
      ).toBe(true);
    },
  );

  it("does not stretch the lookup entries past their endpoints, statuses and codes", () => {
    // Another endpoint, with the very same status and code.
    expect(
      isWhitelisted(
        httpError({
          endpoint: "createLookup",
          status: 404,
          code: "lookup_not_found",
        }),
      ),
    ).toBe(false);
    // The right endpoint and code, the wrong status.
    expect(
      isWhitelisted(
        httpError({
          endpoint: "getLookup",
          status: 410,
          code: "lookup_not_found",
        }),
      ),
    ).toBe(false);
    // The right endpoint and status, another code: a 404 that says something else is
    // not the expected failure, and the middleware has to speak.
    expect(
      isWhitelisted(
        httpError({
          endpoint: "getLookup",
          status: 404,
          code: "product_not_found",
        }),
      ),
    ).toBe(false);
    expect(
      isWhitelisted(
        httpError({
          endpoint: "selectLookupCandidate",
          status: 410,
          code: "lookup_not_found",
        }),
      ),
    ).toBe(false);
  });

  it("keeps quiet about a favourite that was already gone", () => {
    expect(
      isWhitelisted(
        httpError({
          endpoint: "removeFavorite",
          status: 404,
          code: "not_found",
        }),
      ),
    ).toBe(true);
  });

  it("does not stretch the removed favourite entry", () => {
    // `not_found` is a generic code: it must stay tied to this one endpoint.
    expect(
      isWhitelisted(
        httpError({ endpoint: "getProduct", status: 404, code: "not_found" }),
      ),
    ).toBe(false);
    expect(
      isWhitelisted(
        httpError({
          endpoint: "removeFavorite",
          status: 409,
          code: "not_found",
        }),
      ),
    ).toBe(false);
    expect(
      isWhitelisted(
        httpError({
          endpoint: "removeFavorite",
          status: 404,
          code: "product_not_found",
        }),
      ),
    ).toBe(false);
  });

  it("keeps quiet about a history row that was already gone", () => {
    expect(
      isWhitelisted(
        httpError({
          endpoint: "deleteHistoryEntry",
          status: 404,
          code: "history_entry_not_found",
        }),
      ),
    ).toBe(true);
  });

  it("does not stretch the deleted history entry", () => {
    expect(
      isWhitelisted(
        httpError({
          endpoint: "listHistory",
          status: 404,
          code: "history_entry_not_found",
        }),
      ),
    ).toBe(false);
    expect(
      isWhitelisted(
        httpError({
          endpoint: "deleteHistoryEntry",
          status: 410,
          code: "history_entry_not_found",
        }),
      ),
    ).toBe(false);
    expect(
      isWhitelisted(
        httpError({
          endpoint: "deleteHistoryEntry",
          status: 404,
          code: "not_found",
        }),
      ),
    ).toBe(false);
  });

  it.each(["approveReviewEdit", "rejectReviewEdit"])(
    "lets the admin queue reload when %s finds a proposal already decided",
    (endpoint) => {
      expect(
        isWhitelisted(
          httpError({
            endpoint,
            status: 409,
            code: "review_edit_not_pending",
          }),
        ),
      ).toBe(true);
    },
  );

  it("does not stretch the decided proposal entry", () => {
    expect(
      isWhitelisted(
        httpError({
          endpoint: "submitReviewEdit",
          status: 409,
          code: "review_edit_not_pending",
        }),
      ),
    ).toBe(false);
    expect(
      isWhitelisted(
        httpError({
          endpoint: "approveReviewEdit",
          status: 404,
          code: "review_edit_not_pending",
        }),
      ),
    ).toBe(false);
    expect(
      isWhitelisted(
        httpError({
          endpoint: "rejectReviewEdit",
          status: 409,
          code: "validation_failed",
        }),
      ),
    ).toBe(false);
  });
});

/**
 * The rule «an entry without a handler is a silent error» is written in a comment at
 * the top of `whitelist.ts`. This is what makes it hold: every entry, the ones added
 * later included, has to say who shows the error instead of the middleware.
 */
describe("the whitelist as a whole", () => {
  it("gives every entry a reason that is not empty", () => {
    expect(API_ERROR_WHITELIST.length).toBeGreaterThan(0);
    for (const entry of API_ERROR_WHITELIST) {
      expect(entry.reason.trim()).not.toBe("");
      // A reason is a sentence naming a handler, not a word put there to satisfy the
      // type: twenty characters is the shortest thing that can say who handles what.
      expect(entry.reason.trim().length).toBeGreaterThan(20);
    }
  });

  it("constrains every entry by endpoint, status and code at once", () => {
    for (const entry of API_ERROR_WHITELIST) {
      expect(entry.endpoint).toBeDefined();
      expect(entry.status).toBeDefined();
      expect(entry.code).toBeDefined();
      // A 500 is never expected: it is the moment to stop and ask.
      const statuses = Array.isArray(entry.status)
        ? entry.status
        : [entry.status];
      for (const status of statuses) {
        expect(status).toBeLessThan(500);
      }
    }
  });
});
