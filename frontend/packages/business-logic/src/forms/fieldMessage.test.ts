import { describe, expect, it } from "vitest";
import { fieldMessageOf } from "./fieldMessage.js";

describe("fieldMessageOf", () => {
  it("says nothing when the field is clean", () => {
    expect(fieldMessageOf(undefined)).toBeUndefined();
  });

  it("prefers what the schema of the contract wrote about that field", () => {
    expect(
      fieldMessageOf({
        message: "La motivazione è obbligatoria",
        type: "too_small",
      }),
    ).toEqual({ kind: "message", message: "La motivazione è obbligatoria" });
  });

  it("falls back to the problem code when the error carries no words", () => {
    expect(fieldMessageOf({ type: "invalid_credentials" })).toEqual({
      kind: "problemCode",
      code: "invalid_credentials",
    });
  });

  it("treats an empty message as no message at all", () => {
    expect(
      fieldMessageOf({ message: "", type: "invalid_credentials" }),
    ).toEqual({
      kind: "problemCode",
      code: "invalid_credentials",
    });
  });

  it("says nothing when the type is not a code of the contract", () => {
    expect(fieldMessageOf({ type: "too_small" })).toBeUndefined();
    expect(fieldMessageOf({ type: 422 })).toBeUndefined();
  });
});
