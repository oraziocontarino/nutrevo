/**
 * The check digit of a barcode, proved on codes that exist and on the ones that cannot.
 *
 * `8014030007205` is a code somebody made up for a trial: it looks like an EAN-13 and
 * its last digit is wrong, which is exactly the case the check exists for.
 */
import { describe, expect, it } from "vitest";
import { GTIN_LENGTHS, checkBarcode, isReadableBarcode } from "./gtin.js";

describe("checkBarcode", () => {
  it.each([
    ["8056039257887", "EAN-13, an Italian feed"],
    ["3182550793001", "EAN-13"],
    ["0064992280543", "EAN-13 with a leading zero"],
    ["036000291452", "UPC-A, 12 digits"],
    ["96385074", "EAN-8"],
    ["00036000291452", "GTIN-14"],
  ])("accepts %s (%s)", (code) => {
    expect(checkBarcode(code)).toBe("valid");
  });

  it("refuses an EAN-13 whose last digit is wrong", () => {
    expect(checkBarcode("8014030007205")).toBe("bad_check_digit");
  });

  it("refuses a valid code with one digit changed", () => {
    expect(checkBarcode("8056039257878")).toBe("bad_check_digit");
    expect(checkBarcode("036000291453")).toBe("bad_check_digit");
    expect(checkBarcode("96385075")).toBe("bad_check_digit");
  });

  it("says «not a GTIN» for a length outside the family, and does not call it wrong", () => {
    // 9, 10, 11 digits and anything with a letter: a `code_128` of the shop, say.
    expect(checkBarcode("123456789")).toBe("not_gtin");
    expect(checkBarcode("1234567890")).toBe("not_gtin");
    expect(checkBarcode("12345678901")).toBe("not_gtin");
    expect(checkBarcode("AB-12345")).toBe("not_gtin");
  });

  it("names the four lengths of the family", () => {
    expect(GTIN_LENGTHS).toEqual([8, 12, 13, 14]);
  });
});

describe("isReadableBarcode", () => {
  it("is true for what can be searched: a valid GTIN, or a code that is not one", () => {
    expect(isReadableBarcode("8056039257887")).toBe(true);
    expect(isReadableBarcode("12345678901")).toBe(true);
  });

  it("is false only for a GTIN that proves itself wrong", () => {
    expect(isReadableBarcode("8014030007205")).toBe(false);
  });
});
