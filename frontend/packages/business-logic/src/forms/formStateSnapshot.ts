/**
 * `formState` of react-hook-form is a proxy: it re-renders only for the fields that
 * were **read during render**. A hook has no JSX to read them in, so a form hook that
 * hands the proxy straight back subscribes to nothing, and the screen never sees an
 * error appear.
 *
 * Reading them here, once, is the whole fix. What comes out is a plain object: what
 * the screen gets is what the hook was subscribed to, with no proxy left to surprise
 * anybody.
 */
import type { FieldValues, FormState } from "react-hook-form";

export interface FormStateSnapshot<TFieldValues extends FieldValues> {
  errors: FormState<TFieldValues>["errors"];
  isDirty: boolean;
  isValid: boolean;
  isSubmitted: boolean;
  isSubmitting: boolean;
  isSubmitSuccessful: boolean;
  submitCount: number;
}

export function snapshotFormState<TFieldValues extends FieldValues>(
  formState: FormState<TFieldValues>,
): FormStateSnapshot<TFieldValues> {
  return {
    errors: formState.errors,
    isDirty: formState.isDirty,
    isValid: formState.isValid,
    isSubmitted: formState.isSubmitted,
    isSubmitting: formState.isSubmitting,
    isSubmitSuccessful: formState.isSubmitSuccessful,
    submitCount: formState.submitCount,
  };
}
