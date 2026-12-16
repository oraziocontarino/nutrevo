/**
 * The queue of reports: the filter it opens on, the filter it is given, and the
 * one transition that needs no note.
 *
 * And the thing this file exists to defend: **`openReportCount` never leaves the
 * panel.** It is the number that says eleven people complained about the same
 * bag, and on a public sheet it would be a pillory — three reports from a
 * competitor would sink an honest product. The contract serves it in one answer
 * only, and the last test here mounts what a product sheet mounts and proves
 * that nothing on that path ever asks for it.
 */
import { act, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  installFetch,
  json,
  renderHookWithStore,
  type RecordedRequest,
} from "../test/harness.js";
import { anEvaluation, aProduct } from "../test/fixtures.js";
import { useProduct } from "../products/useProduct.js";
import { useProductEvaluation } from "../evaluations/useProductEvaluation.js";
import { useAdminProductReportQueue } from "./useAdminProductReportQueue.js";

const PRODUCT_ID = "6710f2b1c8a4e2b9d1f0a3c2";
const REPORT_ID = "6710f2b1c8a4e2b9d1f0a4a1";

function aLine(overrides: { status?: string; openReportCount?: number } = {}) {
  return {
    report: {
      id: REPORT_ID,
      productId: PRODUCT_ID,
      reportedBy: "6710f2b1c8a4e2b9d1f0a5b1",
      comment: "La composizione non è quella stampata sul sacco da 12 kg",
      status: overrides.status ?? "open",
      createdAt: "2026-03-15T09:00:00.000Z",
    },
    product: aProduct(),
    openReportCount: overrides.openReportCount ?? 3,
  };
}

const onePage = {
  items: [aLine()],
  meta: { page: 1, pageSize: 20, total: 1 },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useAdminProductReportQueue", () => {
  it("opens on what nobody has read yet, not on everything", async () => {
    const calls = installFetch(() => json(onePage));

    const { result } = renderHookWithStore(() => useAdminProductReportQueue());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.status).toBe("open");
    expect(calls[0]?.search.get("status")).toBe("open");
    expect(result.current.items).toHaveLength(1);
    expect(result.current.isShowingOpen).toBe(true);
  });

  it("asks the server again when the filter changes, and knows a closed one", async () => {
    const calls = installFetch(() => json(onePage));

    const { result } = renderHookWithStore(() => useAdminProductReportQueue());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    act(() => {
      result.current.setStatus("dismissed");
    });

    await waitFor(() => {
      expect(
        calls.some((call) => call.search.get("status") === "dismissed"),
      ).toBe(true);
    });
    expect(result.current.isShowingOpen).toBe(false);
  });

  it("asks for every state when the filter is cleared", async () => {
    const calls = installFetch(() => json(onePage));

    const { result } = renderHookWithStore(() => useAdminProductReportQueue());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    act(() => {
      result.current.setStatus(undefined);
    });

    await waitFor(() => {
      expect(calls.some((call) => !call.search.has("status"))).toBe(true);
    });
    // «All of them» still waits for somebody: the open ones are in there.
    expect(result.current.isShowingOpen).toBe(true);
  });

  it("takes a report on without asking for a note", async () => {
    const written: RecordedRequest[] = [];

    installFetch((request) => {
      if (request.method === "POST") {
        written.push(request);
        return json({ ...aLine().report, status: "in_review" });
      }
      return json(onePage);
    });

    const { result } = renderHookWithStore(() => useAdminProductReportQueue());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    act(() => {
      result.current.take(REPORT_ID);
    });

    expect(result.current.pendingIds).toEqual([REPORT_ID]);

    await waitFor(() => {
      expect(written).toHaveLength(1);
    });
    expect(written[0]?.path).toBe(
      `/api/admin/product-reports/${REPORT_ID}/status`,
    );
    // The contract makes the note optional for exactly this transition, and
    // sending an empty one would be a note nobody wrote.
    expect(written[0]?.body).toEqual({ status: "in_review" });

    await waitFor(() => {
      expect(result.current.pendingIds).toEqual([]);
    });
  });

  it("offers the four states of the contract as the filter's values", () => {
    installFetch(() => json(onePage));
    const { result } = renderHookWithStore(() => useAdminProductReportQueue());

    expect([...result.current.statusOptions]).toEqual([
      "open",
      "in_review",
      "resolved",
      "dismissed",
    ]);
  });
});

describe("the count of reports stays inside the panel", () => {
  it("is never asked for by what a product sheet mounts", async () => {
    const calls = installFetch((request) => {
      if (request.path.endsWith("/evaluation")) {
        return json(anEvaluation());
      }
      return json(aProduct());
    });

    /*
     * What `ProductScreen` and its mobile twin mount for the public part of a
     * sheet. If a later wave ever wires the panel's queue into one of these
     * hooks, this turns red: no call on this path may reach
     * `/api/admin/product-reports`, which is the only answer that carries
     * `openReportCount`.
     */
    const { result } = renderHookWithStore(() => ({
      product: useProduct(PRODUCT_ID),
      evaluation: useProductEvaluation(PRODUCT_ID),
    }));

    await waitFor(() => {
      expect(result.current.product.isLoading).toBe(false);
      expect(result.current.evaluation.isLoading).toBe(false);
    });

    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) {
      expect(call.path).not.toContain("/admin/");
      expect(call.path).not.toContain("report");
    }

    // And nothing the sheet holds carries the number, whatever it asked for.
    const serialised = JSON.stringify({
      product: result.current.product.data,
      evaluation: result.current.evaluation.evaluation,
    });
    expect(serialised).not.toContain("openReportCount");
  });
});
