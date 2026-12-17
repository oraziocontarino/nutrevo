/**
 * The report form: the two outcomes, and the `422` that has to land under the
 * field instead of in a banner.
 */
import { act, waitFor } from "@testing-library/react";
import { useController } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  installFetch,
  json,
  problem,
  renderHookWithStore,
} from "../test/harness.js";
import { useProductReportForm } from "./useProductReportForm.js";

const PRODUCT_ID = "6710f2b1c8a4e2b9d1f0a3c2";

const A_COMMENT = "La composizione non è quella stampata sul sacco da 12 kg";

afterEach(() => {
  vi.unstubAllGlobals();
});

/**
 * The hook with its one field bound, the way the dialog binds it: the test
 * fills the form the way a person does, through `onChange`, instead of writing
 * into react-hook-form's internals.
 */
function mountFilled() {
  return renderHookWithStore(() => {
    const form = useProductReportForm(PRODUCT_ID);
    const comment = useController({ control: form.control, name: "comment" });
    return { form, comment };
  });
}

async function submit(
  result: { current: ReturnType<typeof mountFilled>["result"]["current"] },
  comment: string,
): Promise<void> {
  await act(async () => {
    result.current.comment.field.onChange(comment);
  });
  await act(async () => {
    await result.current.form.onSubmit();
  });
}

describe("useProductReportForm", () => {
  it("sends the comment and reports that it arrived", async () => {
    const calls = installFetch(() =>
      json(
        {
          id: "6710f2b1c8a4e2b9d1f0a4a1",
          productId: PRODUCT_ID,
          reportedBy: "6710f2b1c8a4e2b9d1f0a5b1",
          comment: A_COMMENT,
          status: "open",
          createdAt: "2026-03-15T09:00:00.000Z",
        },
        201,
      ),
    );

    const { result } = mountFilled();
    expect(result.current.form.outcome).toBe("idle");

    await submit(result, A_COMMENT);

    await waitFor(() => {
      expect(result.current.form.outcome).toBe("sent");
    });
    expect(calls[0]?.path).toBe(`/api/products/${PRODUCT_ID}/reports`);
    expect(calls[0]?.body).toEqual({ comment: A_COMMENT });
  });

  it("says «already reported» on a 409 instead of letting it become a failure", async () => {
    installFetch(() => problem(409, "product_report_limit_reached"));

    const { result } = mountFilled();

    await submit(result, A_COMMENT);

    await waitFor(() => {
      expect(result.current.form.outcome).toBe("alreadyReported");
    });
  });

  it("puts a refused comment under the comment field", async () => {
    installFetch(() =>
      problem(422, "validation_failed", {
        issues: [
          {
            path: "comment",
            code: "too_small",
            key: "string.tooShort",
            params: { minimum: 10 },
            debugMessage: "Too small: expected string to have >=10 characters",
          },
        ],
      }),
    );

    const { result } = mountFilled();

    await submit(result, A_COMMENT);

    await waitFor(() => {
      // La chiave con il suo limite, impacchettata: la frase la mette l'app.
      expect(result.current.form.formState.errors.comment?.message).toBe(
        "string.tooShort|minimum=10",
      );
    });
    // A refused report is not a sent one, and not an «already reported» one.
    expect(result.current.form.outcome).toBe("idle");
  });

  it("goes back to empty so a dialog opened twice is not a receipt", async () => {
    installFetch(() => problem(409, "product_report_limit_reached"));

    const { result } = mountFilled();

    await submit(result, A_COMMENT);
    await waitFor(() => {
      expect(result.current.form.outcome).toBe("alreadyReported");
    });

    act(() => {
      result.current.form.restart();
    });
    expect(result.current.form.outcome).toBe("idle");
  });
});
