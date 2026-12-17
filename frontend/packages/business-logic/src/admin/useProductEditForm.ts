/**
 * Correcting a product, with the grade recomputed under the administrator's eyes.
 *
 * Three decisions live here, and all three would drift if a screen held them.
 *
 * 1. **The preview.** `scoreRecipe` is pure and lives in the contracts, so the
 *    grade the edit would produce is worked out in the browser, on every
 *    keystroke, with the very engine the backend will run after the save. The
 *    administrator sees that changing an ingredient changes a judgement *before*
 *    deciding to save it, which is the whole point.
 * 2. **What is actually sent.** The inputs hold the product as it is, so most of
 *    them are unchanged most of the time; `prunedEdit` keeps only the fields that
 *    really differ. The contract says «an edit changes at least one field», and
 *    sending nine unchanged ones would make that rule mean nothing.
 * 3. **`barcode` is not a field.** The contract leaves it out of `ProductEdit` on
 *    purpose — a barcode is the identity of a product, and a wrong one is a
 *    product to retire, not to rename — so there is no input for it and no screen
 *    gets to add one.
 *
 * The form values are the contract's own `UpdateProductRequest`: the inputs just
 * happen to fill in every optional field of `changes`, which is what makes the
 * resolver the contract's schema and not a copy of it.
 *
 * A refused `422` lands under the field at fault; the entry is in the whitelist of
 * `api-client`. Everything else is the middleware's.
 */
import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import {
  parseRequestBody,
  useUpdateProductMutation,
} from "@nutrevo/api-client";
import {
  UpdateProductRequestSchema,
  type Product,
  type ProductEdit,
  type UpdateProductRequest,
  type UpdateProductResponse,
} from "@nutrevo/contracts";
import { applyValidationProblem } from "../forms/applyValidationProblem.js";
import { snapshotFormState } from "../forms/formStateSnapshot.js";
import { useProduct } from "../products/useProduct.js";
import {
  normalizeRecipe,
  previewProductScore,
  type ScorePreview,
} from "./productEdit.js";
import { contractResolver } from "../forms/contractResolver.js";

export interface ProductEditFormOptions {
  onSaved?: (result: UpdateProductResponse) => void;
}

/**
 * The product's editable fields, as the inputs start out holding them.
 *
 * Every field of `ProductEdit` except `imageUrl`: it changes no grade and no
 * screen asks for it yet, and a field nobody fills is a field that goes stale.
 * Add it here the day a screen wants it.
 */
export function draftOf(product: Product): ProductEdit {
  return {
    brand: product.brand,
    name: product.name,
    species: product.species,
    form: product.form,
    lifeStage: product.lifeStage,
    category: product.category,
    targets: [...product.targets],
    recipe: product.recipe,
    analyticalConstituents: product.analyticalConstituents,
  };
}

