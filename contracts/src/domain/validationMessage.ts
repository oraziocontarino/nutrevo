/**
 * From a refused value to a **key**, never to a sentence.
 *
 * A validation message is text a person reads, so it belongs to `@nutrevo/i18n` like
 * every other word of the interface. What travels in the contract — and what a Zod
 * schema writes when the generic rules are not enough — is one of the keys below.
 *
 * Two kinds of key, and the difference is the whole design:
 *
 * - **derived**: the common rules (`.min`, `.max`, `.email`, `.url`…) say nothing at
 *   all, and the key is read off the issue Zod already produces. Zod 4 carries
 *   `code`, `origin`, `format` and the bound, which is enough to tell a string that
 *   is empty from one that is too short, and a number that is too big from an array
 *   that holds too many items;
 * - **explicit**: a `refine`, a `superRefine` or a `regex` is a rule of ours, and no
 *   pair of `(code, origin)` could ever name it. There the schema writes the key as
 *   the Zod message, which is why a schema file still holds strings — keys, checked
 *   against this list by `schemas/noFreeText.test.ts`, never prose.
 *
 * The list is **closed and grown from what is really used**: a key for a case that
 * never happens is a key nobody can read. Both the backend, filling the 422, and the
 * client, reading its own resolver, come through here, so the same rule broken on
 * the two sides cannot give two different sentences.
 */
import { z } from "../schemas/common.js";

/**
 * Every validation message the interface can show.
 *
 * Derived keys first, grouped by what they are about; then the rules of the domain,
 * named after the field they guard.
 */
export const VALIDATION_MESSAGE_KEYS = [
  // Derived — text
  "string.required",
  "string.tooShort",
  "string.tooLong",
  "string.email",
  "string.url",
  "string.isoDateTime",
  "string.pattern",
  // Derived — numbers
  "number.required",
  "number.integer",
  "number.positive",
  "number.tooSmall",
  "number.tooLarge",
  // Derived — lists and choices
  "array.required",
  "array.tooFew",
  "array.tooMany",
  "enum.invalid",
  // Derived — the last resort, when nothing more precise fits
  "value.required",
  "value.invalid",
  // Rules of the domain
  "auth.currentPassword.required",
  "auth.redirectUri.unknown",
  "lookup.query.empty",
  "pet.birthDate.shape",
  "pet.birthDate.malformed",
  "pet.birthDate.future",
  "pet.birthDate.tooOld",
  "pet.species.required",
  "pet.targets.duplicate",
  "pet.weight.notANumber",
  "product.barcode.digits",
  "product.recipe.order",
  "product.targets.unknown",
  "productAdmin.edit.empty",
  "productAdmin.gtin.checkDigit",
  "productAdmin.sources.required",
  "productAdmin.recipe.notPetFood",
  "productAdmin.url.http",
  "productAdmin.url.noComposition",
  "productAdmin.url.notPetFood",
  "productAdmin.url.unreadable",
  "productReport.note.required",
] as const;

export const ValidationMessageKeySchema = z
  .enum(VALIDATION_MESSAGE_KEYS)
  .openapi("ValidationMessageKey", {
    description:
      "Stable key of the message to show under the field. The sentence itself is the client's, never the server's.",
    example: "string.tooShort",
  });

export type ValidationMessageKey = z.infer<typeof ValidationMessageKeySchema>;

/**
 * What a sentence needs filling in: the bound the value missed.
 *
 * Only the two numbers, because only they appear in a phrase — «at least 8
 * characters». Anything else a message would want is a different key, not a
 * parameter.
 */
export const ValidationMessageParamsSchema = z
  .object({
    minimum: z.number().optional(),
    maximum: z.number().optional(),
  })
  .openapi("ValidationMessageParams", {
    description: "The bound the refused value missed, when the message says it",
    example: { minimum: 8 },
  });

export type ValidationMessageParams = z.infer<
  typeof ValidationMessageParamsSchema
>;

