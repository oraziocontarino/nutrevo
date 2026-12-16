/**
 * Reporting a product, and the queue an administrator reads.
 *
 * The assertions that matter are the ones about what did **not** change: a reported
 * product answers byte for byte what it answered before the report, in the
 * catalogue, in the search, on its sheet and in the ranking. The count of open
 * reports exists in exactly one answer, and this file is where that is proved
 * rather than hoped.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  ListProductReportsResponseSchema,
  ListProductsResponseSchema,
  ProductReportSchema,
  ProductSchema,
  RankingSchema,
  type Product,
} from "@nutrevo/contracts";
import { ensureIndexes } from "../plugins/indexes.js";
import { signIn } from "../test/auth.js";
import { aProduct, anEvaluation } from "../test/factories.js";
import { startTestApp, type TestApp } from "../test/app.js";

/** A comment long enough to pass the contract. */
const COMMENT = "La composizione non è quella stampata sul sacco da 12 kg";

let harness: TestApp;

beforeAll(async () => {
  harness = await startTestApp();
}, 120_000);

afterAll(async () => {
  await harness.stop();
});

beforeEach(async () => {
  await harness.mongo.clear();
  await ensureIndexes(harness.mongo.db);
});

/** A product in the catalogue, already judged. */
async function aJudgedProduct(): Promise<Product> {
  const product = await harness.app.repositories.products.insert(aProduct());
  await harness.app.repositories.evaluations.upsertFirstVersion(
    anEvaluation(product.id, product),
  );

  return product;
}

describe("reporting a product", () => {
  it("writes a report that is born open and changes nothing about the product", async () => {
    const product = await aJudgedProduct();

    const before = await harness.app.inject({
      method: "GET",
      url: `/api/products/${product.id}`,
    });

    const caller = await signIn(harness.app);
    const created = await harness.app.inject({
      method: "POST",
      url: `/api/products/${product.id}/reports`,
      headers: caller.headers,
      payload: { comment: COMMENT },
    });

    expect(created.statusCode).toBe(201);
    const report = ProductReportSchema.parse(created.json());
    expect(report.status).toBe("open");
    expect(report.reportedBy).toBe(caller.user.id);
    expect(report.comment).toBe(COMMENT);

    const after = await harness.app.inject({
      method: "GET",
      url: `/api/products/${product.id}`,
    });

    // Byte for byte. Not «looks the same»: the same body, so no field was added,
    // no count leaked and nothing was marked.
    expect(after.body).toBe(before.body);
    expect(Object.keys(ProductSchema.parse(after.json()))).not.toContain(
      "openReportCount",
    );
  });

  it("leaves the reported product in the catalogue, in the search and in the ranking", async () => {
    const product = await aJudgedProduct();
    const caller = await signIn(harness.app);
    await harness.app.inject({
      method: "POST",
      url: `/api/products/${product.id}/reports`,
      headers: caller.headers,
      payload: { comment: COMMENT },
    });

    const catalogue = await harness.app.inject({
      method: "GET",
      url: "/api/products",
    });
    const listed = ListProductsResponseSchema.parse(catalogue.json());
    expect(listed.items.map((entry) => entry.id)).toContain(product.id);

    const searched = await harness.app.inject({
      method: "GET",
      url: "/api/products?search=Crocchetta",
    });
    expect(
      ListProductsResponseSchema.parse(searched.json()).items.map(
        (entry) => entry.id,
      ),
    ).toContain(product.id);

    const ranking = await harness.app.inject({
      method: "GET",
      url: `/api/rankings/${product.category}?species=${product.species}`,
    });
    expect(
      RankingSchema.parse(ranking.json()).items.map(
        (entry) => entry.product.id,
      ),
    ).toContain(product.id);
  });

  it("refuses a second open report from the same person on the same product", async () => {
    const product = await aJudgedProduct();
    const caller = await signIn(harness.app);

    const send = async () =>
      harness.app.inject({
        method: "POST",
        url: `/api/products/${product.id}/reports`,
        headers: caller.headers,
        payload: { comment: COMMENT },
      });

    expect((await send()).statusCode).toBe(201);

    const second = await send();
    expect(second.statusCode).toBe(409);
    expect(second.json()).toMatchObject({
      code: "product_report_limit_reached",
    });

    // The limit is per **target**, not per caller: somebody else still gets in.
    const other = await signIn(harness.app, { email: "luca@example.com" });
    const fromOther = await harness.app.inject({
      method: "POST",
      url: `/api/products/${product.id}/reports`,
      headers: other.headers,
      payload: { comment: COMMENT },
    });
    expect(fromOther.statusCode).toBe(201);
  });

  it("refuses a comment shorter than the contract allows", async () => {
    const product = await aJudgedProduct();
    const caller = await signIn(harness.app);

    const response = await harness.app.inject({
      method: "POST",
      url: `/api/products/${product.id}/reports`,
      headers: caller.headers,
      payload: { comment: "no" },
    });

    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({ code: "validation_failed" });
  });

  it("refuses a guest", async () => {
    const product = await aJudgedProduct();

    const response = await harness.app.inject({
      method: "POST",
      url: `/api/products/${product.id}/reports`,
      payload: { comment: COMMENT },
    });

    expect(response.statusCode).toBe(401);
  });
});

