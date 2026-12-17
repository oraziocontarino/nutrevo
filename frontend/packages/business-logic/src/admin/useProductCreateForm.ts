/**
 * Cataloguing a product by hand — the form, the shortcut and the safety net.
 *
 * Whoever uses this walks round the shops and writes the products down, often
 * standing up with a phone, and every decision that follows from that is here so the
 * two screens mount the same behaviour and cannot drift:
 *
 *  1. **Starting from an address.** `extractFromAddress` reads a page and **fills the
 *     form with what it found**. It saves nothing — the person reads it, corrects it
 *     and presses save, which is a separate act with its own checks. The source is
 *     already the address that was pasted.
 *  2. **The grade is shown before saving.** `preview` is `scoreRecipe` of the
 *     contracts on what is typed, recomputed on every keystroke: the engine, not an
 *     estimate of it.
 *  3. **What is validated is what would be sent.** The resolver runs the contract's
 *     `CreateProductRequestSchema` on `readyDraft(values)`: blank lines dropped,
 *     families derived, barcode trimmed. A barcode with a wrong last digit stops
 *     here, with the words the contract gives it, before a request is made.
 *  4. **A product that is already there is not an error.** The `409` names it, and
 *     `duplicate` carries it so the screen can show which one and offer to open it.
 *     Nothing typed is thrown away.
 *  5. **The gate's refusal is not a typo.** `refusedByGate` is true when the server
 *     found the product does not read as food for a dog or a cat, so the screen can
 *     say what to add instead of pointing at a field.
 *  6. **Nothing typed is lost.** With a `storage`, the draft is put away as it
 *     changes and taken back on the next opening; it is let go of when the product
 *     is saved, or on request. A phone call is the reason, and an operating system
 *     that closes an application in the background is the case.
 *
 * Each `422` lands under its field. The endpoints are in the whitelist of
 * `api-client`, each with the reason.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import {
  normalizeApiError,
  parseRequestBody,
  useCreateProductMutation,
  useExtractProductMutation,
} from "@nutrevo/api-client";
import {
  checkBarcode,
  CreateProductRequestSchema,
  DuplicateProductProblemSchema,
  ExtractProductRequestSchema,
  type CreateProductResponse,
  type DuplicateProductProblem,
} from "@nutrevo/contracts";
import { applyValidationProblem } from "../forms/applyValidationProblem.js";
import { snapshotFormState } from "../forms/formStateSnapshot.js";
import {
  draftFromExtraction,
  emptyProductDraft,
  isBlankDraft,
  parseStoredDraft,
  previewDraftScore,
  readyDraft,
  serializeDraft,
  shopSourceUrl,
  type ProductDraftStorage,
  type ProductDraftValues,
} from "./productCreate.js";
import { useCapabilities } from "../capabilities/useCapabilities.js";
import type { ScoreSnapshot } from "./productEdit.js";
import { contractResolver } from "../forms/contractResolver.js";

export interface ProductCreateFormOptions {
  /** Where the draft is put away. Absent: nothing is kept between openings. */
  readonly storage?: ProductDraftStorage;
  readonly onCreated?: (result: CreateProductResponse) => void;
}

/** Why a page was not turned into a draft: a key, never a sentence. */
export type ExtractionFailure =
  | "unreadable"
  | "no_composition"
  | "not_pet_food"
  | "no_product"
  | "unavailable"
  | "offline";

export interface ExtractionState {
  readonly status: "idle" | "reading" | "filled" | "failed";
  readonly failure?: ExtractionFailure;
}

/** The check digit of the barcode field, or `empty` when there is nothing to check. */
export type BarcodeFieldCheck = "empty" | ReturnType<typeof checkBarcode>;

/** Where the data was read from: a page of an online shop, or a shelf. */
export type SourceMode = "online" | "shop";

/** The product the catalogue already holds, as the `409` names it. */
export type ExistingProduct = DuplicateProductProblem["existing"];

type CreateProductApiBody = Parameters<
  ReturnType<typeof useCreateProductMutation>[0]
>[0]["createProductRequest"];

type ExtractProductApiBody = Parameters<
  ReturnType<typeof useExtractProductMutation>[0]
>[0]["extractProductRequest"];

/** What the server's `422` on `url` says, as the failures a screen can phrase. */
function failureOf(code: string): ExtractionFailure {
  switch (code) {
    case "no_composition":
    case "not_pet_food":
    case "no_product":
      return code;
    default:
      return "unreadable";
  }
}

/** The body of a failed request, when the server sent one. */
function dataOf(error: unknown): unknown {
  return typeof error === "object" && error !== null && "data" in error
    ? error.data
    : undefined;
}

