/**
 * The field that asks «how is it called?» when a barcode told us nothing.
 *
 * A real code that nobody we can ask knows cannot be searched by its number; the
 * person holding the box can read brand and name off it, and the search restarts by
 * name. This form is only that field: the rule — a name is at least two characters —
 * is the contract's own (`CreateLookupRequestSchema`), reached through one concession
 * to how an input behaves: the text is trimmed first, so a space does not pass for a
 * name. What is done with the name is `onName`'s business, not this hook's.
 */
import { useForm } from "react-hook-form";
import { z } from "zod";
import { CreateLookupRequestSchema } from "@nutrevo/contracts";
import { snapshotFormState } from "./formStateSnapshot.js";
import { contractResolver } from "./contractResolver.js";

/** What the input holds. */
export interface LookupNameFormValues {
  query: string;
}

/** The contract's rule for a free text, behind a trim. */
const LookupNameFormSchema = z.object({
  query: z.string().trim().pipe(CreateLookupRequestSchema.shape.query.unwrap()),
});

export function useLookupNameForm(onName: (query: string) => void) {
  const { control, handleSubmit, formState } = useForm<
    LookupNameFormValues,
    unknown,
    LookupNameFormValues
  >({
    resolver: contractResolver(LookupNameFormSchema),
    mode: "onSubmit",
    defaultValues: { query: "" },
  });

  const onSubmit = handleSubmit((values) => {
    onName(values.query);
  });

  return {
    control,
    formState: snapshotFormState(formState),
    onSubmit,
  };
}
