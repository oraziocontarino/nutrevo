/**
 * `matchUrl` is infrastructure: a defect here makes every end-to-end test lie, so it
 * is proved on its own, with Vitest, and not through a browser.
 */
import { describe, expect, it } from "vitest";
import { matchUrl, toPathAndQuery } from "./matchUrl";

const ORIGIN = "http://localhost:4173";

describe("toPathAndQuery", () => {
  it("keeps the path and the query of an absolute url, and drops the rest", () => {
    expect(toPathAndQuery(`${ORIGIN}/api/products?search=pollo#top`)).toBe(
      "/api/products?search=pollo",
    );
  });

  it("reads a relative url the same way", () => {
    expect(toPathAndQuery("/api/products?page=1")).toBe("/api/products?page=1");
  });
});

describe("matchUrl, exact", () => {
  it("matches the very same path", () => {
    expect(matchUrl("/api/rankings", `${ORIGIN}/api/rankings`)).toBe(true);
  });

  it("does not match another path", () => {
    expect(matchUrl("/api/rankings", `${ORIGIN}/api/products`)).toBe(false);
  });

  it("does not match a longer path", () => {
    expect(
      matchUrl("/api/rankings", `${ORIGIN}/api/rankings/dry_complete`),
    ).toBe(false);
  });

  // The mistake that costs the most time: a list endpoint is paginated.
  it("does not match a url that carries a query", () => {
    expect(matchUrl("/api/products", `${ORIGIN}/api/products?page=1`)).toBe(
      false,
    );
  });
});

describe("matchUrl, :segment", () => {
  it("matches one segment, whatever it holds", () => {
    expect(
      matchUrl("/api/products/:productId", `${ORIGIN}/api/products/prd-1`),
    ).toBe(true);
    expect(
      matchUrl("/api/products/:productId", `${ORIGIN}/api/products/42`),
    ).toBe(true);
  });

  it("does not swallow the separator", () => {
    expect(
      matchUrl(
        "/api/products/:productId",
        `${ORIGIN}/api/products/prd-1/evaluation`,
      ),
    ).toBe(false);
  });

  it("does not match an empty segment", () => {
    expect(
      matchUrl("/api/products/:productId", `${ORIGIN}/api/products/`),
    ).toBe(false);
  });

  it("matches a segment in the middle of a path", () => {
    expect(
      matchUrl(
        "/api/products/:productId/evaluation",
        `${ORIGIN}/api/products/prd-1/evaluation`,
      ),
    ).toBe(true);
  });

  it("stops at the query, like an exact pattern does", () => {
    expect(
      matchUrl("/api/products/:productId", `${ORIGIN}/api/products/prd-1?x=1`),
    ).toBe(false);
  });
});

describe("matchUrl, tail wildcard", () => {
  it("matches the bare path, a query and a deeper path", () => {
    expect(matchUrl("/api/products*", `${ORIGIN}/api/products`)).toBe(true);
    expect(matchUrl("/api/products*", `${ORIGIN}/api/products?page=1`)).toBe(
      true,
    );
    expect(matchUrl("/api/products*", `${ORIGIN}/api/products/prd-1`)).toBe(
      true,
    );
  });

  it("does not match another path", () => {
    expect(matchUrl("/api/products*", `${ORIGIN}/api/rankings`)).toBe(false);
  });

  it("covers every call under /api when it is the only thing said", () => {
    expect(matchUrl("/api*", `${ORIGIN}/api/me/favorites?page=1`)).toBe(true);
  });

  it("combines with a segment", () => {
    expect(
      matchUrl(
        "/api/products/:productId/alternatives*",
        `${ORIGIN}/api/products/prd-1/alternatives?page=1&pageSize=20`,
      ),
    ).toBe(true);
  });
});

describe("matchUrl, the characters that look like a pattern", () => {
  it("treats a dot as a dot and not as «any character»", () => {
    expect(matchUrl("/api/a.b", `${ORIGIN}/api/axb`)).toBe(false);
    expect(matchUrl("/api/a.b", `${ORIGIN}/api/a.b`)).toBe(true);
  });

  it("treats a * that is not at the end as a plain character", () => {
    expect(matchUrl("/api/a*b", `${ORIGIN}/api/aXXb`)).toBe(false);
    expect(matchUrl("/api/a*b", `${ORIGIN}/api/a*b`)).toBe(true);
  });

  it("treats a bare colon as a plain character", () => {
    expect(matchUrl("/api/:", `${ORIGIN}/api/anything`)).toBe(false);
    expect(matchUrl("/api/:", `${ORIGIN}/api/:`)).toBe(true);
  });
});

describe("matchUrl, caching", () => {
  it("gives the same answer when the same pattern is asked twice", () => {
    expect(matchUrl("/api/me/history*", `${ORIGIN}/api/me/history`)).toBe(true);
    expect(
      matchUrl("/api/me/history*", `${ORIGIN}/api/me/history?page=2`),
    ).toBe(true);
    expect(matchUrl("/api/me/history*", `${ORIGIN}/api/me/favorites`)).toBe(
      false,
    );
  });
});
