/**
 * A validation key and its parameters, packed into the one string react-hook-form
 * will carry.
 *
 * `FieldError.message` is a `string` and nothing else, so a key plus a bound has to
 * fit in one. The form is `key|minimum=8|maximum=120`: deterministic, readable in a
 * debugger, and impossible to confuse with an English sentence, which is what used
 * to be there.
 *
 * Encoding and decoding live together on purpose: they are one decision, and the
 * day the shape changes it changes in one file.
 */
import {
  isValidationMessageKey,
  type ValidationMessage,
  type ValidationMessageKey,
  type ValidationMessageParams,
} from "@nutrevo/contracts";

const SEPARATOR = "|";

/** The key and its bounds as one string. */
export function encodeValidationMessage(message: ValidationMessage): string {
  const parts: string[] = [message.key];
  if (message.params.minimum !== undefined) {
    parts.push(`minimum=${String(message.params.minimum)}`);
  }
  if (message.params.maximum !== undefined) {
    parts.push(`maximum=${String(message.params.maximum)}`);
  }
  return parts.join(SEPARATOR);
}

/** A bound as a number, or nothing when it is not one. */
function numberOf(text: string | undefined): number | undefined {
  if (text === undefined) {
    return undefined;
  }
  const value = Number(text);
  return Number.isFinite(value) ? value : undefined;
}

/**
 * The key and its bounds, read back.
 *
 * Anything this cannot read is `value.invalid`: a sentence that says little in
 * Italian beats a sentence in English, which is the whole reason this exists.
 */
export function decodeValidationMessage(encoded: string): {
  readonly key: ValidationMessageKey;
  readonly params: ValidationMessageParams;
} {
  const [head, ...rest] = encoded.split(SEPARATOR);
  if (!isValidationMessageKey(head)) {
    return { key: "value.invalid", params: {} };
  }

  const params: { minimum?: number; maximum?: number } = {};
  for (const part of rest) {
    const [name, value] = part.split("=");
    const bound = numberOf(value);
    if (bound === undefined) {
      continue;
    }
    if (name === "minimum") {
      params.minimum = bound;
    } else if (name === "maximum") {
      params.maximum = bound;
    }
  }

  return { key: head, params };
}
