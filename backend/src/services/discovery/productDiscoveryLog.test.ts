/**
 * The chain must be readable from the logs: a `not_found` has to say **which step
 * answered and which did not**, so nobody has to read Mongo to learn why a scan of a
 * real box found nothing.
 */
import { describe, expect, it } from "vitest";
import { createNullCacheStore } from "../cache/index.js";
import { createProductDiscovery } from "./productDiscovery.js";

/** Collects what the chain says, as text. */
function recorder() {
  const lines: string[] = [];
  return {
    lines,
    log: (message: string, detail?: Readonly<Record<string, unknown>>) => {
      lines.push(`${message} ${JSON.stringify(detail ?? {})}`);
    },
  };
}

const misses = {
  async isRemembered() {
    return false;
  },
  async remember() {
    // Nothing to keep: this test only reads the log.
  },
  async forget() {
    // Nothing to keep: this test only reads the log.
  },
  async count() {
    return 0;
  },
};

describe("a scan that finds nothing", () => {
  it("says what every step did, switched on or off", async () => {
    const { lines, log } = recorder();
    const chain = createProductDiscovery({
      cache: createNullCacheStore(),
      misses,
      openPetFoodFacts: { byBarcode: async () => null },
      barcodeDirectory: { name: "dir", byBarcode: async () => null },
      search: { name: "search", search: async () => [] },
      extractor: { extract: async () => null },
      log,
    });

    expect(
      await chain.find({ barcode: "4056489123453", query: "Marca Prodotto" }),
    ).toBeNull();

    const text = lines.join("\n");
    expect(text).toContain("step 3: Open Pet Food Facts had nothing");
    expect(text).toContain("step 4: the directory did not know the barcode");
    expect(text).toContain("step 5: the search found no page");
  });

  it("does not search the bare number, and says the name is what is missing", async () => {
    const { lines, log } = recorder();
    let searched = 0;
    const chain = createProductDiscovery({
      cache: createNullCacheStore(),
      misses,
      openPetFoodFacts: { byBarcode: async () => null },
      barcodeDirectory: { name: "dir", byBarcode: async () => null },
      search: {
        name: "search",
        search: async () => {
          searched += 1;
          return [];
        },
      },
      extractor: { extract: async () => null },
      log,
    });

    const request = { barcode: "4056489123453" };
    expect(await chain.find(request)).toBeNull();
    expect(await chain.needsName(request)).toBe(true);
    // A typed name is something to search with, and a name from the directory too.
    expect(await chain.needsName({ ...request, query: "Marca Prodotto" })).toBe(
      false,
    );

    expect(searched).toBe(0);
    expect(lines.join("\n")).toContain("step 5: nothing to search for");
  });

  it("does not ask for a name when step 5 is off: nothing could use it", async () => {
    const chain = createProductDiscovery({
      cache: createNullCacheStore(),
      misses,
      openPetFoodFacts: { byBarcode: async () => null },
      barcodeDirectory: { name: "dir", byBarcode: async () => null },
      search: null,
      extractor: null,
    });

    expect(await chain.needsName({ barcode: "4056489123453" })).toBe(false);
  });

  it("says that step 5 is off, instead of staying silent", async () => {
    const { lines, log } = recorder();
    const chain = createProductDiscovery({
      cache: createNullCacheStore(),
      misses,
      openPetFoodFacts: { byBarcode: async () => null },
      barcodeDirectory: { name: "dir", byBarcode: async () => null },
      search: null,
      extractor: null,
      log,
    });

    expect(await chain.find({ barcode: "4056489123453" })).toBeNull();

    const text = lines.join("\n");
    expect(text).toContain("step 3: Open Pet Food Facts had nothing");
    expect(text).toContain("step 5: switched off");
  });

  it("names a page by host and path, never by the query string a link carries", async () => {
    const { lines, log } = recorder();
    const chain = createProductDiscovery({
      cache: createNullCacheStore(),
      misses,
      openPetFoodFacts: { byBarcode: async () => null },
      barcodeDirectory: { name: "dir", byBarcode: async () => null },
      search: {
        name: "search",
        search: async () => [
          {
            url: "https://example.com/p?key=SECRET",
            title: "t",
            text: "no composition here at all",
          },
        ],
      },
      extractor: { extract: async () => null },
      log,
    });

    await chain.find({ barcode: "4056489123453" });

    expect(lines.join("\n")).not.toContain("SECRET");
  });
});
