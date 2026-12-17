/**
 * The form that starts a search, and nothing else.
 *
 * It is **not** `useProductLookup`, and the two are not merged on purpose: this one
 * knows about fields, validation and a submit button; the other knows about readings,
 * waits and outcomes. Fuse them and the validation ends up inside the network logic,
 * where nobody will find it again.
 *
 * `state` is handed through so a screen can mount one hook instead of two, but it is
 * the lookup's state, untouched.
 */
import { useCallback } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  CreateLookupRequestSchema,
  SpeciesSchema,
  type CreateLookupRequest,
} from "@nutrevo/contracts";
import {
  useProductLookup,
  type ProductLookup,
} from "../lookup/useProductLookup.js";
import type { LookupState } from "../lookup/lookupState.js";
import { snapshotFormState } from "./formStateSnapshot.js";
import { contractResolver } from "./contractResolver.js";

/** What the inputs hold: two texts and a choice, all of them possibly empty. */
export interface ProductLookupFormValues {
  // An explicit `| undefined`, unlike the contract: these are the values of the
  // inputs, and react-hook-form hands a field that has not been touched as
  // `undefined` rather than leaving the key out.
  query?: string | undefined;
  barcode?: string | undefined;
  species?: z.infer<typeof SpeciesSchema> | undefined;
}

/**
 * The contract's schema, reached through one concession to how an input behaves: a
 * field the user never filled in hands over `""`, which is not «absent» but «two
 * characters short». The front half says only that these are strings; every rule —
 * the lengths, the digits, «at least a text or a barcode» — still comes from
 * `CreateLookupRequestSchema`, piped to afterwards.
 */
const ProductLookupFormSchema = z
  .object({
    query: z.string().optional(),
    barcode: z.string().optional(),
    species: SpeciesSchema.optional(),
  })
  .transform(
    (values): CreateLookupRequest => ({
      ...(values.query !== undefined &&
        values.query !== "" && { query: values.query }),
      ...(values.barcode !== undefined &&
        values.barcode !== "" && { barcode: values.barcode }),
      ...(values.species !== undefined && { species: values.species }),
    }),
  )
  .pipe(CreateLookupRequestSchema);

export function useProductLookupForm() {
  const {
    state,
    submit,
    reset: resetLookup,
  }: ProductLookup = useProductLookup();

  const { control, handleSubmit, formState, setValue, reset } = useForm<
    ProductLookupFormValues,
    unknown,
    CreateLookupRequest
  >({
    resolver: contractResolver(ProductLookupFormSchema),
    mode: "onBlur",
    defaultValues: { query: "", barcode: "" },
  });

  const onSubmit = handleSubmit((values) => {
    submit(values);
  });

  const resetAll = useCallback(() => {
    reset();
    resetLookup();
  }, [reset, resetLookup]);

  const lookupState: LookupState = state;

  return {
    control,
    handleSubmit,
    formState: snapshotFormState(formState),
    onSubmit,
    setValue,
    reset: resetAll,
    state: lookupState,
    isSubmitting: state.status === "submitting",
  };
}
