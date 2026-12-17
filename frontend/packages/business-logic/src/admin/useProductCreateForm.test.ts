/**
 * The form that catalogues a product by hand, and the shortcut that starts it.
 *
 * What the person doing it must be able to count on, in the order they meet it:
 * pasting an address fills the form and **saves nothing**; the grade moves while they
 * correct a field; a barcode with a wrong digit is stopped before it is sent; a
 * product that is already there is shown instead of refused; and what they typed
 * survives a telephone call.
 */
import { act, waitFor } from "@testing-library/react";
import { useController, useFieldArray } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  installFetch,
  json,
  problem,
  renderHookWithStore,
} from "../test/harness.js";
import { anEvaluation, aProduct } from "../test/fixtures.js";
import { serializeDraft, type ProductDraftStorage } from "./productCreate.js";
import { emptyProductDraft } from "./productCreate.js";
import { useProductCreateForm } from "./useProductCreateForm.js";

const PAGE = "https://shop.example.com/crocchette";

afterEach(() => {
  vi.unstubAllGlobals();
});

/** What the page reader answers: the product, as a draft. */
function aDraftAnswer() {
  const { brand, name, species, form, lifeStage, category, targets, recipe } =
    aProduct();
  const { barcode: _barcode, ...rest } = {
    brand,
    name,
    species,
    form,
    lifeStage,
    category,
    targets,
    recipe,
    analyticalConstituents: aProduct().analyticalConstituents,
    barcode: undefined,
    sources: [
      {
        url: PAGE,
        retrievedAt: "2026-12-17T10:00:00.000Z",
        kind: "other",
      },
    ],
  };
  return { draft: rest };
}

function aCreatedAnswer() {
  return {
    product: aProduct(),
    evaluation: anEvaluation(),
    change: {
      id: "6710f2b1c8a4e2b9d1f0a6c2",
      productId: aProduct().id,
      action: "created",
      actorId: "6710f2b1c8a4e2b9d1f0a5b9",
      reason: "Catalogued by hand from shop.example.com",
      createdAt: "2026-12-17T10:00:00.000Z",
    },
  };
}

/** A storage that keeps one string, and tells a test what it holds. */
function aMemoryStorage(initial: string | null = null) {
  const state = { value: initial };
  const storage: ProductDraftStorage = {
    async load() {
      return state.value;
    },
    async save(serialized) {
      state.value = serialized;
    },
    async clear() {
      state.value = null;
    },
  };
  return { state, storage };
}

/** The hook with its fields mounted the way both screens mount them. */
function mountForm(options: Parameters<typeof useProductCreateForm>[0] = {}) {
  return renderHookWithStore(() => {
    const form = useProductCreateForm(options);
    const brand = useController({ control: form.control, name: "brand" });
    const barcode = useController({ control: form.control, name: "barcode" });
    const recipe = useFieldArray({
      control: form.control,
      name: "recipe.ingredients",
    });
    return { form, brand, barcode, recipe };
  });
}

describe("starting from an address", () => {
  it("fills the form with what was read, and saves nothing", async () => {
    const calls = installFetch(() => json(aDraftAnswer()));
    const { result } = mountForm();

    await act(async () => {
      await result.current.form.extractFromAddress(PAGE);
    });

    await waitFor(() => {
      expect(result.current.form.extraction.status).toBe("filled");
    });
    expect(result.current.brand.field.value).toBe(aProduct().brand);
    expect(result.current.recipe.fields).toHaveLength(3);

    // The only write that went to the server is the reading itself (the form also
    // asks what the installation can do, which is a read).
    const writes = calls.filter((call) => call.method !== "GET");
    expect(writes.map((call) => `${call.method} ${call.path}`)).toEqual([
      "POST /api/admin/products/extract",
    ]);
  });

  it("puts the address in as the source", async () => {
    installFetch(() => json(aDraftAnswer()));
    const { result } = mountForm();

    await act(async () => {
      await result.current.form.extractFromAddress(PAGE);
    });

    await waitFor(() => {
      expect(result.current.form.extraction.status).toBe("filled");
    });
    expect(result.current.form.getValues("sources.0.url")).toBe(PAGE);
  });

  it("says why a page was not taken, without a notice of system", async () => {
    installFetch(() =>
      problem(422, "validation_failed", {
        issues: [
          {
            path: "url",
            code: "not_pet_food",
            key: "productAdmin.url.notPetFood",
            params: {},
            debugMessage: "That page is not about food for a dog or a cat",
          },
        ],
      }),
    );
    const { result } = mountForm();

    await act(async () => {
      await result.current.form.extractFromAddress(PAGE);
    });

    expect(result.current.form.extraction.status).toBe("failed");
    expect(result.current.form.extraction.failure).toBe("not_pet_food");
    // Whatever the person had typed is still there.
    expect(result.current.recipe.fields).toHaveLength(0);
  });
});

