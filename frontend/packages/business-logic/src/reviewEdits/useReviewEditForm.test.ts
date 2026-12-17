/**
 * A `422` has to land under the field it is about, nested path and all — otherwise
 * the user reads «something is wrong» next to a form where everything looks fine.
 */
import { act, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { SubmitReviewEditRequest } from "@nutrevo/contracts";
import {
  installFetch,
  json,
  problem,
  renderHookWithStore,
} from "../test/harness.js";
import { useReviewEditForm } from "./useReviewEditForm.js";

const EVALUATION_ID = "6710f2b1c8a4e2b9d1f0a3c1";

/** A proposal the client's own schema is happy with, so the server gets to answer. */
const aValidProposal: SubmitReviewEditRequest = {
  rationale: "The label lists chicken meal, not fresh chicken",
  changes: [
    { field: "rationale", rationale: "Chicken meal, not fresh chicken" },
  ],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

/**
 * The message react-hook-form put at a dotted path. Walked by hand because the typed
 * accessor cannot narrow a discriminated union inside an array, and the path is the
 * whole point of the test.
 */
function messageAt(errors: unknown, path: string): string | undefined {
  let node: unknown = errors;
  for (const step of path.split(".")) {
    if (typeof node !== "object" || node === null) {
      return undefined;
    }
    node = Object.getOwnPropertyDescriptor(node, step)?.value;
  }
  if (typeof node !== "object" || node === null) {
    return undefined;
  }
  const message = Object.getOwnPropertyDescriptor(node, "message")?.value;
  return typeof message === "string" ? message : undefined;
}

describe("useReviewEditForm", () => {
  it("pours a 422 onto the nested field its `path` names", async () => {
    installFetch(() =>
      problem(422, "validation_failed", {
        issues: [
          {
            path: "changes.0.rationale",
            code: "too_small",
            key: "string.tooShort",
            params: { minimum: 10 },
            debugMessage: "Too small: expected string to have >=10 characters",
          },
        ],
      }),
    );

    const { result } = renderHookWithStore(() =>
      useReviewEditForm(EVALUATION_ID),
    );

    act(() => {
      result.current.reset(aValidProposal);
    });

    await act(async () => {
      await result.current.onSubmit();
    });

    await waitFor(() => {
      expect(
        messageAt(result.current.formState.errors, "changes.0.rationale"),
      ).toBe("string.tooShort|minimum=10");
    });
    // And nowhere else: the banner is not what the user needed.
    expect(result.current.formState.errors.rationale).toBeUndefined();
  });

  it("sends the proposal and clears the form when it is accepted", async () => {
    const calls = installFetch(() =>
      json({ id: "6710f2b1c8a4e2b9d1f0a3e1" }, 201),
    );
    const onDone = vi.fn();

    const { result } = renderHookWithStore(() =>
      useReviewEditForm(EVALUATION_ID, { onDone }),
    );

    act(() => {
      result.current.reset(aValidProposal);
    });

    await act(async () => {
      await result.current.onSubmit();
    });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.path).toBe(`/api/evaluations/${EVALUATION_ID}/edits`);
    expect(calls[0]?.body).toEqual(aValidProposal);
    await waitFor(() => {
      expect(onDone).toHaveBeenCalledTimes(1);
    });
  });

  it("does not call the server when the client's own schema refuses", async () => {
    const calls = installFetch(() => json({}, 201));

    const { result } = renderHookWithStore(() =>
      useReviewEditForm(EVALUATION_ID),
    );

    // The defaults: an empty reason and no change at all.
    await act(async () => {
      await result.current.onSubmit();
    });

    expect(calls).toHaveLength(0);
    expect(result.current.formState.errors.rationale).toBeDefined();
  });
});