/** The day of an instant, `AAAA-MM-GG`. */
function dayOf(instant: string): string {
  return instant.slice(0, 10);
}

export function useProductCreateForm(options: ProductCreateFormOptions = {}) {
  const { storage } = options;
  const [createProduct, { isLoading: isSaving }] = useCreateProductMutation();
  const [extractProduct] = useExtractProductMutation();
  const capabilities = useCapabilities();

  const [created, setCreated] = useState<CreateProductResponse | undefined>(
    undefined,
  );
  const [duplicate, setDuplicate] = useState<ExistingProduct | undefined>(
    undefined,
  );
  const [refusedByGate, setRefusedByGate] = useState(false);
  const [extraction, setExtraction] = useState<ExtractionState>({
    status: "idle",
  });
  const [sourceMode, setSourceModeState] = useState<SourceMode>("online");
  const [restored, setRestored] = useState(false);

  /*
   * What is validated is what would be sent. The resolver of the contract runs on
   * the ready draft, and what `handleSubmit` hands to `onSubmit` is that draft.
   */
  const resolver: Resolver<ProductDraftValues> = useMemo(() => {
    const base = contractResolver<ProductDraftValues>(
      CreateProductRequestSchema,
    );
    return (values, context, resolverOptions) =>
      base(readyDraft(values), context, resolverOptions);
  }, []);

  const {
    control,
    handleSubmit,
    formState,
    setError,
    reset,
    getValues,
    setValue,
  } = useForm<ProductDraftValues>({
    resolver,
    mode: "onBlur",
    defaultValues: emptyProductDraft(new Date()),
  });

  /*
   * Taking the draft back, once, before anything is put away: saving first would
   * overwrite what is stored with an empty form.
   */
  const [storageReady, setStorageReady] = useState(storage === undefined);
  useEffect(() => {
    if (storage === undefined) {
      return;
    }
    let cancelled = false;
    void storage
      .load()
      .then((serialized) => {
        if (cancelled) {
          return;
        }
        const values = parseStoredDraft(serialized);
        if (values !== null) {
          reset(values);
          setSourceModeState(
            values.sources[0]?.url.startsWith("urn:nutrevo:shop:") === true
              ? "shop"
              : "online",
          );
          setRestored(true);
        }
      })
      .catch(() => {
        // A store that cannot be read leaves an empty form, which is what a first
        // opening is.
      })
      .finally(() => {
        setStorageReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [storage, reset]);

  const values = useWatch({ control });

  // biome-ignore lint/correctness/useExhaustiveDependencies: `values` is the trigger — it changes whenever a field does — and `getValues` reads the same state, whole.
  useEffect(() => {
    if (storage === undefined || !storageReady || created !== undefined) {
      return;
    }
    const current = getValues();
    // An emptied form lets go of the old draft; it does not keep an empty one.
    const written = isBlankDraft(current)
      ? storage.clear()
      : storage.save(serializeDraft(current));
    void written.catch(() => {
      // Losing the safety net is not a reason to lose the form.
    });
  }, [storage, storageReady, values, getValues, created]);

  /** The grade of what is typed, recomputed at every change. */
  // biome-ignore lint/correctness/useExhaustiveDependencies: `values` is the trigger — it changes whenever a field does — and `getValues` reads the same state, whole.
  const preview: ScoreSnapshot | undefined = useMemo(
    () => previewDraftScore(getValues()),
    [getValues, values],
  );

  /**
   * What the check digit says about the barcode as typed, live.
   *
   * A thumb gets one of thirteen digits wrong far more often than a camera does,
   * and being told after pressing save is too late. `empty` is «no barcode», which a
   * box without one is allowed to be; `not_gtin` is a code the check cannot judge.
   */
  const barcodeCheck: BarcodeFieldCheck = useMemo(() => {
    const typed = (values.barcode ?? "").replace(/\s+/g, "");
    return typed === "" ? "empty" : checkBarcode(typed);
  }, [values.barcode]);

  const extractFromAddress = useCallback(
    async (url: string): Promise<void> => {
      setExtraction({ status: "reading" });

      const body = parseRequestBody<ExtractProductApiBody>(
        ExtractProductRequestSchema,
        { url: url.trim() },
      );
      const result = await extractProduct({ extractProductRequest: body });

      if ("error" in result) {
        const problem = normalizeApiError("extractProduct", result.error);
        if (problem.kind === "offline") {
          setExtraction({ status: "failed", failure: "offline" });
        } else if (problem.status === 503) {
          setExtraction({ status: "failed", failure: "unavailable" });
        } else {
          setExtraction({
            status: "failed",
            failure: failureOf(problem.issues?.[0]?.code ?? ""),
          });
        }
        return;
      }

      const filled = draftFromExtraction(result.data.draft);
      // A barcode typed by hand is worth more than a page that printed none.
      const typedBarcode = getValues("barcode");
      reset(
        filled.barcode === undefined && typedBarcode !== undefined
          ? { ...filled, barcode: typedBarcode }
          : filled,
      );
      setSourceModeState("online");
      setDuplicate(undefined);
      setRefusedByGate(false);
      setExtraction({ status: "filled" });
    },
    [extractProduct, getValues, reset],
  );

  const onSubmit = handleSubmit(async (ready) => {
    setDuplicate(undefined);
    setRefusedByGate(false);

    const body = parseRequestBody<CreateProductApiBody>(
      CreateProductRequestSchema,
      ready,
    );
    const result = await createProduct({ createProductRequest: body });

    if ("error" in result) {
      const existing = DuplicateProductProblemSchema.safeParse(
        dataOf(result.error),
      );
      if (existing.success) {
        setDuplicate(existing.data.existing);
        return;
      }

      if (applyValidationProblem("createProduct", result.error, setError)) {
        const problem = normalizeApiError("createProduct", result.error);
        setRefusedByGate(
          problem.issues?.some((issue) => issue.code === "not_pet_food") ===
            true,
        );
      }
      return;
    }

    setCreated(result.data);
    await storage?.clear().catch(() => undefined);
    options.onCreated?.(result.data);
  });

  /** Where the data was read from: switching rewrites the one source honestly. */
  const setSourceMode = useCallback(
    (mode: SourceMode): void => {
      setSourceModeState(mode);
      const current = getValues("sources.0");
      const day = dayOf(current?.retrievedAt ?? new Date().toISOString());
      if (mode === "shop") {
        setValue("sources.0", {
          url: shopSourceUrl("", day),
          retrievedAt: current?.retrievedAt ?? new Date().toISOString(),
          kind: "retailer",
          title: "",
        });
      } else {
        setValue("sources.0", {
          url: "",
          retrievedAt: current?.retrievedAt ?? new Date().toISOString(),
          kind: "retailer",
        });
      }
    },
    [getValues, setValue],
  );

  /** The shop and the day, which become the source of a product read off a shelf. */
  const setShop = useCallback(
    (shop: { readonly name: string; readonly day: string }): void => {
      const current = getValues("sources.0");
      const parsedDay = new Date(`${shop.day}T12:00:00.000Z`);
      const retrievedAt = Number.isNaN(parsedDay.getTime())
        ? (current?.retrievedAt ?? new Date().toISOString())
        : parsedDay.toISOString();
      setValue(
        "sources.0",
        {
          url: shopSourceUrl(shop.name, dayOf(retrievedAt)),
          title: shop.name,
          retrievedAt,
          kind: "retailer",
        },
        { shouldDirty: true },
      );
    },
    [getValues, setValue],
  );

  const discardDraft = useCallback(async (): Promise<void> => {
    await storage?.clear().catch(() => undefined);
    reset(emptyProductDraft(new Date()));
    setSourceModeState("online");
    setRestored(false);
    setDuplicate(undefined);
    setRefusedByGate(false);
    setExtraction({ status: "idle" });
  }, [storage, reset]);

  /** After a product is saved: an empty form for the next one on the shelf. */
  const startAnother = useCallback(async (): Promise<void> => {
    setCreated(undefined);
    await discardDraft();
  }, [discardDraft]);

  const source = values.sources?.[0];

  return {
    control,
    onSubmit,
    getValues,
    formState: snapshotFormState(formState),
    /** The grade of what is typed, or `undefined` while there is nothing to judge. */
    preview,
    extraction,
    extractFromAddress,
    /**
     * Whether the address field is drawn at all. Off when this installation cannot read
     * pages — and while that is not yet known — because a field that takes an address
     * and then says «not here» is three steps to a fact we had at the start.
     */
    canReadPages: capabilities.pageReading,
    pageReadingKnown: capabilities.isKnown,
    sourceMode,
    setSourceMode,
    barcodeCheck,
    /** The shop and the day of a source read off a shelf. */
    shop: {
      name: source?.title ?? "",
      day: dayOf(source?.retrievedAt ?? new Date().toISOString()),
    },
    setShop,
    /** The product already in the catalogue, when that is what the server said. */
    duplicate,
    /** Whether the server found the product does not read as pet food. */
    refusedByGate,
    /** Whether the form was filled with a draft put away by an earlier opening. */
    restored,
    discardDraft,
    created,
    isCreated: created !== undefined,
    startAnother,
    isSubmitting: isSaving,
  };
}
