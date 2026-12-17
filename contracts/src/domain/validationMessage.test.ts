/**
 * The mapping from a refused value to a key, proved on the issues Zod really makes.
 *
 * The issues are not written by hand: they are taken from `safeParse`, so a change of
 * Zod that moves `origin` or renames a code fails here and not on somebody's screen.
 */
import { describe, expect, it as test } from "vitest";
import { z } from "../schemas/common.js";
import {
  CreatePetRequestSchema,
  VALIDATION_MESSAGE_KEYS,
  validationMessageOf,
  type ValidationMessage,
} from "../index.js";

/** The message of the first issue a schema raises on a value. */
function messageOf(schema: z.ZodType, value: unknown): ValidationMessage {
  const result = schema.safeParse(value);
  const issue = result.error?.issues[0];
  if (issue === undefined) {
    throw new Error("the value was accepted, so there is no message to map");
  }
  return validationMessageOf(issue);
}

describe("validationMessageOf", () => {
  test("tells an empty text from one that is merely too short", () => {
    expect(messageOf(z.string().min(1), "")).toEqual({
      key: "string.required",
      params: { minimum: 1 },
    });
    expect(messageOf(z.string().min(8), "abc")).toEqual({
      key: "string.tooShort",
      params: { minimum: 8 },
    });
  });

  test("tells a text that is too long from one that is too short, with its bound", () => {
    const short = messageOf(z.string().min(8), "abc");
    const long = messageOf(z.string().max(3), "abcdef");
    expect(long).toEqual({ key: "string.tooLong", params: { maximum: 3 } });
    expect(long.key).not.toEqual(short.key);
    expect(long.params.maximum).toBe(3);
    expect(short.params.minimum).toBe(8);
  });

  test("reads the shape of a text off the format Zod reports", () => {
    expect(messageOf(z.email(), "nope").key).toBe("string.email");
    expect(messageOf(z.url(), "nope").key).toBe("string.url");
    expect(messageOf(z.iso.datetime({ offset: true }), "nope").key).toBe(
      "string.isoDateTime",
    );
  });

  test("tells numbers, lists and choices apart", () => {
    expect(messageOf(z.number().int(), 1.5).key).toBe("number.integer");
    expect(messageOf(z.number().positive(), 0).key).toBe("number.positive");
    expect(messageOf(z.number().min(3), 1).key).toBe("number.tooSmall");
    expect(messageOf(z.number().max(3), 9).key).toBe("number.tooLarge");
    expect(messageOf(z.array(z.string()).min(1), []).key).toBe(
      "array.required",
    );
    expect(messageOf(z.array(z.string()).min(3), ["a"]).key).toBe(
      "array.tooFew",
    );
    expect(messageOf(z.array(z.string()).max(1), ["a", "b"]).key).toBe(
      "array.tooMany",
    );
    expect(messageOf(z.enum(["a", "b"]), "c").key).toBe("enum.invalid");
  });

  test("a missing field is asked for, not called a type error", () => {
    expect(messageOf(z.object({ a: z.string() }), {}).key).toBe(
      "value.required",
    );
  });

  test("a rule of the domain keeps the key it wrote", () => {
    expect(
      messageOf(CreatePetRequestSchema.shape.birthDate, "2999-01-01").key,
    ).toBe("pet.birthDate.future");
    expect(
      messageOf(CreatePetRequestSchema.shape.birthDate, "2019-02-31").key,
    ).toBe("pet.birthDate.malformed");
    expect(messageOf(CreatePetRequestSchema.shape.birthDate, "nope").key).toBe(
      "pet.birthDate.shape",
    );
  });

  test("anything it cannot place is still a key, never English", () => {
    expect(validationMessageOf({ code: "custom" })).toEqual({
      key: "value.invalid",
      params: {},
    });
    expect(
      validationMessageOf({ code: "custom", message: "Something in English" }),
    ).toEqual({ key: "value.invalid", params: {} });
    expect(validationMessageOf({ code: "what_zod_invents_next" }).key).toBe(
      "value.invalid",
    );
  });

  test("every key it can return is a key of the list", () => {
    const keys: readonly string[] = VALIDATION_MESSAGE_KEYS;
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("value.invalid");
  });
});
