/**
 * Opening an account, shared by web and mobile.
 *
 * It validates with `RegisterRequestSchema` — the very schema the backend accepts the
 * request with — and the answer is a whole session: **whoever registers is already in**,
 * and the screen never has to send them back through the sign in form they just left.
 * Opening that session is `useSessionOpener`'s job, the same one `login` goes through.
 *
 * Two refusals land on a field rather than in a banner, and both are in the whitelist
 * of `api-client` with their reason: a `422` poured issue by issue, and the `409`
 * `email_taken`, which goes under the email. The error carries a `type` and no
 * sentence: the phrase is the app's, as every phrase in this package is.
 */
import { useForm } from "react-hook-form";
import {
  normalizeApiError,
  parseRequestBody,
  useRegisterMutation,
} from "@nutrevo/api-client";
import {
  RegisterRequestSchema,
  type LoginResponse,
  type RegisterRequest,
} from "@nutrevo/contracts";
import { useSessionOpener } from "../session/useSessionOpener.js";
import { applyValidationProblem } from "./applyValidationProblem.js";
import { snapshotFormState } from "./formStateSnapshot.js";
import { contractResolver } from "./contractResolver.js";

export interface RegisterFormOptions {
  onDone?: (session: LoginResponse) => void;
}

export function useRegisterForm(options: RegisterFormOptions = {}) {
  const openSession = useSessionOpener();
  const [register, { isLoading }] = useRegisterMutation();

  const { control, handleSubmit, formState, setError, reset } =
    useForm<RegisterRequest>({
      resolver: contractResolver(RegisterRequestSchema),
      mode: "onBlur",
      defaultValues: { email: "", displayName: "", password: "" },
    });

  const onSubmit = handleSubmit(async (values) => {
    const result = await register({
      registerRequest: parseRequestBody(RegisterRequestSchema, values),
    });

    if ("error" in result) {
      if (applyValidationProblem("register", result.error, setError)) {
        return;
      }
      const problem = normalizeApiError("register", result.error);
      if (problem.code === "email_taken") {
        setError("email", { type: problem.code });
      }
      // Anything else the middleware has already dealt with.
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
  };
}