/** The key and what fills it in. */
export interface ValidationMessage {
  readonly key: ValidationMessageKey;
  readonly params: ValidationMessageParams;
}

/**
 * A Zod issue seen from the outside: the fields this mapping reads, all optional
 * but `code`.
 *
 * Written as a structural type on purpose — a `ZodIssue`, a `ValidationIssue` of the
 * contract and the `validation` entry Fastify hands over all satisfy it, so there is
 * one mapping and not three.
 */
export interface ValidationIssueLike {
  readonly code: string;
  readonly origin?: string | undefined;
  readonly format?: string | undefined;
  readonly expected?: string | undefined;
  readonly minimum?: number | bigint | undefined;
  readonly maximum?: number | bigint | undefined;
  readonly inclusive?: boolean | undefined;
  /** A key when the rule wrote one; Zod's own English when it did not. */
  readonly message?: string | undefined;
}

const KEYS: readonly string[] = VALIDATION_MESSAGE_KEYS;

/** Whether a string is one of the keys. The type guard the `as` would have been. */
export function isValidationMessageKey(
  value: string | undefined,
): value is ValidationMessageKey {
  return value !== undefined && KEYS.includes(value);
}

/** A bound as a number, or nothing: Zod gives `bigint` for a `bigint` schema. */
function boundOf(value: number | bigint | undefined): number | undefined {
  if (typeof value === "number") {
    return value;
  }
  return typeof value === "bigint" ? Number(value) : undefined;
}

/** The key of a value that is under its lower bound. */
function tooSmallKey(issue: ValidationIssueLike): ValidationMessageKey {
  const minimum = boundOf(issue.minimum);
  if (issue.origin === "string") {
    return minimum !== undefined && minimum <= 1
      ? "string.required"
      : "string.tooShort";
  }
  if (issue.origin === "array" || issue.origin === "set") {
    return minimum !== undefined && minimum <= 1
      ? "array.required"
      : "array.tooFew";
  }
  if (issue.inclusive === false && minimum === 0) {
    return "number.positive";
  }
  return "number.tooSmall";
}

/** The key of a string whose shape is wrong. */
function formatKey(format: string | undefined): ValidationMessageKey {
  switch (format) {
    case "email":
      return "string.email";
    case "url":
      return "string.url";
    case "datetime":
    case "iso_datetime":
      return "string.isoDateTime";
    default:
      return "string.pattern";
  }
}

/**
 * The key a refused value gets, and what fills its sentence in.
 *
 * A rule that wrote its own key wins: it knew something no pair of `(code, origin)`
 * can say. Everything else is derived.
 */
export function validationMessageOf(
  issue: ValidationIssueLike,
): ValidationMessage {
  const params: ValidationMessageParams = {};
  const minimum = boundOf(issue.minimum);
  const maximum = boundOf(issue.maximum);
  if (minimum !== undefined) {
    params.minimum = minimum;
  }
  if (maximum !== undefined) {
    params.maximum = maximum;
  }

  if (isValidationMessageKey(issue.message)) {
    return { key: issue.message, params };
  }

  switch (issue.code) {
    case "too_small":
      return { key: tooSmallKey(issue), params };
    case "too_big":
      if (issue.origin === "string") {
        return { key: "string.tooLong", params };
      }
      if (issue.origin === "array" || issue.origin === "set") {
        return { key: "array.tooMany", params };
      }
      return { key: "number.tooLarge", params };
    case "invalid_format":
      return { key: formatKey(issue.format), params };
    case "invalid_value":
    case "invalid_union":
      return { key: "enum.invalid", params };
    case "invalid_type":
      if (issue.expected === "int") {
        return { key: "number.integer", params };
      }
      if (issue.expected === "number") {
        return { key: "number.required", params };
      }
      return { key: "value.required", params };
    default:
      // `custom` without a key, and anything a future Zod invents: a sentence that
      // says nothing is still Italian, which an English one would not be.
      return { key: "value.invalid", params };
  }
}
