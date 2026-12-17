/**
 * The one field that asks «what is it called?» when a barcode told us nothing.
 *
 * The rule worth a test is the contract's own: a name is at least two characters, and
 * the form says so under the field instead of sending a search that cannot work.
 */
import { act, waitFor } from "@testing-library/react";
import { useController } from "react-hook-form";
import { describe, expect, it, vi } from "vitest";
import { renderHookWithStore } from "../test/harness.js";
import { useLookupNameForm } from "./useLookupNameForm.js";

function mount(onName: (query: string) => void) {
  return renderHookWithStore(() => {
    const form = useLookupNameForm(onName);
    const field = useController({ control: form.control, name: "query" });
    return { form, field };
  });
}

describe("useLookupNameForm", () => {
  it("hands over the name, trimmed, once it is valid", async () => {
    const onName = vi.fn();
    const { result } = mount(onName);

    act(() => {
      result.current.field.field.onChange("  Marca Crocchette Pollo  ");
    });
    await act(async () => {
      await result.current.form.onSubmit();
    });

    expect(onName).toHaveBeenCalledWith("Marca Crocchette Pollo");
  });

  it("refuses a name too short to search, and does not send it", async () => {
    const onName = vi.fn();
    const { result } = mount(onName);

    act(() => {
      result.current.field.field.onChange("a");
    });
    await act(async () => {
      await result.current.form.onSubmit();
    });

    await waitFor(() => {
      expect(result.current.form.formState.errors.query?.message).toBeDefined();
    });
    expect(onName).not.toHaveBeenCalled();
  });
});
