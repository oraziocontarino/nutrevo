/**
 * The helper on its own: what it takes, and above all what it refuses to take. An
 * error that is not a validation problem has to come back `false`, or a form would
 * swallow a failure the middleware was supposed to show.
 */
import { describe, expect, it, vi } from "vitest";
import { applyValidationProblem } from "./applyValidationProblem.js";

interface Form extends Record<string, unknown> {
  rationale: string;
}

function validationProblem(issues: unknown): { status: number; data: unknown } {
  return {
    status: 422,
    data: {
      type: "https://nutrevo.local/problems/validation_failed",
      title: "Validation failed",
      status: 422,
      code: "validation_failed",
      issues,
    },
  };
}

describe("applyValidationProblem", () => {
  it("places one issue per field, keeping the dotted path", () => {
    const setError = vi.fn();

    const taken = applyValidationProblem<Form>(
      "submitReviewEdit",
      validationProblem([
        {
          path: "changes.0.rationale",
          code: "too_small",
          key: "string.tooShort",
          params: { minimum: 10 },
          debugMessage: "Too small: expected string to have >=10 characters",
        },
        {
          path: "rationale",
          code: "too_small",
          key: "string.required",
          params: { minimum: 1 },
          debugMessage: "Too small: expected string to have >=1 characters",
        },
      ]),
      setError,
    );

    expect(taken).toBe(true);
    // La chiave con il suo limite, non la frase: le parole le mette l'app.
    expect(setError).toHaveBeenNthCalledWith(1, "changes.0.rationale", {
      type: "too_small",
      message: "string.tooShort|minimum=10",
    });
    expect(setError).toHaveBeenNthCalledWith(2, "rationale", {
      type: "too_small",
      message: "string.required|minimum=1",
    });
  });

  it("puts an issue about the whole body on `root`", () => {
    const setError = vi.fn();

    applyValidationProblem<Form>(
      "createLookup",
      validationProblem([
        {
          path: "",
          code: "custom",
          key: "lookup.query.empty",
          params: {},
          debugMessage: "Give at least a search text or a barcode",
        },
      ]),
      setError,
    );

    expect(setError).toHaveBeenCalledWith("root", {
      type: "custom",
      message: "lookup.query.empty",
    });
  });

  it("leaves anything that is not a validation problem alone", () => {
    const setError = vi.fn();

    expect(
      applyValidationProblem<Form>(
        "submitReviewEdit",
        { status: 500, data: { code: "internal_error" } },
        setError,
      ),
    ).toBe(false);
    expect(
      applyValidationProblem<Form>(
        "submitReviewEdit",
        { status: "FETCH_ERROR", error: "offline" },
        setError,
      ),
    ).toBe(false);
    expect(setError).not.toHaveBeenCalled();
  });

  it("refuses a 422 whose body is not the one the contract promises", () => {
    const setError = vi.fn();

    expect(
      applyValidationProblem<Form>(
        "submitReviewEdit",
        { status: 422, data: { issues: [{ nope: true }] } },
        setError,
      ),
    ).toBe(false);
    expect(setError).not.toHaveBeenCalled();
  });
});
