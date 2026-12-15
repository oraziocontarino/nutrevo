/**
 * Proposals and decisions: what a proposal does not touch, what an approval creates,
 * and what the public list is not allowed to show.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  CRITERION_LABEL_KEYS_BY_LEVEL,
  EvaluationSchema,
  ListDecidedReviewEditsResponseSchema,
  ListReviewEditsResponseSchema,
  ProblemSchema,
  ReviewEditSchema,
  toGrade,
  type Product,
  type SubmitReviewEditRequest,
} from "@nutrevo/contracts";
import { ensureIndexes } from "../plugins/indexes.js";
import { aProduct, anEvaluation } from "../test/factories.js";
import { signIn } from "../test/auth.js";
import { startTestApp, type TestApp } from "../test/app.js";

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

/** A product with the evaluation in force, which is what a proposal is about. */
async function published(): Promise<{
  product: Product;
  evaluationId: string;
}> {
  const product = await harness.app.repositories.products.insert(aProduct());
  const evaluation = await harness.app.repositories.evaluations.insert(
    anEvaluation(product.id, product),
  );

  return { product, evaluationId: evaluation.id };
}

/** A proposal that rewrites the reasoning. */
const RATIONALE_EDIT: SubmitReviewEditRequest = {
  rationale: "L'etichetta dichiara farina di pollo, non pollo fresco",
  changes: [
    { field: "rationale", rationale: "Riscritta a mano da un revisore." },
  ],
};

describe("submitReviewEdit", () => {
  it("writes a pending proposal and does not touch the published evaluation", async () => {
    const caller = await signIn(harness.app);
    const { product, evaluationId } = await published();
    const before =
      await harness.app.repositories.evaluations.byId(evaluationId);

    const response = await harness.app.inject({
      method: "POST",
      url: `/api/evaluations/${evaluationId}/edits`,
      headers: caller.headers,
      payload: RATIONALE_EDIT,
    });

    expect(response.statusCode).toBe(201);
    const edit = ReviewEditSchema.parse(response.json());
    expect(edit.status).toBe("pending");
    expect(edit.productId).toBe(product.id);
    expect(edit.proposedBy).toBe(caller.user.id);

    // Byte for byte what it was: a proposal asks, it does not write.
    const after = await harness.app.repositories.evaluations.byId(evaluationId);
    expect(after).toStrictEqual(before);
    expect(await harness.app.repositories.evaluations.count()).toBe(1);
  });

  it("answers evaluation_not_found for an evaluation nobody stored", async () => {
    const caller = await signIn(harness.app);

    const response = await harness.app.inject({
      method: "POST",
      url: "/api/evaluations/6710f2b1c8a4e2b9d1f0a3c7/edits",
      headers: caller.headers,
      payload: RATIONALE_EDIT,
    });

    expect(response.statusCode).toBe(404);
    expect(ProblemSchema.parse(response.json()).code).toBe(
      "evaluation_not_found",
    );
  });

  it("refuses a caller with no token", async () => {
    const { evaluationId } = await published();

    const response = await harness.app.inject({
      method: "POST",
      url: `/api/evaluations/${evaluationId}/edits`,
      payload: RATIONALE_EDIT,
    });

    expect(response.statusCode).toBe(401);
  });
});

describe("listEvaluationReviewEdits", () => {
  it("is open, and never shows a pending proposal", async () => {
    const caller = await signIn(harness.app);
    const { evaluationId } = await published();

    await harness.app.inject({
      method: "POST",
      url: `/api/evaluations/${evaluationId}/edits`,
      headers: caller.headers,
      payload: RATIONALE_EDIT,
    });

    // No token at all: the list belongs to the evaluation, which is public.
    const response = await harness.app.inject({
      method: "GET",
      url: `/api/evaluations/${evaluationId}/edits`,
    });

    expect(response.statusCode).toBe(200);
    const page = ListDecidedReviewEditsResponseSchema.parse(response.json());

    // The proposal exists and is pending, so the public list is empty — and the
    // count says so too, which is what proves the filter is in the query and not
    // in something that trimmed the page afterwards.
    expect(page.items).toStrictEqual([]);
    expect(page.meta.total).toBe(0);
    expect(await harness.app.repositories.reviewEdits.count()).toBe(1);
  });

  it("shows a proposal once it has been decided, with its outcome", async () => {
    const caller = await signIn(harness.app);
    const admin = await signIn(harness.app, {
      email: "admin@example.com",
      role: "admin",
    });
    const { evaluationId } = await published();

    const created = await harness.app.inject({
      method: "POST",
      url: `/api/evaluations/${evaluationId}/edits`,
      headers: caller.headers,
      payload: RATIONALE_EDIT,
    });
    const edit = ReviewEditSchema.parse(created.json());

    await harness.app.inject({
      method: "POST",
      url: `/api/admin/review-edits/${edit.id}/reject`,
      headers: admin.headers,
      payload: { reason: "L'etichetta del formato da 12 kg dice altro" },
    });

    const response = await harness.app.inject({
      method: "GET",
      url: `/api/evaluations/${evaluationId}/edits`,
    });

    const page = ListDecidedReviewEditsResponseSchema.parse(response.json());
    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.status).toBe("rejected");
    expect(page.items[0]?.rejectionReason).not.toBe("");
  });
});

