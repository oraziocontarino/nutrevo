/**
 * The resolver and the answering, proved without a browser.
 *
 * `createMockHandler` is driven through `RouteLike`, the small slice of Playwright's
 * `Route` it actually uses, so this file needs neither a page nor a server. What is
 * proved here is exactly what every end-to-end test leans on: which mock wins, that
 * a body is built again on every call, that an error comes out as `problem+json`,
 * and that a request nobody answered is reported instead of being let through.
 */
import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  createMockHandler,
  noMockMessage,
  resolveMock,
  type RouteLike,
} from "./installMocks";
import { type AnyMock, type SchemaAwareMock } from "./types";

const ORIGIN = "http://localhost:4173";

/** What a `RouteLike` was answered with. */
type Answer = {
  status: number;
  headers: Record<string, string>;
  body: string;
};

/** A route that records the one answer it is given. */
function aRoute(method: string, path: string) {
  const answers: Answer[] = [];
  const route: RouteLike = {
    request: () => ({ method: () => method, url: () => `${ORIGIN}${path}` }),
    fulfill: (answer) => {
      answers.push(answer);
      return Promise.resolve();
    },
  };
  return {
    route,
    answer: (): Answer => {
      const [first] = answers;
      if (first === undefined) {
        throw new Error("The route was never answered.");
      }
      return first;
    },
  };
}

function aMock(overrides: Partial<AnyMock> & { matchUrl: string }): AnyMock {
  return {
    buildResponseBody: () => Promise.resolve({ ok: true }),
    ...overrides,
  };
}

describe("resolveMock", () => {
  it("keeps only the mocks whose method matches", () => {
    const get = aMock({ method: "GET", matchUrl: "/api/products" });
    const post = aMock({ method: "POST", matchUrl: "/api/products" });

    expect(
      resolveMock([get, post], "POST", `${ORIGIN}/api/products`)?.mock,
    ).toBe(post);
  });

  it("lets a mock without a method answer any of them", () => {
    const any = aMock({ matchUrl: "/api/products" });

    expect(resolveMock([any], "DELETE", `${ORIGIN}/api/products`)?.mock).toBe(
      any,
    );
  });

  it("takes the highest priority, wherever it was registered", () => {
    const base = aMock({ matchUrl: "/api*", priority: 100 });
    const precise = aMock({ matchUrl: "/api/products", priority: 0 });

    expect(
      resolveMock([precise, base], "GET", `${ORIGIN}/api/products`)?.mock,
    ).toBe(base);
  });

  it("gives it to the one registered last when the priority is equal", () => {
    const scenario = aMock({ matchUrl: "/api/products" });
    const ofTheTest = aMock({ matchUrl: "/api/products" });

    expect(
      resolveMock([scenario, ofTheTest], "GET", `${ORIGIN}/api/products`)?.mock,
    ).toBe(ofTheTest);
  });

  it("treats a missing priority as 0", () => {
    const withoutPriority = aMock({ matchUrl: "/api/products" });
    const negative = aMock({ matchUrl: "/api/products", priority: -1 });

    expect(
      resolveMock([withoutPriority, negative], "GET", `${ORIGIN}/api/products`)
        ?.mock,
    ).toBe(withoutPriority);
  });

  it("answers nothing when nothing matches", () => {
    const other = aMock({ matchUrl: "/api/rankings" });

    expect(
      resolveMock([other], "GET", `${ORIGIN}/api/products`),
    ).toBeUndefined();
  });
});

describe("noMockMessage", () => {
  it("says the method, the path and what was on offer", () => {
    const message = noMockMessage(
      "GET",
      `${ORIGIN}/api/products?search=pollo`,
      [aMock({ method: "GET", matchUrl: "/api/rankings" })],
    );

    expect(message).toContain("GET /api/products?search=pollo");
    expect(message).toContain("[0] GET /api/rankings");
  });

  it("says so when nothing was installed", () => {
    expect(noMockMessage("GET", `${ORIGIN}/api/products`, [])).toContain(
      "(no mock was installed)",
    );
  });
});

