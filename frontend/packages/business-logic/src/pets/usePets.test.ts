/**
 * La famiglia: l'elenco con l'età già calcolata, l'elenco vuoto che è una situazione e
 * non un guasto, e la rimozione che passa sempre da una conferma.
 */
import { act, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { installFetch, json, renderHookWithStore } from "../test/harness.js";
import { aPet } from "../test/fixtures.js";
import { usePets } from "./usePets.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("usePets", () => {
  it("is empty only when the server said so, never while it is still asking", async () => {
    installFetch(() => json({ items: [] }));

    const { result } = renderHookWithStore(() => usePets());

    expect(result.current.isLoading).toBe(true);
    expect(result.current.isEmpty).toBe(false);

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.isEmpty).toBe(true);
    expect(result.current.pets).toEqual([]);
  });

  it("hands each pet with its age counted on the day it is asked", async () => {
    installFetch(() =>
      json({
        items: [
          aPet({ birthDate: "2020-03-15" }),
          aPet({ id: "2", birthDate: "2020" }),
        ],
      }),
    );

    const { result } = renderHookWithStore(() =>
      usePets({ today: "2026-12-17" }),
    );

    await waitFor(() => {
      expect(result.current.pets).toHaveLength(2);
    });
    expect(result.current.isEmpty).toBe(false);
    expect(result.current.pets[0]?.age).toMatchObject({ years: 6, months: 9 });
    expect(result.current.pets[1]?.age).toMatchObject({
      years: 6,
      precision: "year",
    });
  });

  it("does not remove anything until it is confirmed", async () => {
    const calls = installFetch(() => json({ items: [aPet()] }));
    const { result } = renderHookWithStore(() => usePets());
    await waitFor(() => {
      expect(result.current.pets).toHaveLength(1);
    });

    act(() => {
      result.current.removal.ask("6710f2b1c8a4e2b9d1f0a3a1");
    });
    expect(result.current.removal.target?.name).toBe("Briciola");

    act(() => {
      result.current.removal.cancel();
    });
    expect(result.current.removal.target).toBeUndefined();
    expect(calls.some((call) => call.method === "DELETE")).toBe(false);
  });

  it("removes the pet that was asked about, then reads the family again", async () => {
    let family = [aPet()];
    const calls = installFetch((request) => {
      if (request.method === "DELETE") {
        family = [];
        return new Response(null, { status: 204 });
      }
      return json({ items: family });
    });
    const { result } = renderHookWithStore(() => usePets());
    await waitFor(() => {
      expect(result.current.pets).toHaveLength(1);
    });

    act(() => {
      result.current.removal.ask("6710f2b1c8a4e2b9d1f0a3a1");
    });
    await act(async () => {
      await result.current.removal.confirm();
    });

    expect(
      calls.some(
        (call) =>
          call.method === "DELETE" &&
          call.path === "/api/pets/6710f2b1c8a4e2b9d1f0a3a1",
      ),
    ).toBe(true);
    expect(result.current.removal.target).toBeUndefined();
    await waitFor(() => {
      expect(result.current.isEmpty).toBe(true);
    });
  });

  it("asking about a pet that is not in the list asks about nobody", async () => {
    installFetch(() => json({ items: [aPet()] }));
    const { result } = renderHookWithStore(() => usePets());
    await waitFor(() => {
      expect(result.current.pets).toHaveLength(1);
    });

    act(() => {
      result.current.removal.ask("not-there");
    });

    expect(result.current.removal.target).toBeUndefined();
  });
});
