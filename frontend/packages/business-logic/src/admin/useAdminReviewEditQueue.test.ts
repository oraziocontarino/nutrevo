/**
 * The queue of proposals: only the pending ones, and the one decision that
 * needs no words.
 *
 * The panel is on two surfaces and there is no end-to-end run on the phone, so
 * what keeps web and mobile the same is that both mount this hook — and this
 * file is where its behaviour is nailed down.
 */
import { act, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  installFetch,
  json,
  renderHookWithStore,
  type RecordedRequest,
} from "../test/harness.js";
import { useAdminReviewEditQueue } from "./useAdminReviewEditQueue.js";

const REVIEW_EDIT_ID = "6710f2b1c8a4e2b9d1f0a6c1";

const aReviewEdit = {
  id: REVIEW_EDIT_ID,
  evaluationId: "6710f2b1c8a4e2b9d1f0a3c1",
  productId: "6710f2b1c8a4e2b9d1f0a3c2",
  status: "pending",
  proposedBy: "6710f2b1c8a4e2b9d1f0a5b1",
  rationale: "L'etichetta dichiara farina di pollo, non pollo fresco",
  changes: [
    { field: "criterionScore", criterion: "ingredientQuality", score: 64 },
  ],
  createdAt: "2026-03-15T09:00:00.000Z",
};

const onePage = {
  items: [aReviewEdit],
  meta: { page: 1, pageSize: 20, total: 1 },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useAdminReviewEditQueue", () => {
  it("asks for the pending proposals and nothing else", async () => {
    const calls = installFetch(() => json(onePage));

    const { result } = renderHookWithStore(() => useAdminReviewEditQueue());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    // A decided proposal belongs to the history of its evaluation, not here.
    expect(calls[0]?.search.get("status")).toBe("pending");
    expect(result.current.items).toHaveLength(1);
  });

  it("approves without asking for a word, and marks the row while it waits", async () => {
    const written: RecordedRequest[] = [];

    installFetch((request) => {
      if (request.method === "POST") {
        written.push(request);
        return json({ ...aReviewEdit, status: "approved" });
      }
      return json(onePage);
    });

    const { result } = renderHookWithStore(() => useAdminReviewEditQueue());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    act(() => {
      result.current.approve(REVIEW_EDIT_ID);
    });

    expect(result.current.pendingIds).toEqual([REVIEW_EDIT_ID]);

    await waitFor(() => {
      expect(written).toHaveLength(1);
    });
    expect(written[0]?.path).toBe(
      `/api/admin/review-edits/${REVIEW_EDIT_ID}/approve`,
    );
    // The contract asks for no body at all: approving is one gesture.
    expect(written[0]?.body).toBeUndefined();

    await waitFor(() => {
      expect(result.current.pendingIds).toEqual([]);
    });
  });

  /*
   * Rejecting is **not** here, and that is the decision this test guards: it
   * needs a reason, so it is a form of its own — `useReviewEditDecisionForm`,
   * exactly the way `useProductReportDecisionForm` sits next to the reports
   * queue. A `reject(id, reason)` put back on this hook would give the panel two
   * ways of closing a decision and the phone would copy the wrong one.
   */
  it("keeps the rejection out of the queue, where its form lives", () => {
    installFetch(() => json(onePage));
    const { result } = renderHookWithStore(() => useAdminReviewEditQueue());

    expect(result.current).not.toHaveProperty("reject");
  });
});