/** Whether a value of the draft is the same thing as the product's, structure included. */
function isSame(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

/**
 * Only what really changed.
 *
 * Written key by key rather than in a loop: `exactOptionalPropertyTypes` tells
 * «absent» from «present and undefined», and a generic loop over `Object.keys`
 * loses the type of every field on the way through.
 */
export function prunedEdit(product: Product, draft: ProductEdit): ProductEdit {
  const current = draftOf(product);
  /*
   * The three derived fields of a recipe are put back in order before anything
   * is compared: otherwise renaming an ingredient would change `name` and
   * leave `category` behind, and the preview would promise a grade the engine
   * does not produce. See `normalizeRecipe`.
   *
   * **Both sides** are normalised, and that is not symmetry for its own sake. A
   * recipe already in the catalogue need not agree with the engine — it may
   * have been stored before a classification rule changed — and comparing a
   * normalised draft against the stored one would call every product «edited»
   * the moment the form opened, with «Salva» lit up before anybody typed. What
   * is *sent*, when something really changed, is the normalised one.
   */
  const recipe =
    draft.recipe === undefined ? undefined : normalizeRecipe(draft.recipe);
  // `draftOf` always sets it; the type says optional because `ProductEdit` is a
  // patch, so the fallback is the product's own recipe rather than an assertion.
  const currentRecipe = normalizeRecipe(current.recipe ?? product.recipe);
  return {
    ...(isSame(current.brand, draft.brand) || draft.brand === undefined
      ? {}
      : { brand: draft.brand }),
    ...(isSame(current.name, draft.name) || draft.name === undefined
      ? {}
      : { name: draft.name }),
    ...(isSame(current.species, draft.species) || draft.species === undefined
      ? {}
      : { species: draft.species }),
    ...(isSame(current.form, draft.form) || draft.form === undefined
      ? {}
      : { form: draft.form }),
    ...(isSame(current.lifeStage, draft.lifeStage) ||
    draft.lifeStage === undefined
      ? {}
      : { lifeStage: draft.lifeStage }),
    ...(isSame(current.category, draft.category) || draft.category === undefined
      ? {}
      : { category: draft.category }),
    ...(isSame(current.targets, draft.targets) || draft.targets === undefined
      ? {}
      : { targets: draft.targets }),
    ...(isSame(currentRecipe, recipe) || recipe === undefined
      ? {}
      : { recipe }),
    ...(isSame(current.analyticalConstituents, draft.analyticalConstituents) ||
    draft.analyticalConstituents === undefined
      ? {}
      : { analyticalConstituents: draft.analyticalConstituents }),
  };
}

/** The body the generated endpoint takes, read off the endpoint itself. */
type UpdateProductApiBody = Parameters<
  ReturnType<typeof useUpdateProductMutation>[0]
>[0]["updateProductRequest"];

export function useProductEditForm(
  productId: string | undefined,
  options: ProductEditFormOptions = {},
) {
  const { data: product, isLoading } = useProduct(productId);
  const [updateProduct, { isLoading: isSaving }] = useUpdateProductMutation();
  const [saved, setSaved] = useState<UpdateProductResponse | undefined>(
    undefined,
  );

  const { control, handleSubmit, formState, setError, reset } =
    useForm<UpdateProductRequest>({
      resolver: contractResolver(UpdateProductRequestSchema),
      mode: "onBlur",
      defaultValues: { reason: "", changes: {} },
    });

  /*
   * The product arrives after the first render, so the inputs are filled when it
   * does. `reset` and not `setValue` field by field: it also puts `isDirty` back
   * to false, and a form that is born dirty cannot tell «nothing changed yet»
   * from «changed back to where it started».
   */
  useEffect(() => {
    if (product === undefined) {
      return;
    }
    reset({ reason: "", changes: draftOf(product) });
  }, [product, reset]);

  /*
   * `useWatch` and not `watch`: the recipe is a field array, and the screens
   * edit it through `useFieldArray`. `watch` reads the form's values but does
   * not re-render for a change made inside an array it does not itself render,
   * so the preview would keep showing the grade of the recipe as it was loaded
   * while the inputs already held the new one — the one defect this whole
   * screen exists to prevent.
   */
  const draft = useWatch({ control, name: "changes" });

  /** What would actually be sent: the fields that differ, and no others. */
  const edit: ProductEdit | undefined = useMemo(() => {
    if (product === undefined || draft === undefined) {
      return undefined;
    }
    return prunedEdit(product, draft);
  }, [product, draft]);

  /*
   * The grade, recomputed on every keystroke. `scoreRecipe` walks one recipe and
   * seven criteria, which is nothing next to a render; if it ever stops being
   * nothing, this memo is where a debounce would go.
   */
  const preview: ScorePreview | undefined = useMemo(() => {
    if (product === undefined || edit === undefined) {
      return undefined;
    }
    return previewProductScore(product, edit);
  }, [product, edit]);

  const isChanged = edit !== undefined && Object.keys(edit).length > 0;

  const onSubmit = handleSubmit(async (values) => {
    if (product === undefined) {
      return;
    }

    // «Change nothing» is not an edit, and the contract refuses it. Saying so by
    // not sending is kinder than a round trip that comes back a 422.
    const changes = prunedEdit(product, values.changes);
    if (Object.keys(changes).length === 0) {
      return;
    }

    const body = parseRequestBody<UpdateProductApiBody>(
      UpdateProductRequestSchema,
      { reason: values.reason, changes },
    );

    const result = await updateProduct({
      productId: product.id,
      updateProductRequest: body,
    });

    if ("error" in result) {
      applyValidationProblem("updateProduct", result.error, setError);
      return;
    }

    setSaved(result.data);
    options.onSaved?.(result.data);
  });

  return {
    control,
    handleSubmit,
    formState: snapshotFormState(formState),
    onSubmit,
    reset,
    product,
    /** The grade now and the grade after, both computed here. */
    preview,
    /** Whether anything at all would be sent. */
    isChanged,
    isLoading,
    isSubmitting: isSaving,
    saved,
    isSaved: saved !== undefined,
  };
}
