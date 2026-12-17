/**
 * Changing the password of whoever is signed in.
 *
 * **`currentPassword` is required only when there is one to prove.** Somebody who came
 * in through Google has no password at all and is setting a first one, not replacing
 * one: asking them for a password they never chose is asking them for something that
 * does not exist. `SessionUser.hasPassword` says which of the two this is, the backend
 * decides the same way, and the schema below says so too.
 *
 * The contract's schema is **refined, not rewritten**: `ChangePasswordRequestSchema`
 * keeps every rule it has — the length of the new password included — and a
 * `superRefine` adds the one rule the contract cannot state, because it depends on who
 * is asking.
 *
 * The server revokes the account's **other** sessions; this one keeps working, and
 * nothing here pretends otherwise.
 */
import { useMemo } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import {
  normalizeApiError,
  parseRequestBody,
  useChangePasswordMutation,
} from "@nutrevo/api-client";
import {
  ChangePasswordRequestSchema,
  type ChangePasswordRequest,
} from "@nutrevo/contracts";
import { useSession } from "../session/useSession.js";
import { snapshotFormState } from "./formStateSnapshot.js";
import { contractResolver } from "./contractResolver.js";

/**
 * The body the generated endpoint takes, read off the endpoint itself: the lint
 * forbids importing `generated/` from here, and this is the same type without the
 * import. It differs from the contract's own only in how it spells an optional field,
 * which `exactOptionalPropertyTypes` makes visible — see `parseRequestBody`.
 */
type ChangePasswordApiBody = Parameters<
  ReturnType<typeof useChangePasswordMutation>[0]
>[0]["changePasswordRequest"];

export interface ChangePasswordFormOptions {
  onDone?: () => void;
}

export function useChangePasswordForm(options: ChangePasswordFormOptions = {}) {
  const { user } = useSession();
  const requiresCurrent = user?.hasPassword ?? false;

  const [changePassword, { isLoading, isSuccess }] =
    useChangePasswordMutation();

  const schema = useMemo(
    () =>
      // `preprocess` runs before the contract's own rules, not instead of them: the
      // field the screen leaves empty simply is not there, which is what the contract
      // calls «an account with no password». Then one added rule, and nothing removed.
      z.preprocess(
        withoutEmptyCurrentPassword,
        ChangePasswordRequestSchema.superRefine((values, ctx) => {
          if (requiresCurrent && values.currentPassword === undefined) {
            ctx.addIssue({
              code: "custom",
              path: ["currentPassword"],
              message: "auth.currentPassword.required",
            });
          }
        }),
      ),
    [requiresCurrent],
  );

  const { control, handleSubmit, formState, setError, reset } =
    useForm<ChangePasswordRequest>({
      resolver: contractResolver(schema),
      mode: "onBlur",
      defaultValues: { currentPassword: "", newPassword: "" },
    });

  const onSubmit = handleSubmit(async (values) => {
    // An account without a password sends no `currentPassword` at all: an empty string
    // would be a password the contract has to refuse, and the key is simply absent.
    const body = parseRequestBody<ChangePasswordApiBody>(
      ChangePasswordRequestSchema,
      requiresCurrent && values.currentPassword !== undefined
        ? {
            currentPassword: values.currentPassword,
            newPassword: values.newPassword,
          }
        : { newPassword: values.newPassword },
    );

    const result = await changePassword({ changePasswordRequest: body });

    if ("error" in result) {
      const problem = normalizeApiError("changePassword", result.error);
      if (problem.code === "wrong_password") {
        // Under the field that is wrong, which is the only one the user can mend.
        setError("currentPassword", { type: problem.code });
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
    isSubmitting: isLoading,
    /** True once the password has been replaced: the screen says so and stays put. */
    isDone: isSuccess,
    /** False for an account that came in through a provider only: no field to show. */
    requiresCurrentPassword: requiresCurrent,
  };
}

/**
 * An empty «current password» is no password at all, so the key goes away before the
 * contract sees it: the contract's own rule for that field is about a password, and ""
 * is not one. Nothing else about the values is touched.
 */
function withoutEmptyCurrentPassword(raw: ChangePasswordRequest): unknown {
  const { currentPassword, ...rest } = raw;
  return currentPassword === "" ? rest : raw;
}
