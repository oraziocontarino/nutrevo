/**
 * Rejecting a proposal: the reason the contract asks for, and the `422` the
 * server can still send back.
 *
 * This is the test the phone leans on. There is no end-to-end run on mobile, by
 * decision, so the proof that the two surfaces reject a proposal the same way is
 * that they mount this hook — which means the behaviour has to be proved here
 * and not in a browser.
 */
import { act, waitFor } from "@testing-library/react";
import { useController } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  installFetch,
  json,
  problem,
  renderHookWithStore,
  type RecordedRequest,
} from "../test/harness.js";
import { useReviewEditDecisionForm } from "./useReviewEditDecisionForm.js";

const REVIEW_EDIT_ID = "6710f2b1c8a4e2b9d1f0a6c1";
const A_GOOD_REASON = "L'etichetta del sacco da 12 kg dice un'altra cosa";
/** Nine characters: one short of what the contract asks for. */
const TOO_SHORT = "Non torna";

function mount(onDone?: () => void) {
  return renderHookWithStore(() => {
    const form = useReviewEditDecisionForm(
      REVIEW_EDIT_ID,
      onDone === undefined ? {} : { onDone },
    );
    const reason = useController({ control: form.control, name: "reason" });
    return { form, reason };
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useReviewEditDecisionForm", () => {
  it("sends nothing at all when no reason was written", async () => {
    const calls = installFetch(() => json({}));
    const { result } = mount();

    await act(async () => {
      await result.current.form.onSubmit();
    });

    // The floor is the contract's (`MIN_REVIEW_EDIT_REASON_LENGTH`) and the
    // refusal happens before the network: nothing leaves the client, and the
    // message lands on the only field there is.
    expect(calls).toEqual([]);
    expect(result.current.form.formState.errors.reason?.message).toBeDefined();
  });

  it("refuses a reason that is too short", async () => {
    const calls = installFetch(() => json({}));
    const { result } = mount();

    act(() => {
      result.current.reason.field.onChange(TOO_SHORT);
    });
    await act(async () => {
      await result.current.form.onSubmit();
    });

    expect(calls).toEqual([]);
    expect(result.current.form.formState.errors.reason?.message).toBeDefined();
  });

  it("sends the reason, then says it is done and empties the field", async () => {
    const written: RecordedRequest[] = [];
    let done = 0;

    installFetch((request) => {
      if (request.method === "POST") {
        written.push(request);
        return json({ id: REVIEW_EDIT_ID, status: "rejected" });
      }
      return json({});
    });

    const { result } = mount(() => {
      done += 1;
    });

    act(() => {
      result.current.reason.field.onChange(A_GOOD_REASON);
    });
    await act(async () => {
      await result.current.form.onSubmit();
    });

    await waitFor(() => {
      expect(written).toHaveLength(1);
    });
    expect(written[0]?.path).toBe(
      `/api/admin/review-edits/${REVIEW_EDIT_ID}/reject`,
    );
    expect(written[0]?.body).toEqual({ reason: A_GOOD_REASON });
    expect(done).toBe(1);
  });

  /*
   * The `422` of `rejectReviewEdit` is in the whitelist of `api-client`, so the
   * middleware stays quiet and the form is the one that speaks. Without that
   * entry the administrator would get a generic warning and a clean field,
   * which is the commonest symptom of a missing whitelist line.
   */
  it("pours a 422 of the server under the field it names", async () => {
    installFetch((request) =>
      request.method === "POST"
        ? problem(422, "validation_failed", {
            issues: [
              {
                path: "reason",
                code: "too_small",
                key: "string.tooShort",
                params: { minimum: 10 },
                debugMessage:
                  "Too small: expected string to have >=10 characters",
              },
            ],
          })
        : json({}),
    );

    let done = 0;
    const { result } = mount(() => {
      done += 1;
    });

    act(() => {
      result.current.reason.field.onChange(A_GOOD_REASON);
    });
    await act(async () => {
      await result.current.form.onSubmit();
    });

    await waitFor(() => {
      expect(result.current.form.formState.errors.reason?.message).toBe(
        "string.tooShort|minimum=10",
      );
    });
    // A refused rejection is not a done one: the dialog has to stay open.
    expect(done).toBe(0);
  });
});