describe("the grade, before saving", () => {
  it("appears with the first ingredient and moves when it changes", async () => {
    installFetch(() => json(aDraftAnswer()));
    const { result } = mountForm();

    expect(result.current.form.preview).toBeUndefined();

    await act(async () => {
      await result.current.form.extractFromAddress(PAGE);
    });
    await waitFor(() => {
      expect(result.current.form.preview).toBeDefined();
    });
    const before = result.current.form.preview?.overallScore;

    act(() => {
      result.current.recipe.update(0, {
        name: "Mais",
        position: 1,
        percentage: 32,
        category: "named_meat",
        isNamedSource: true,
      });
    });

    await waitFor(() => {
      expect(result.current.form.preview?.overallScore).not.toBe(before);
    });
  });
});

describe("the barcode, as it is typed", () => {
  it("says the last digit is wrong while it is being typed, before any save", async () => {
    installFetch(() => json({}));
    const { result } = mountForm();

    expect(result.current.form.barcodeCheck).toBe("empty");

    act(() => {
      result.current.barcode.field.onChange("4006381333931");
    });
    await waitFor(() => {
      expect(result.current.form.barcodeCheck).toBe("valid");
    });

    act(() => {
      result.current.barcode.field.onChange("4006381333932");
    });
    await waitFor(() => {
      expect(result.current.form.barcodeCheck).toBe("bad_check_digit");
    });
  });
});

describe("saving", () => {
  it("sends the draft as corrected, once, and says what was created", async () => {
    const calls = installFetch((request) =>
      request.path === "/api/admin/products/extract"
        ? json(aDraftAnswer())
        : json(aCreatedAnswer(), 201),
    );
    const { result } = mountForm();

    await act(async () => {
      await result.current.form.extractFromAddress(PAGE);
    });
    await waitFor(() => {
      expect(result.current.form.extraction.status).toBe("filled");
    });

    act(() => {
      result.current.brand.field.onChange("Marca Corretta");
    });
    await act(async () => {
      await result.current.form.onSubmit();
    });

    const saves = calls.filter((call) => call.path === "/api/admin/products");
    expect(saves).toHaveLength(1);
    expect(saves[0]?.method).toBe("POST");
    expect(saves[0]?.body).toMatchObject({
      brand: "Marca Corretta",
      sources: [{ url: PAGE }],
    });
    await waitFor(() => {
      expect(result.current.form.created?.product.id).toBe(aProduct().id);
    });
  });

  it("stops a barcode with a wrong last digit before it is sent", async () => {
    const calls = installFetch((request) =>
      request.path === "/api/admin/products/extract"
        ? json(aDraftAnswer())
        : json(aCreatedAnswer(), 201),
    );
    const { result } = mountForm();

    await act(async () => {
      await result.current.form.extractFromAddress(PAGE);
    });
    act(() => {
      result.current.barcode.field.onChange("4006381333932");
    });
    await act(async () => {
      await result.current.form.onSubmit();
    });

    expect(calls.filter((call) => call.path === "/api/admin/products")).toEqual(
      [],
    );
    expect(result.current.form.formState.errors.barcode?.message).toBe(
      "productAdmin.gtin.checkDigit",
    );
  });

  it("shows the product that is already there instead of an error", async () => {
    installFetch((request) =>
      request.path === "/api/admin/products/extract"
        ? json(aDraftAnswer())
        : problem(409, "duplicate_product", {
            existing: {
              id: "6710f2b1c8a4e2b9d1f0a3c2",
              brand: "Buona Crocchetta",
              name: "Adult Chicken & Rice 12 kg",
              matchedBy: "name",
            },
          }),
    );
    const { result } = mountForm();

    await act(async () => {
      await result.current.form.extractFromAddress(PAGE);
    });
    await act(async () => {
      await result.current.form.onSubmit();
    });

    await waitFor(() => {
      expect(result.current.form.duplicate?.id).toBe(
        "6710f2b1c8a4e2b9d1f0a3c2",
      );
    });
    // Nothing was thrown away: the draft is still the person's.
    expect(result.current.recipe.fields).toHaveLength(3);
    expect(result.current.form.created).toBeUndefined();
  });

  it("tells a refusal of the gate apart from a typo", async () => {
    installFetch((request) =>
      request.path === "/api/admin/products/extract"
        ? json(aDraftAnswer())
        : problem(422, "validation_failed", {
            issues: [
              {
                path: "recipe",
                code: "not_pet_food",
                key: "productAdmin.recipe.notPetFood",
                params: {},
                debugMessage: "This does not read as food for a dog or a cat",
              },
            ],
          }),
    );
    const { result } = mountForm();

    await act(async () => {
      await result.current.form.extractFromAddress(PAGE);
    });
    await act(async () => {
      await result.current.form.onSubmit();
    });

    await waitFor(() => {
      expect(result.current.form.refusedByGate).toBe(true);
    });
  });
});

