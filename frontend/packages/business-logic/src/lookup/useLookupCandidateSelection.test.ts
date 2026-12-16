/**
 * «It is none of these» is a variant of the answer, not a fourth candidate. The test
 * looks at the body that leaves the client, because that is the only place the
 * difference shows: a `kind: "none"` with no identifier at all.
 */
import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { installFetch, json, renderHookWithStore } from "../test/harness.js";
import { useLookupCandidateSelection } from "./useLookupCandidateSelection.js";

const LOOKUP_ID = "6710f2b1c8a4e2b9d1f0a3d1";
const CANDIDATE_ID = "6710f2b1c8a4e2b9d1f0a3d2";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useLookupCandidateSelection", () => {
  it('sends `{ kind: "none" }` for «it is none of these»', async () => {
    const calls = installFetch(() =>
      json({ status: "not_found", lookupId: LOOKUP_ID, reason: "no_match" }),
    );

    const { result } = renderHookWithStore(() =>
      useLookupCandidateSelection(LOOKUP_ID),
    );

    await act(async () => {
      result.current.chooseNone();
      await Promise.resolve();
    });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.path).toBe(`/api/lookups/${LOOKUP_ID}/select`);
    expect(calls[0]?.body).toEqual({ choice: { kind: "none" } });
    expect(result.current.state).toEqual({
      status: "notFound",
      lookupId: LOOKUP_ID,
      // Il motivo arriva dal contratto e non si perde: la frase che l'app dice
      // dipende da lui.
      reason: "no_match",
    });
  });

  it("sends the identifier when a candidate is picked", async () => {
    const calls = installFetch(() =>
      json({
        status: "resolved",
        lookupId: LOOKUP_ID,
        product: { id: "6710f2b1c8a4e2b9d1f0a3d3" },
        evaluation: {},
      }),
    );

    const { result } = renderHookWithStore(() =>
      useLookupCandidateSelection(LOOKUP_ID),
    );

    await act(async () => {
      result.current.chooseCandidate(CANDIDATE_ID);
      await Promise.resolve();
    });

    expect(calls[0]?.body).toEqual({
      choice: { kind: "candidate", candidateId: CANDIDATE_ID },
    });
  });

  it("carries the reason when the registration of the chosen candidate broke", async () => {
    // The user picked a product that exists: telling them it does not would be the
    // one answer that is both false and discouraging.
    installFetch(() =>
      json({
        status: "failed",
        lookupId: LOOKUP_ID,
        failureReason: "extraction_failed",
      }),
    );

    const { result } = renderHookWithStore(() =>
      useLookupCandidateSelection(LOOKUP_ID),
    );

    await act(async () => {
      result.current.chooseCandidate(CANDIDATE_ID);
      await Promise.resolve();
    });

    expect(result.current.state).toEqual({
      status: "failed",
      reason: "server",
      serverReason: "extraction_failed",
      lookupId: LOOKUP_ID,
    });
  });
});
