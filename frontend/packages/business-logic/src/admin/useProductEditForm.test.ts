/**
 * The form that corrects a product, and the one thing it must never get wrong.
 *
 * **The preview has to move while the recipe is edited.** It is the whole reason
 * the screen exists: an administrator who changes an ingredient has to see that
 * they are changing a judgement *before* saving. The first test mounts the
 * recipe through `useFieldArray`, exactly as both screens do, and edits a line.
 *
 * That test is not hypothetical. The hook first read the draft with `watch`,
 * which does not re-render for a change made inside a field array it does not
 * itself render: the inputs held the new recipe, «Salva» stayed disabled and
 * the preview kept showing the grade of the product as it was loaded. The fix
 * is `useWatch`, and this is the test that would have caught it.
 */
import { act, waitFor } from "@testing-library/react";
import { useController, useFieldArray } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  installFetch,
  json,
  renderHookWithStore,
  type RecordedRequest,
} from "../test/harness.js";
import { anEvaluation, aProduct } from "../test/fixtures.js";
import { useProductEditForm } from "./useProductEditForm.js";

const PRODUCT_ID = "6710f2b1c8a4e2b9d1f0a3c2";
const A_REASON = "La composizione è quella stampata sul sacco da 12 kg";

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The hook with the recipe mounted the way both screens mount it. */
function mountForm() {
  return renderHookWithStore(() => {
    const form = useProductEditForm(PRODUCT_ID);
    const recipe = useFieldArray({
      control: form.control,
      name: "changes.recipe.ingredients",
    });
    const reason = useController({ control: form.control, name: "reason" });
    return { form, recipe, reason };
  });
}

describe("useProductEditForm", () => {
  it("says nothing has changed on a product just loaded", async () => {
    installFetch(() => json(aProduct()));

    const { result } = mountForm();

    await waitFor(() => {
      expect(result.current.form.isLoading).toBe(false);
    });
    await waitFor(() => {
      expect(result.current.recipe.fields).toHaveLength(3);
    });

    expect(result.current.form.isChanged).toBe(false);
    expect(result.current.form.preview?.isChanged).toBe(false);
  });

  it("moves the preview the moment an ingredient is renamed", async () => {
    installFetch(() => json(aProduct()));

    const { result } = mountForm();

    await waitFor(() => {
      expect(result.current.recipe.fields).toHaveLength(3);
    });

    const before = result.current.form.preview?.after.overallScore;
    expect(before).toBeDefined();

    // «Carne fresca di pollo» becomes a grain: the engine judges the family,
    // and the family is derived from the name, not typed by anybody.
    act(() => {
      // Exactly what the screens produce: the Controller binds `.name`, so
      // only the name changes and `category` is left behind at `named_meat`.
      // Putting the recipe back in order is the hook's job, not the screen's.
      result.current.recipe.update(0, {
        name: "Mais",
        position: 1,
        percentage: 32,
        category: "named_meat",
        isNamedSource: true,
      });
    });

    await waitFor(() => {
      expect(result.current.form.isChanged).toBe(true);
    });
    expect(result.current.form.preview?.after.overallScore).not.toBe(before);
    expect(result.current.form.preview?.isChanged).toBe(true);
    // The grade before is still the product's own: only the right side moved.
    expect(result.current.form.preview?.before.overallScore).toBe(before);
  });

  it("sends only the field that changed, with its reason", async () => {
    const written: RecordedRequest[] = [];

    installFetch((request) => {
      if (request.method === "PATCH") {
        written.push(request);
        return json({
          product: aProduct(),
          evaluation: anEvaluation(),
          change: {
            id: "6710f2b1c8a4e2b9d1f0a6c2",
            productId: PRODUCT_ID,
            action: "updated",
            actorId: "6710f2b1c8a4e2b9d1f0a5b9",
            reason: A_REASON,
            createdAt: "2026-03-15T11:30:00.000Z",
          },
        });
      }
      return json(aProduct());
    });

    const { result } = mountForm();

    await waitFor(() => {
      expect(result.current.recipe.fields).toHaveLength(3);
    });

    act(() => {
      // Exactly what the screens produce: the Controller binds `.name`, so
      // only the name changes and `category` is left behind at `named_meat`.
      // Putting the recipe back in order is the hook's job, not the screen's.
      result.current.recipe.update(0, {
        name: "Mais",
        position: 1,
        percentage: 32,
        category: "named_meat",
        isNamedSource: true,
      });
      result.current.reason.field.onChange(A_REASON);
    });

    await act(async () => {
      await result.current.form.onSubmit();
    });

    await waitFor(() => {
      expect(written).toHaveLength(1);
    });

    const body = written[0]?.body as {
      reason: string;
      changes: Record<string, unknown>;
    };
    expect(body.reason).toBe(A_REASON);
    // Nine editable fields, one of them touched: «change nothing» is not an
    // edit, and sending the eight untouched ones would empty that rule.
    expect(Object.keys(body.changes)).toEqual(["recipe"]);
  });

  it("sends nothing at all when nothing changed", async () => {
    const written: RecordedRequest[] = [];

    installFetch((request) => {
      if (request.method === "PATCH") {
        written.push(request);
      }
      return json(aProduct());
    });

    const { result } = mountForm();

    await waitFor(() => {
      expect(result.current.recipe.fields).toHaveLength(3);
    });

    act(() => {
      result.current.reason.field.onChange(A_REASON);
    });

    await act(async () => {
      await result.current.form.onSubmit();
    });

    expect(written).toHaveLength(0);
    expect(result.current.form.isSaved).toBe(false);
  });
});
