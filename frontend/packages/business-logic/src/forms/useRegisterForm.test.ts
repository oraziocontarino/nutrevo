/**
 * Registering does two things at once: it opens an account and it opens a session.
 * Forgetting the second one is invisible — the call succeeds, and the app still thinks
 * nobody is signed in — so it is the first thing proved here.
 *
 * The other test is the `409`: the address is taken, and that belongs under the email
 * field, not in a banner over a form that is already showing it.
 *
 * The fields are driven through `useController`, which is exactly how a screen drives
 * them: the test fills the form the way the user does.
 */
import { act, waitFor } from "@testing-library/react";
import { useController } from "react-hook-form";
import { afterEach, describe, expect, it, vi } from "vitest";
import { selectCurrentUser, selectIsAuthenticated } from "@nutrevo/api-client";
import {
  createTestStore,
  installFetch,
  json,
  problem,
  renderHookWithStore,
} from "../test/harness.js";
import { useRegisterForm } from "./useRegisterForm.js";

const session = {
  accessToken: "access-1",
  refreshToken: "refresh-1",
  expiresAt: "2126-03-14T08:00:00.000Z",
  user: {
    id: "6710f2b1c8a4e2b9d1f0a3c7",
    email: "sara@example.com",
    displayName: "Sara",
    role: "user",
    hasPassword: true,
    linkedProviders: [],
  },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

function mountFilled(store = createTestStore()) {
  const rendered = renderHookWithStore(
    () => {
      const form = useRegisterForm();
      const email = useController({ control: form.control, name: "email" });
      const displayName = useController({
        control: form.control,
        name: "displayName",
      });
      const password = useController({
        control: form.control,
        name: "password",
      });
      return { form, email, displayName, password };
    },
    { store },
  );
  return { ...rendered, store };
}

async function fill(result: {
  current: ReturnType<typeof mountFilled>["result"]["current"];
}): Promise<void> {
  await act(async () => {
    result.current.email.field.onChange("sara@example.com");
    result.current.displayName.field.onChange("Sara");
    result.current.password.field.onChange("una password lunga");
  });
}

describe("useRegisterForm", () => {
  it("opens the session the answer carries", async () => {
    installFetch(() => json(session, 201));
    const { result, store } = mountFilled();

    await fill(result);
    await act(async () => {
      await result.current.form.onSubmit();
    });

    await waitFor(() => {
      expect(selectIsAuthenticated(store.getState())).toBe(true);
    });
    expect(selectCurrentUser(store.getState())?.email).toBe("sara@example.com");
  });

  it("puts a taken address under the email field, and opens no session", async () => {
    installFetch(() => problem(409, "email_taken"));
    const { result, store } = mountFilled();

    await fill(result);
    await act(async () => {
      await result.current.form.onSubmit();
    });

    await waitFor(() => {
      expect(result.current.form.formState.errors.email?.type).toBe(
        "email_taken",
      );
    });
    // No sentence: the phrase is the app's.
    expect(result.current.form.formState.errors.email?.message).toBeUndefined();
    expect(selectIsAuthenticated(store.getState())).toBe(false);
  });
});