describe("the handler", () => {
  it("answers 200 and application/json by default", async () => {
    const handler = createMockHandler([
      aMock({ method: "GET", matchUrl: "/api/products" }),
    ]);
    const { route, answer } = aRoute("GET", "/api/products");

    await handler.handle(route);

    expect(answer().status).toBe(200);
    expect(answer().headers["content-type"]).toBe("application/json");
    expect(answer().body).toBe(JSON.stringify({ ok: true }));
    handler.assertEveryRequestMatched();
  });

  it("answers application/problem+json as soon as the status is 400 or more", async () => {
    const handler = createMockHandler([
      aMock({
        method: "GET",
        matchUrl: "/api/products",
        status: () => Promise.resolve(404),
        buildResponseBody: () => Promise.resolve({ code: "product_not_found" }),
      }),
    ]);
    const { route, answer } = aRoute("GET", "/api/products");

    await handler.handle(route);

    expect(answer().status).toBe(404);
    expect(answer().headers["content-type"]).toBe("application/problem+json");
  });

  it("answers an empty body when the mock builds nothing, for a 204", async () => {
    const handler = createMockHandler([
      aMock({
        method: "DELETE",
        matchUrl: "/api/me/favorites/:productId",
        status: () => Promise.resolve(204),
        buildResponseBody: () => Promise.resolve(undefined),
      }),
    ]);
    const { route, answer } = aRoute("DELETE", "/api/me/favorites/prd-1");

    await handler.handle(route);

    expect(answer().status).toBe(204);
    expect(answer().body).toBe("");
  });

  it("merges the headers of the mock over the default one", async () => {
    const handler = createMockHandler([
      aMock({
        method: "GET",
        matchUrl: "/api/products",
        headers: { "Content-Type": "application/problem+json", "x-trace": "7" },
      }),
    ]);
    const { route, answer } = aRoute("GET", "/api/products");

    await handler.handle(route);

    expect(answer().headers["content-type"]).toBe("application/problem+json");
    expect(answer().headers["x-trace"]).toBe("7");
  });

  // The whole reason `buildResponseBody` is a function: the lookup answers `pending`
  // first and something else next.
  it("builds the body again on every request", async () => {
    let call = 0;
    const handler = createMockHandler([
      aMock({
        method: "GET",
        matchUrl: "/api/lookups/:lookupId",
        buildResponseBody: () => {
          call += 1;
          return Promise.resolve({
            status: call === 1 ? "pending" : "resolved",
          });
        },
      }),
    ]);

    const first = aRoute("GET", "/api/lookups/lkp-1");
    await handler.handle(first.route);
    const second = aRoute("GET", "/api/lookups/lkp-1");
    await handler.handle(second.route);

    expect(first.answer().body).toContain("pending");
    expect(second.answer().body).toContain("resolved");
  });

  it("asks the status again on every request too", async () => {
    let call = 0;
    const handler = createMockHandler([
      aMock({
        method: "POST",
        matchUrl: "/api/lookups",
        status: () => {
          call += 1;
          return Promise.resolve(call === 1 ? 500 : 201);
        },
      }),
    ]);

    const first = aRoute("POST", "/api/lookups");
    await handler.handle(first.route);
    const second = aRoute("POST", "/api/lookups");
    await handler.handle(second.route);

    expect(first.answer().status).toBe(500);
    expect(second.answer().status).toBe(201);
  });

  it("waits the delay before answering", async () => {
    const handler = createMockHandler([
      aMock({ method: "GET", matchUrl: "/api/products", delay: 30 }),
    ]);
    const { route, answer } = aRoute("GET", "/api/products");

    const started = Date.now();
    await handler.handle(route);

    expect(Date.now() - started).toBeGreaterThanOrEqual(25);
    expect(answer().status).toBe(200);
  });

  it("reports a request no mock answered, and answers it a Problem all the same", async () => {
    const handler = createMockHandler([
      aMock({ method: "GET", matchUrl: "/api/rankings" }),
    ]);
    const { route, answer } = aRoute("GET", "/api/products?search=pollo");

    await handler.handle(route);

    expect(answer().status).toBe(500);
    expect(answer().headers["content-type"]).toBe("application/problem+json");
    expect(() => {
      handler.assertEveryRequestMatched();
    }).toThrow(/GET \/api\/products\?search=pollo/);
    expect(handler.report().unmatched).toHaveLength(1);
  });

  it("refuses a body its own response schema rejects", async () => {
    const mock: SchemaAwareMock<unknown> = {
      method: "GET",
      matchUrl: "/api/products",
      buildResponseBody: () => Promise.resolve({ items: "not a list" }),
      responseSchema: z.object({ items: z.array(z.string()) }),
    };
    const handler = createMockHandler([mock]);
    const { route, answer } = aRoute("GET", "/api/products");

    await handler.handle(route);

    expect(answer().status).toBe(500);
    expect(() => {
      handler.assertEveryRequestMatched();
    }).toThrow(/response schema rejects/);
  });

  it("lets a body through when the schema accepts it", async () => {
    const mock: SchemaAwareMock<unknown> = {
      method: "GET",
      matchUrl: "/api/products",
      buildResponseBody: () => Promise.resolve({ items: ["pollo"] }),
      responseSchema: z.object({ items: z.array(z.string()) }),
    };
    const handler = createMockHandler([mock]);
    const { route } = aRoute("GET", "/api/products");

    await handler.handle(route);

    expect(() => {
      handler.assertEveryRequestMatched();
    }).not.toThrow();
  });

  it("skips the check when validation is off", async () => {
    const mock: SchemaAwareMock<unknown> = {
      method: "GET",
      matchUrl: "/api/products",
      buildResponseBody: () => Promise.resolve({ items: "not a list" }),
      responseSchema: z.object({ items: z.array(z.string()) }),
    };
    const handler = createMockHandler([mock], { validate: false });
    const { route, answer } = aRoute("GET", "/api/products");

    await handler.handle(route);

    expect(answer().status).toBe(200);
    expect(() => {
      handler.assertEveryRequestMatched();
    }).not.toThrow();
  });

  it("counts what answered and what never did", async () => {
    const used = aMock({ method: "GET", matchUrl: "/api/products" });
    const never = aMock({ method: "GET", matchUrl: "/api/rankings" });
    const handler = createMockHandler([used, never]);

    await handler.handle(aRoute("GET", "/api/products").route);
    await handler.handle(aRoute("GET", "/api/products").route);

    const report = handler.report();
    expect(report.used).toEqual([{ mock: used, index: 0, calls: 2 }]);
    expect(report.unused).toEqual([{ mock: never, index: 1, calls: 0 }]);
    expect(report.calls).toHaveLength(2);
  });
});
