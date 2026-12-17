/**
 * The sign in form, shared by web and mobile.
 *
 * It validates with `LoginRequestSchema` — the very schema the backend accepts the
 * request with — and submits through `useLogin`, which owns the call and the session
 * it opens. The form knows about fields; it does not know about tokens.
 *
 * Two refusals land here rather than in a banner, and both are in the whitelist of
 * `api-client` with their reason: a `422`, poured field by field, and a `401`
 * `invalid_credentials`, which goes under the password. The error carries a `type`
 * and no sentence: the phrase is the app's, as every phrase in this package is.
 */
import { useForm } from "react-hook-form";
import { normalizeApiError } from "@nutrevo/api-client";
import { LoginRequestSchema, type LoginRequest } from "@nutrevo/contracts";
import { useLogin } from "../session/useLogin.js";
import { applyValidationProblem } from "./applyValidationProblem.js";
import { snapshotFormState } from "./formStateSnapshot.js";
import { contractResolver } from "./contractResolver.js";

export interface LoginFormOptions {
  onDone?: () => void;
}

export function useLoginForm(options: LoginFormOptions = {}) {
  const { login, isPending } = useLogin();

  const { control, handleSubmit, formState, setError, reset } =
    useForm<LoginRequest>({
      resolver: contractResolver(LoginRequestSchema),
      mode: "onBlur",
      defaultValues: { email: "", password: "" },
    });

  const onSubmit = handleSubmit(async (values) => {
    const outcome = await login(values);

    if (!outcome.ok) {
      if (applyValidationProblem("login", outcome.error, setError)) {
        return;
      }
      const problem = normalizeApiError("login", outcome.error);
      if (problem.code === "invalid_credentials") {
        setError("password", { type: problem.code });
      }
      return;
    }

    reset();
    options.onDone?.();
  });

  return {
    control,
    handleSubmit,
    formState: snapshotFormState(formState),
    onSubmit,
    isSubmitting: isPending,
  };
}
