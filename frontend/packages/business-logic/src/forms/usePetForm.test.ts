/**
 * Il modulo dell'animale: parte dai valori giusti, manda ciò che il contratto accetta,
 * non manda nulla di ciò che non accetta, e mette un 422 sotto il campo.
 */
import { act, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  installFetch,
  json,
  problem,
  renderHookWithStore,
} from "../test/harness.js";
import { aPet } from "../test/fixtures.js";
import { usePetForm } from "./usePetForm.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The form of a new pet, filled in the way a person would. */
function fill(
  result: { current: ReturnType<typeof usePetForm> },
  values: { name?: string; weightKg?: string; birthDate?: string } = {},
) {
  act(() => {
    result.current.setValue("name", values.name ?? "Briciola");
    result.current.setValue("species", "cat");
    result.current.setValue("weightKg", values.weightKg ?? "4,2");
    result.current.setValue("birthDate", values.birthDate ?? "2019-05-14");
  });
}

describe("usePetForm: a new pet", () => {
  it("sends what the contract accepts, with the weight as a number", async () => {
    const calls = installFetch(() => json(aPet(), 201));
    const onDone = vi.fn();
    const { result } = renderHookWithStore(() => usePetForm({ onDone }));
    fill(result);

    await act(async () => {
      await result.current.onSubmit();
    });

    const post = calls.find((call) => call.method === "POST");
    expect(post?.path).toBe("/api/pets");
    expect(post?.body).toEqual({
      name: "Briciola",
      species: "cat",
      birthDate: "2019-05-14",
      weightKg: 4.2,
      targets: [],
      // The drawing follows the animal until somebody chooses one.
      icon: { key: "cat_1", color: "brown" },
    });
    expect(onDone).toHaveBeenCalledOnce();
  });

  it("sends nothing when the contract refuses, and says which field", async () => {
    const calls = installFetch(() => json(aPet(), 201));
    const { result } = renderHookWithStore(() => usePetForm());
    fill(result, { birthDate: "2999-01-01", weightKg: "abc" });

    await act(async () => {
      await result.current.onSubmit();
    });

    expect(calls.some((call) => call.method === "POST")).toBe(false);
    expect(result.current.formState.errors.birthDate?.message).toBeTruthy();
    expect(result.current.formState.errors.weightKg?.message).toBeTruthy();
  });

  it("asks for the species instead of guessing one", async () => {
    const calls = installFetch(() => json(aPet(), 201));
    const { result } = renderHookWithStore(() => usePetForm());
    act(() => {
      result.current.setValue("name", "Briciola");
      result.current.setValue("weightKg", "4");
      result.current.setValue("birthDate", "2019");
    });

    await act(async () => {
      await result.current.onSubmit();
    });

    expect(calls).toHaveLength(0);
    expect(result.current.formState.errors.species?.message).toBeTruthy();
  });

  it("puts a 422 under the field the server named", async () => {
    installFetch(() =>
      problem(422, "validation_failed", {
        issues: [{ path: "name", code: "custom", message: "Nome non valido" }],
      }),
    );
    const { result } = renderHookWithStore(() => usePetForm());
    fill(result);

    await act(async () => {
      await result.current.onSubmit();
    });

    await waitFor(() => {
      expect(result.current.formState.errors.name?.message).toBe(
        "Nome non valido",
      );
    });
  });

  it("turns «about two years and three months» into a birth date that is a fact", () => {
    installFetch(() => json({}));
    const { result } = renderHookWithStore(() =>
      usePetForm({ today: "2026-12-17" }),
    );

    act(() => {
      result.current.setBirthMode("approximate");
      result.current.setApproximateAge({ years: 2, months: 3 });
    });

    expect(result.current.birthMode).toBe("approximate");
    expect(result.current.getValues("birthDate")).toBe("2024-09");
  });

  it("cuts the date when the person says they only know the year", () => {
    installFetch(() => json({}));
    const { result } = renderHookWithStore(() => usePetForm());
    fill(result);

    act(() => {
      result.current.setBirthMode("year");
    });

    expect(result.current.getValues("birthDate")).toBe("2019");
  });
});

describe("usePetForm: an existing pet", () => {
  it("starts from the pet, in the precision it was written, and replaces it", async () => {
    const calls = installFetch(() => json(aPet({ name: "Briciolina" })));
    const { result } = renderHookWithStore(() =>
      usePetForm({ pet: aPet({ birthDate: "2019-05", weightKg: 4.2 }) }),
    );

    expect(result.current.birthMode).toBe("month");
    expect(result.current.getValues("weightKg")).toBe("4,2");
    expect(result.current.getValues("icon")).toEqual({
      key: "cat_1",
      color: "ginger",
    });

    act(() => {
      result.current.setValue("name", "Briciolina");
    });
    await act(async () => {
      await result.current.onSubmit();
    });

    const put = calls.find((call) => call.method === "PUT");
    expect(put?.path).toBe("/api/pets/6710f2b1c8a4e2b9d1f0a3a1");
    expect(put?.body).toMatchObject({
      name: "Briciolina",
      birthDate: "2019-05",
      weightKg: 4.2,
      icon: { key: "cat_1", color: "ginger" },
    });
  });
});
