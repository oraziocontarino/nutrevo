/**
 * Asking for the email that carries a reset link.
 *
 * **The answer is the same whether the address is known or not**, and the screen must
 * say the same thing in both cases: «if that address is known, an email is on its
 * way». Anything more precise would turn this form into a way of asking «is this
 * person registered here?», which is nobody's business but theirs. `isSent` is
 * therefore not «the address exists»: it is «the request was taken».
 */
import { useForm } from "react-hook-form";
import {
  parseRequestBody,
  useRequestPasswordResetMutation,
} from "@nutrevo/api-client";
import {
  RequestPasswordResetRequestSchema,
  type RequestPasswordResetRequest,
} from "@nutrevo/contracts";
import { applyValidationProblem } from "./applyValidationProblem.js";
import { snapshotFormState } from "./formStateSnapshot.js";
import { contractResolver } from "./contractResolver.js";

export interface ForgotPasswordFormOptions {
  onDone?: () => void;
}

export function useForgotPasswordForm(options: ForgotPasswordFormOptions = {}) {
  const [requestReset, { isLoading, isSuccess }] =
    useRequestPasswordResetMutation();

  const { control, handleSubmit, formState, setError } =
    useForm<RequestPasswordResetRequest>({
      resolver: contractResolver(RequestPasswordResetRequestSchema),
      mode: "onBlur",
      defaultValues: { email: "" },
    });

  const onSubmit = handleSubmit(async (values) => {
    const result = await requestReset({
      requestPasswordResetRequest: parseRequestBody(
        RequestPasswordResetRequestSchema,
        values,
      ),
    });

    if ("error" in result) {
      applyValidationProblem("requestPasswordReset", result.error, setError);
      return;
    }

    // The form is **not** reset: the screen now shows the message instead of the
    // fields, and an emptied email would only flash before it disappears.
    options.onDone?.();
  });

  return {
    control,
    handleSubmit,
    formState: snapshotFormState(formState),
    onSubmit,
    isSubmitting: isLoading,
    /** The request was taken. It says nothing about the address being known. */
    isSent: isSuccess,
  };
}
