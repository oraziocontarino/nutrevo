/**
 * What the helper has to prove: it validates, it throws instead of letting a refused
 * body through, and it does not invent the optional key that the generated type wants
 * absent.
 */
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { parseRequestBody } from "./parseRequestBody.js";

const ChangeSchema = z.object({
  field: z.string().min(1),
  /** The nested optional field that started all of this. */
  percentage: z.number().optional(),
});

const BodySchema = z.object({
  rationale: z.string().min(3),
  changes: z.array(ChangeSchema),
});

/** Stands in for a request type read off a generated mutation. */
interface ApiBody {
  rationale: string;
  changes: { field: string; percentage?: number }[];
}

describe("parseRequestBody", () => {
  it("lets a valid body through, typed as the endpoint wants it", () => {
    const body = parseRequestBody<ApiBody>(BodySchema, {
      rationale: "L'olio di palma non è in etichetta",
      changes: [{ field: "ingredients", percentage: 12 }],
    });

    expect(body.rationale).toBe("L'olio di palma non è in etichetta");
    expect(body.changes[0]).toEqual({ field: "ingredients", percentage: 12 });
  });

  it("throws on a body the contract refuses, before it can reach the network", () => {
    expect(() =>
      parseRequestBody<ApiBody>(BodySchema, { rationale: "no", changes: [] }),
    ).toThrowError(z.ZodError);

    expect(() =>
      parseRequestBody<ApiBody>(BodySchema, {
        rationale: "abbastanza lungo",
        changes: [{ field: "" }],
      }),
    ).toThrowError(z.ZodError);

    // Not even an object: nothing is assumed about the input.
    expect(() => parseRequestBody<ApiBody>(BodySchema, null)).toThrowError(
      z.ZodError,
    );
  });

  it("leaves an absent nested optional field absent", () => {
    const body = parseRequestBody<ApiBody>(BodySchema, {
      rationale: "abbastanza lungo",
      changes: [{ field: "ingredients" }],
    });

    const change = body.changes[0];
    expect(change).toBeDefined();
    // Not `toEqual({ field: "ingredients" })`, which would pass with the key present
    // and set to `undefined`: the key must not be there at all.
    expect(Object.keys(change as object)).toEqual(["field"]);
    expect("percentage" in (change as object)).toBe(false);
  });
});