describe("the admin queue", () => {
  it("refuses a user who is not an administrator", async () => {
    const caller = await signIn(harness.app);

    const response = await harness.app.inject({
      method: "GET",
      url: "/api/admin/review-edits",
      headers: caller.headers,
    });

    expect(response.statusCode).toBe(403);
    expect(ProblemSchema.parse(response.json()).code).toBe("forbidden");
  });

  it("serves the pending ones to an administrator", async () => {
    const caller = await signIn(harness.app);
    const admin = await signIn(harness.app, {
      email: "admin@example.com",
      role: "admin",
    });
    const { evaluationId } = await published();

    await harness.app.inject({
      method: "POST",
      url: `/api/evaluations/${evaluationId}/edits`,
      headers: caller.headers,
      payload: RATIONALE_EDIT,
    });

    const response = await harness.app.inject({
      method: "GET",
      url: "/api/admin/review-edits?status=pending",
      headers: admin.headers,
    });

    expect(response.statusCode).toBe(200);
    const page = ListReviewEditsResponseSchema.parse(response.json());
    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.status).toBe("pending");
  });
});

describe("approveReviewEdit", () => {
  /** A signed in user, an administrator, a published product and a proposal. */
  async function proposal(body: SubmitReviewEditRequest = RATIONALE_EDIT) {
    const caller = await signIn(harness.app);
    const admin = await signIn(harness.app, {
      email: "admin@example.com",
      role: "admin",
    });
    const { product, evaluationId } = await published();

    const created = await harness.app.inject({
      method: "POST",
      url: `/api/evaluations/${evaluationId}/edits`,
      headers: caller.headers,
      payload: body,
    });

    return {
      admin,
      product,
      evaluationId,
      edit: ReviewEditSchema.parse(created.json()),
    };
  }

  it("creates a new version and leaves the previous one where it was", async () => {
    const { admin, product, evaluationId, edit } = await proposal();
    const before =
      await harness.app.repositories.evaluations.byId(evaluationId);

    const response = await harness.app.inject({
      method: "POST",
      url: `/api/admin/review-edits/${edit.id}/approve`,
      headers: admin.headers,
    });

    expect(response.statusCode).toBe(200);
    const decided = ReviewEditSchema.parse(response.json());
    expect(decided.status).toBe("approved");
    expect(decided.decidedBy).toBe(admin.user.id);
    expect(decided.resultingEvaluationId).toBeDefined();

    // Two rows, not one rewritten: nothing is ever deleted.
    expect(await harness.app.repositories.evaluations.count()).toBe(2);

    const next = await harness.app.repositories.evaluations.byId(
      decided.resultingEvaluationId ?? "",
    );
    expect(next?.version).toBe((before?.version ?? 0) + 1);
    expect(next?.supersedes).toBe(evaluationId);
    expect(next?.rationale).toBe("Riscritta a mano da un revisore.");
    expect(next?.rationaleSource).toBe("human");

    const old = await harness.app.repositories.evaluations.byId(evaluationId);
    expect(old, "the previous version was removed").not.toBeNull();
    expect(old?.version).toBe(before?.version);
    expect(old?.overallScore).toBe(before?.overallScore);
    expect(old?.rationale).toBe(before?.rationale);
    expect(old?.supersededBy).toBe(next?.id);

    // And the version in force is the new one.
    const current = await harness.app.inject({
      method: "GET",
      url: `/api/products/${product.id}/evaluation`,
    });
    expect(EvaluationSchema.parse(current.json()).id).toBe(next?.id);
  });

  it("re-scores with the engine when the proposal corrects the recipe", async () => {
    const { admin, product, edit } = await proposal({
      rationale: "La ricetta sull'etichetta è un'altra",
      changes: [
        {
          field: "recipe",
          recipe: {
            ingredients: [
              {
                name: "Carni e derivati",
                position: 1,
                category: "animal_by_product",
                isNamedSource: false,
              },
              {
                name: "Mais",
                position: 2,
                category: "refined_grain",
                isNamedSource: false,
              },
            ],
            declaredPercentageCoverage: 0,
          },
        },
      ],
    });

    const before = await harness.app.repositories.evaluations.currentForProduct(
      product.id,
    );

    const response = await harness.app.inject({
      method: "POST",
      url: `/api/admin/review-edits/${edit.id}/approve`,
      headers: admin.headers,
    });
    expect(response.statusCode).toBe(200);

    const after = await harness.app.repositories.evaluations.currentForProduct(
      product.id,
    );

    // A worse recipe scores worse, and the number came out of the engine: this
    // file never writes one.
    expect(after?.overallScore).toBeLessThan(before?.overallScore ?? 100);
    expect(after?.criteria).toHaveLength(7);

    // The product carries the corrected composition, so sheet and judgement agree.
    const corrected = await harness.app.repositories.products.byId(product.id);
    expect(corrected?.recipe.ingredients).toHaveLength(2);
  });

  it("moves level, label, overall score and grade with the corrected number", async () => {
    // The contradiction this test exists to stop: a criterion approved with a red
    // score still showing the green dot and the old label of the engine's reading.
    const caller = await signIn(harness.app);
    const admin = await signIn(harness.app, {
      email: "admin@example.com",
      role: "admin",
    });
    const { product, evaluationId } = await published();

    const before =
      await harness.app.repositories.evaluations.byId(evaluationId);
    const target = before?.criteria.find((entry) => entry.level !== "bad");
    if (before === null || target === undefined) {
      throw new Error("the published evaluation has no criterion to lower");
    }

    const created = await harness.app.inject({
      method: "POST",
      url: `/api/evaluations/${evaluationId}/edits`,
      headers: caller.headers,
      payload: {
        rationale: "Questo criterio è giudicato troppo generosamente",
        changes: [
          { field: "criterionScore", criterion: target.criterion, score: 5 },
        ],
      },
    });
    const edit = ReviewEditSchema.parse(created.json());

    const response = await harness.app.inject({
      method: "POST",
      url: `/api/admin/review-edits/${edit.id}/approve`,
      headers: admin.headers,
    });
    expect(response.statusCode).toBe(200);

    const after = await harness.app.repositories.evaluations.currentForProduct(
      product.id,
    );
    const corrected = after?.criteria.find(
      (entry) => entry.criterion === target.criterion,
    );

    expect(corrected?.score).toBe(5);
    expect(corrected?.level).toBe("bad");
    expect(corrected?.labelKey).toBe(
      CRITERION_LABEL_KEYS_BY_LEVEL[target.criterion].bad,
    );
    expect(corrected?.labelKey).not.toBe(target.labelKey);

    // And the total follows, with the letter the shared domain gives it.
    expect(after?.overallScore).toBeLessThan(before.overallScore);
    expect(after?.grade).toBe(toGrade(after?.overallScore ?? 0));

    // The version that was in force is untouched, dot and label included.
    const old = await harness.app.repositories.evaluations.byId(evaluationId);
    expect(old?.version).toBe(before.version);
    expect(old?.overallScore).toBe(before.overallScore);
    expect(
      old?.criteria.find((entry) => entry.criterion === target.criterion)
        ?.level,
    ).toBe(target.level);
  });

  it("answers review_edit_not_pending the second time", async () => {
    const { admin, edit } = await proposal();

    const first = await harness.app.inject({
      method: "POST",
      url: `/api/admin/review-edits/${edit.id}/approve`,
      headers: admin.headers,
    });
    expect(first.statusCode).toBe(200);

    const second = await harness.app.inject({
      method: "POST",
      url: `/api/admin/review-edits/${edit.id}/approve`,
      headers: admin.headers,
    });

    expect(second.statusCode).toBe(409);
    expect(ProblemSchema.parse(second.json()).code).toBe(
      "review_edit_not_pending",
    );
  });

  it("answers review_edit_not_found for a proposal nobody stored", async () => {
    const admin = await signIn(harness.app, {
      email: "admin@example.com",
      role: "admin",
    });

    const response = await harness.app.inject({
      method: "POST",
      url: "/api/admin/review-edits/6710f2b1c8a4e2b9d1f0a3c7/approve",
      headers: admin.headers,
    });

    expect(response.statusCode).toBe(404);
    expect(ProblemSchema.parse(response.json()).code).toBe(
      "review_edit_not_found",
    );
  });
});

describe("rejectReviewEdit", () => {
  it("marks the proposal rejected and creates no version", async () => {
    const caller = await signIn(harness.app);
    const admin = await signIn(harness.app, {
      email: "admin@example.com",
      role: "admin",
    });
    const { evaluationId } = await published();

    const created = await harness.app.inject({
      method: "POST",
      url: `/api/evaluations/${evaluationId}/edits`,
      headers: caller.headers,
      payload: RATIONALE_EDIT,
    });
    const edit = ReviewEditSchema.parse(created.json());

    const response = await harness.app.inject({
      method: "POST",
      url: `/api/admin/review-edits/${edit.id}/reject`,
      headers: admin.headers,
      payload: { reason: "L'etichetta del formato da 12 kg dice altro" },
    });

    expect(response.statusCode).toBe(200);
    const decided = ReviewEditSchema.parse(response.json());
    expect(decided.status).toBe("rejected");
    expect(decided.resultingEvaluationId).toBeUndefined();

    // A rejection is a status, not a disappearance.
    expect(await harness.app.repositories.reviewEdits.count()).toBe(1);
    expect(await harness.app.repositories.evaluations.count()).toBe(1);
  });
});
