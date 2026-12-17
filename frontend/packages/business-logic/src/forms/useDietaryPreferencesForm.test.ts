/**
 * The form starts from what the server holds, sends what the contract accepts, and
 * puts a refused `422` under the field it is about.
 */
import { act, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  installFetch,
  json,
  problem,
  renderHookWithStore,
} from "../test/harness.js";
import { useDietaryPreferencesForm } from "./useDietaryPreferencesForm.js";

const stored = {
  species: "dog",
  avoidIngredientCategories: ["grain"],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useDietaryPreferencesForm", () => {
  it("starts from the current preferences and saves them", async () => {
    const calls = installFetch((request) =>
      request.method === "PUT" ? json(stored) : json(stored),
    );

    const { result } = renderHookWithStore(() => useDietaryPreferencesForm());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    await act(async () => {
      await result.current.onSubmit();
    });

    await waitFor(() => {
      expect(
        calls.some(
          (call) =>
            call.method === "PUT" && call.path === "/api/me/preferences",
        ),
      ).toBe(true);
    });

    const put = calls.find((call) => call.method === "PUT");
    // The values the server gave are the values the form sends back, not the empty
    // defaults: the `reset` that fills the fields happened before the submit.
    expect(put?.body).toEqual(stored);
  });

  it("puts a 422 under the field the server named", async () => {
    installFetch((request) =>
      request.method === "PUT"
        ? problem(422, "validation_failed", {
            issues: [
              {
                path: "avoidIngredientCategories",
                code: "too_big",
                key: "array.tooMany",
                params: { maximum: 3 },
                debugMessage: "Too big: expected array to have <=3 items",
              },
            ],
          })
        : json(stored),
    );

    const { result } = renderHookWithStore(() => useDietaryPreferencesForm());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    await act(async () => {
      await result.current.onSubmit();
    });

    await waitFor(() => {
      expect(
        result.current.formState.errors.avoidIngredientCategories?.message,
      ).toBe("array.tooMany|maximum=3");
    });
  });
});
