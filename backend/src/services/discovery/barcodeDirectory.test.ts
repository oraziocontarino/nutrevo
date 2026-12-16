/**
 * Step 4, on the shape UPCitemdb really answers.
 *
 * The fixture is a trimmed copy of a live
 * `GET https://api.upcitemdb.com/prod/trial/lookup?upc=…`. What is proved: a title
 * that repeats the brand is not said twice, being rate limited is a normal day, and
 * the client does not hammer.
 */
import { describe, expect, it, vi } from "vitest";
import {
  BARCODE_DIRECTORY_USER_AGENT,
  createUpcItemDbDirectory,
  splitTitle,
  toBarcodeName,
} from "./barcodeDirectory.js";

/** A trimmed copy of what they answer for a barcode they know. */
const ANSWER = {
  code: "OK",
  total: 1,
  offset: 0,
  items: [
    {
      ean: "0064992280543",
      title: "Orijen Cat And Kitten Food, 5.4 Kg",
      brand: "ORIJEN",
      category:
        "Animals & Pet Supplies > Pet Supplies > Cat Supplies > Cat Food",
    },
  ],
};

describe("splitTitle", () => {
  it("does not say the brand twice", () => {
    expect(splitTitle("Orijen Cat And Kitten Food, 5.4 Kg", "ORIJEN")).toEqual({
      brand: "ORIJEN",
      name: "Cat And Kitten Food, 5.4 Kg",
    });
  });

  it("leaves a title alone when the brand is not at the front of it", () => {
    expect(splitTitle("Crocchette per gatto adulto", "Monge")).toEqual({
      brand: "Monge",
      name: "Crocchette per gatto adulto",
    });
  });
});

describe("toBarcodeName", () => {
  it("reads the brand and the name out of a real answer", () => {
    expect(toBarcodeName(ANSWER)).toEqual({
      brand: "ORIJEN",
      name: "Cat And Kitten Food, 5.4 Kg",
    });
  });

  it("answers nothing when their own status word is not OK", () => {
    expect(toBarcodeName({ ...ANSWER, code: "EXCEEDED" })).toBeNull();
    expect(toBarcodeName({ code: "OK", total: 0, items: [] })).toBeNull();
  });

  it("answers nothing for a body that is not theirs at all", () => {
    // The answer is data, not an order: anything that does not pass is dropped.
    expect(toBarcodeName("<html>rate limited</html>")).toBeNull();
    expect(toBarcodeName({ items: [{ nothing: true }] })).toBeNull();
  });
});

describe("createUpcItemDbDirectory", () => {
  it("asks with a generic User-Agent and nothing about anybody", async () => {
    const fetchImpl = vi.fn<typeof fetch>(
      async () => new Response(JSON.stringify(ANSWER), { status: 200 }),
    );

    const directory = createUpcItemDbDirectory({
      fetchImpl,
      sleep: async () => undefined,
    });
    expect(await directory.byBarcode("0064992280543")).toEqual({
      brand: "ORIJEN",
      name: "Cat And Kitten Food, 5.4 Kg",
    });

    const headers = (fetchImpl.mock.calls[0]?.[1]?.headers ?? {}) as Record<
      string,
      string
    >;
    expect(headers["user-agent"]).toBe(BARCODE_DIRECTORY_USER_AGENT);
  });

  it("treats a 429 as a normal day, not as something to show anybody", async () => {
    const directory = createUpcItemDbDirectory({
      fetchImpl: async () => new Response("", { status: 429 }),
      sleep: async () => undefined,
    });

    expect(await directory.byBarcode("0064992280543")).toBeNull();
  });

  it("leaves a gap between two calls rather than hammering", async () => {
    const waited: number[] = [];
    let clock = 0;

    const directory = createUpcItemDbDirectory({
      fetchImpl: async () =>
        new Response(JSON.stringify(ANSWER), { status: 200 }),
      now: () => clock,
      minGapMs: 1_000,
      sleep: async (ms) => {
        waited.push(ms);
        clock += ms;
      },
    });

    await directory.byBarcode("1");
    await directory.byBarcode("2");

    // An automated client that hammers is why endpoints like this one get closed.
    expect(waited).toEqual([1_000]);
  });

  it("stops before the daily budget is spent, in silence", async () => {
    const fetchImpl = vi.fn<typeof fetch>(
      async () => new Response(JSON.stringify(ANSWER), { status: 200 }),
    );

    const directory = createUpcItemDbDirectory({
      fetchImpl,
      dailyCeiling: 1,
      minGapMs: 0,
      sleep: async () => undefined,
    });

    expect(await directory.byBarcode("1")).not.toBeNull();
    expect(await directory.byBarcode("2")).toBeNull();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