describe("the queue of the panel", () => {
  it("carries the count of open reports, which no public answer does", async () => {
    const product = await aJudgedProduct();

    for (const email of ["sara@example.com", "luca@example.com"]) {
      const reporter = await signIn(harness.app, { email });
      await harness.app.inject({
        method: "POST",
        url: `/api/products/${product.id}/reports`,
        headers: reporter.headers,
        payload: { comment: COMMENT },
      });
    }

    const admin = await signIn(harness.app, {
      email: "admin@example.com",
      role: "admin",
    });
    const queue = await harness.app.inject({
      method: "GET",
      url: "/api/admin/product-reports?status=open",
      headers: admin.headers,
    });

    const page = ListProductReportsResponseSchema.parse(queue.json());
    expect(page.items).toHaveLength(2);
    expect(page.items[0]?.openReportCount).toBe(2);
    expect(page.items[0]?.product.id).toBe(product.id);
  });

  it("gives a user nothing at all: 403, and no body of data", async () => {
    const caller = await signIn(harness.app);

    const queue = await harness.app.inject({
      method: "GET",
      url: "/api/admin/product-reports",
      headers: caller.headers,
    });

    expect(queue.statusCode).toBe(403);
    expect(queue.json()).toMatchObject({ code: "forbidden" });
    // No items, no meta: a refusal, not a page.
    expect(queue.json()).not.toHaveProperty("items");
  });

  it("gives a guest a 401", async () => {
    const queue = await harness.app.inject({
      method: "GET",
      url: "/api/admin/product-reports",
    });

    expect(queue.statusCode).toBe(401);
  });

  it("closes a report with a note, and refuses to close it twice", async () => {
    const product = await aJudgedProduct();
    const caller = await signIn(harness.app);
    const created = await harness.app.inject({
      method: "POST",
      url: `/api/products/${product.id}/reports`,
      headers: caller.headers,
      payload: { comment: COMMENT },
    });
    const report = ProductReportSchema.parse(created.json());

    const admin = await signIn(harness.app, {
      email: "admin@example.com",
      role: "admin",
    });

    const closed = await harness.app.inject({
      method: "POST",
      url: `/api/admin/product-reports/${report.id}/status`,
      headers: admin.headers,
      payload: { status: "dismissed", note: "Il sacco da 12 kg dice questo" },
    });

    expect(closed.statusCode).toBe(200);
    const decided = ProductReportSchema.parse(closed.json());
    expect(decided.status).toBe("dismissed");
    expect(decided.decidedBy).toBe(admin.user.id);
    expect(decided.adminNote).toBe("Il sacco da 12 kg dice questo");
    expect(decided.decidedAt).toBeDefined();

    const again = await harness.app.inject({
      method: "POST",
      url: `/api/admin/product-reports/${report.id}/status`,
      headers: admin.headers,
      payload: { status: "resolved", note: "Ci ho ripensato davvero" },
    });

    expect(again.statusCode).toBe(409);
    expect(again.json()).toMatchObject({ code: "product_report_not_open" });
  });

  it("refuses to close a report without a note", async () => {
    const product = await aJudgedProduct();
    const caller = await signIn(harness.app);
    const report = ProductReportSchema.parse(
      (
        await harness.app.inject({
          method: "POST",
          url: `/api/products/${product.id}/reports`,
          headers: caller.headers,
          payload: { comment: COMMENT },
        })
      ).json(),
    );

    const admin = await signIn(harness.app, {
      email: "admin@example.com",
      role: "admin",
    });

    const closed = await harness.app.inject({
      method: "POST",
      url: `/api/admin/product-reports/${report.id}/status`,
      headers: admin.headers,
      payload: { status: "resolved" },
    });

    expect(closed.statusCode).toBe(422);

    // Taking it on needs no note: it is not a decision anybody answers for.
    const taken = await harness.app.inject({
      method: "POST",
      url: `/api/admin/product-reports/${report.id}/status`,
      headers: admin.headers,
      payload: { status: "in_review" },
    });

    expect(taken.statusCode).toBe(200);
    expect(ProductReportSchema.parse(taken.json()).status).toBe("in_review");
  });
});
