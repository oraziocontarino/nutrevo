/**
 * `fieldMessageOf` da sola: che cosa legge e che cosa si rifiuta di mostrare.
 *
 * Non torna mai una frase. Torna una chiave da tradurre o un codice d'errore, e
 * davanti a un messaggio che non sa leggere torna la chiave generica — perché
 * quello che non sa leggere, ormai, sarebbe inglese.
 */
import { describe, expect, it } from "vitest";
import { fieldMessageOf } from "./fieldMessage.js";

describe("fieldMessageOf", () => {
  it("says nothing when the field is clean", () => {
    expect(fieldMessageOf(undefined)).toBeUndefined();
  });

  it("reads back the key the resolver or the 422 packed, with its bound", () => {
    expect(
      fieldMessageOf({
        message: "string.tooShort|minimum=8",
        type: "too_small",
      }),
    ).toEqual({
      kind: "validation",
      key: "string.tooShort",
      params: { minimum: 8 },
    });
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

  it("never shows a sentence it cannot read: it would be English", () => {
    expect(
      fieldMessageOf({
        message: "Too small: expected string",
        type: "too_small",
      }),
    ).toEqual({ kind: "validation", key: "value.invalid", params: {} });
  });

  it("says nothing when the type is not a code of the contract", () => {
    expect(fieldMessageOf({ type: "too_small" })).toBeUndefined();
    expect(fieldMessageOf({ type: 422 })).toBeUndefined();
  });
});
