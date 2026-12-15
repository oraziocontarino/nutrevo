/**
 * The rule worth a test: **whoever has no password is not asked for one.**
 *
 * Somebody who came in through Google has nothing to prove, and asking them for the
 * password in force would stop them on a field they can never fill. The other half of
 * the same rule is that whoever does have one cannot skip it, and that the server's
 * `wrong_password` lands under that very field.
 */
import { act, waitFor } from "@testing-library/react";
import { useController } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sessionStarted } from "@nutrevo/api-client";
import type { StoredSession } from "@nutrevo/api-client";
import {
  createTestStore,
  installFetch,
  json,
  problem,
  renderHookWithStore,
} from "../test/harness.js";
import { useChangePasswordForm } from "./useChangePasswordForm.js";

function storeWith(hasPassword: boolean) {
  const store = createTestStore();
  const session: StoredSession = {
    accessToken: "access-1",
    refreshToken: "refresh-1",
    expiresAt: "2126-03-14T08:00:00.000Z",
    user: {
      id: "6710f2b1c8a4e2b9d1f0a3c7",
      email: "sara@example.com",
      displayName: "Sara",
      role: "user",
      hasPassword,
      linkedProviders: hasPassword ? [] : ["google"],
    },
  };
  store.dispatch(sessionStarted(session));
  return store;
}

function mount(hasPassword: boolean) {
  const store = storeWith(hasPassword);
  const rendered = renderHookWithStore(
    () => {
      const form = useChangePasswordForm();
      const current = useController({
        control: form.control,
        name: "currentPassword",
      });
      const next = useController({
        control: form.control,
        name: "newPassword",
      });
      return { form, current, next };
    },
    { store },
  );
  return { ...rendered, store };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useChangePasswordForm", () => {
  it("sends no current password for an account that has none", async () => {
    const calls = installFetch(() => json({}, 204));
    const { result } = mount(false);

    expect(result.current.form.requiresCurrentPassword).toBe(false);

    await act(async () => {
      result.current.next.field.onChange("una password lunga");
    });
    await act(async () => {
      await result.current.form.onSubmit();
    });

    await waitFor(() => {
      expect(
        calls.some((call) => call.path === "/api/auth/password/change"),
      ).toBe(true);
    });
    // The key is absent, not empty: an empty one is a password the contract refuses.
    expect(calls.at(-1)?.body).toEqual({ newPassword: "una password lunga" });
  });

  it("asks an account that has one for it, and sends nothing until it is given", async () => {
    const calls = installFetch(() => json({}, 204));
    const { result } = mount(true);

    expect(result.current.form.requiresCurrentPassword).toBe(true);

    await act(async () => {
      result.current.next.field.onChange("una password lunga");
    });
    await act(async () => {
      await result.current.form.onSubmit();
    });

    await waitFor(() => {
      expect(
        result.current.form.formState.errors.currentPassword,
      ).toBeDefined();
    });
    expect(
      calls.some((call) => call.path === "/api/auth/password/change"),
    ).toBe(false);
  });

  it("puts a refused current password under its own field", async () => {
    installFetch(() => problem(422, "wrong_password"));
    const { result } = mount(true);

    await act(async () => {
      result.current.current.field.onChange("quella di prima");
      result.current.next.field.onChange("una password lunga");
    });
    await act(async () => {
      await result.current.form.onSubmit();
    });

    await waitFor(() => {
      expect(result.current.form.formState.errors.currentPassword?.type).toBe(
        "wrong_password",
      );
    });
  });
});