describe("what was typed survives", () => {
  it("is put away as it changes", async () => {
    const { state, storage } = aMemoryStorage();
    const { result } = mountForm({ storage });

    act(() => {
      result.current.brand.field.onChange("Marca a metà");
    });

    await waitFor(() => {
      expect(state.value).toContain("Marca a metà");
    });
  });

  it("is taken back when the form is opened again", async () => {
    const draft = { ...emptyProductDraft(new Date()), brand: "Marca a metà" };
    const { storage } = aMemoryStorage(serializeDraft(draft));
    const { result } = mountForm({ storage });

    await waitFor(() => {
      expect(result.current.form.restored).toBe(true);
    });
    expect(result.current.brand.field.value).toBe("Marca a metà");
  });

  it("is let go of once the product is saved, and on request", async () => {
    installFetch(() => json(aCreatedAnswer(), 201));
    const draft = { ...emptyProductDraft(new Date()), brand: "Marca" };
    const { state, storage } = aMemoryStorage(serializeDraft(draft));
    const { result } = mountForm({ storage });

    await waitFor(() => {
      expect(result.current.form.restored).toBe(true);
    });
    await act(async () => {
      await result.current.form.discardDraft();
    });

    expect(state.value).toBeNull();
    expect(result.current.brand.field.value).toBe("");
    expect(result.current.form.restored).toBe(false);
  });
});

describe("useProductCreateForm: the address field only exists where pages can be read", () => {
  /** The form, with the capabilities of the installation as the server says them. */
  function renderWith(capabilities: Record<string, boolean>) {
    installFetch((request) =>
      request.path === "/api/capabilities" ? json(capabilities) : undefined,
    );
    return renderHookWithStore(() => useProductCreateForm());
  }

  it("offers the address when the installation reads pages", async () => {
    const { result } = renderWith({
      pageReading: true,
      webSearch: false,
      textRefinement: false,
    });

    await waitFor(() => {
      expect(result.current.canReadPages).toBe(true);
    });
  });

  it("does not offer it when reading pages is off, and never while it is not known", async () => {
    const { result } = renderWith({
      pageReading: false,
      webSearch: false,
      textRefinement: false,
    });

    expect(result.current.canReadPages).toBe(false);
    await waitFor(() => {
      expect(result.current.pageReadingKnown).toBe(true);
    });
    expect(result.current.canReadPages).toBe(false);
  });
});
