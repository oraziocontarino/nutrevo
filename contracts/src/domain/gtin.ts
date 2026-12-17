/**
 * The check digit of a barcode.
 *
 * An EAN or a UPC carries its own proof: the last digit is computed from the others,
 * so a code that was misread, mistyped or made up shows it. Without the check every
 * sequence of digits is searched, and a search is paid for — a wrong code was once
 * searched, billed and remembered as a hole in the catalogue, for a product that
 * cannot exist.
 *
 * Pure, and in `contracts` because it is used twice with two different aims: the client
 * says «the reading went wrong, frame it again» without calling the server, and the
 * server checks again because it never trusts the client.
 *
 * **What is judged is the GTIN family only: 8, 12, 13 and 14 digits** (EAN-8, UPC-A,
 * EAN-13, GTIN-14). The scanner also declares `code_128`, which is not a GTIN and has
 * no check digit; the lookup also takes digit strings of 9, 10 or 11 characters. For
 * those the digit proves nothing either way, so the answer is `not_gtin` and a caller
 * lets the code through as it always did: refusing what cannot be verified would be a
 * new defect in place of the old one.
 */

/** The lengths of a GTIN: EAN-8, UPC-A, EAN-13, GTIN-14. */
export const GTIN_LENGTHS: readonly number[] = [8, 12, 13, 14];

/** What the check digit says about a code. */
export type BarcodeCheck = "valid" | "bad_check_digit" | "not_gtin";

/** The check digit a body of digits must end with, or `null` if it is not digits. */
function expectedCheckDigit(body: string): number | null {
  let sum = 0;

  // From the right of the body, the digit next to the check weighs 3, then 1, 3, …
  for (let index = 0; index < body.length; index += 1) {
    const digit = Number(body.charAt(body.length - 1 - index));
    if (!Number.isInteger(digit)) {
      return null;
    }
    sum += digit * (index % 2 === 0 ? 3 : 1);
  }

  return (10 - (sum % 10)) % 10;
}

/** Judges a code by its check digit. */
export function checkBarcode(code: string): BarcodeCheck {
  if (!GTIN_LENGTHS.includes(code.length) || !/^[0-9]+$/.test(code)) {
    return "not_gtin";
  }

  const expected = expectedCheckDigit(code.slice(0, -1));
  return expected === Number(code.slice(-1)) ? "valid" : "bad_check_digit";
}

/**
 * Whether a code is worth searching: a valid GTIN, or one the check cannot judge.
 * `false` is a reading that proves itself wrong, and only that.
 */
export function isReadableBarcode(code: string): boolean {
  return checkBarcode(code) !== "bad_check_digit";
}
