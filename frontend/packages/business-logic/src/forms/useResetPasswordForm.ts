/**
 * Picking a new password with the token of the reset email.
 *
 * **The token comes from outside**: it travels in the link the email carried, so it is
 * the query string of the web page or the deep link parameter of the app. This hook
 * takes it as an argument and does not go looking for it — this package knows neither
 * URL nor router.
 *
 * The answer is a whole session: whoever reset their password is in, and the screen
 * does not send them to the sign in form afterwards.
 *
 * Two refusals belong to the page rather than to a field, because no field is at
 * fault: `reset_token_invalid` (400) and `reset_token_expired` (410). Both are in the
 * whitelist of `api-client`; `failure` is where the page reads them, and the sentence
 * — «il collegamento non è più valido, chiedine un altro» — is the app's.
 */
import { useForm } from "react-hook-form";
import {
  normalizeApiError,
  parseRequestBody,
  useResetPasswordMutation,
} from "@nutrevo/api-client";
import {
  ResetPasswordRequestSchema,
  type LoginResponse,
  type ResetPasswordRequest,
} from "@nutrevo/contracts";
import { useSessionOpener } from "../session/useSessionOpener.js";
import { applyValidationProblem } from "./applyValidationProblem.js";
import { snapshotFormState } from "./formStateSnapshot.js";
import { contractResolver } from "./contractResolver.js";

/** What the page says instead of putting a message under an input. */
export type ResetPasswordFailure =
  "reset_token_invalid" | "reset_token_expired";

export interface ResetPasswordFormOptions {
  onDone?: (session: LoginResponse) => void;
}

export function useResetPasswordForm(
  token: string,
  options: ResetPasswordFormOptions = {},
) {
  const openSession = useSessionOpener();
  const [resetPassword, { isLoading, error }] = useResetPasswordMutation();

  const { control, handleSubmit, formState, setError, reset } =
    useForm<ResetPasswordRequest>({
      resolver: contractResolver(ResetPasswordRequestSchema),
      mode: "onBlur",
      // The token is a value of the form, not a field of it: the screen draws no input
      // for it, and the schema of the contract validates it along with the password.
      defaultValues: { token, password: "" },
    });

  const onSubmit = handleSubmit(async (values) => {
    const result = await resetPassword({
      resetPasswordRequest: parseRequestBody(ResetPasswordRequestSchema, {
        ...values,
        token,
      }),
    });

    if ("error" in result) {
      applyValidationProblem("resetPassword", result.error, setError);
      // The two token refusals are read off `failure` below: there is no field to put
      // them under, and the page is what explains them.
      return;
    }

    openSession(result.data);
    reset();
    options.onDone?.(result.data);
  });

  return {
    control,
    handleSubmit,
    formState: snapshotFormState(formState),
    onSubmit,
    isSubmitting: isLoading,
    /** The link itself is no good, when it is no good. The page says so. */
    failure: failureOf(error),
  };
}

function failureOf(error: unknown): ResetPasswordFailure | undefined {
  if (error === undefined) {
    return undefined;
  }
  const problem = normalizeApiError("resetPassword", error);
  if (problem.status === 400 && problem.code === "reset_token_invalid") {
    return problem.code;
  }
  if (problem.status === 410 && problem.code === "reset_token_expired") {
    return problem.code;
  }
  return undefined;
}
