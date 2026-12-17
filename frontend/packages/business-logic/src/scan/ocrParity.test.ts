/**
 * The test that holds `ocr.ts` and `ocr.native.ts` to one contract.
 *
 * The rule of this project is that a platform difference changes the file and not
 * the signature. The failure that rule exists to prevent is silent: somebody adds
 * an argument on the web, ships it, and the phone keeps compiling because it is a
 * separate file that nobody passed the new argument to. Each side passes its own
 * tests, the typecheck looks at each file on its own, and the two drift apart for
 * months.
 *
 * So both are imported here and both are held to `OcrImplementation`, which is
 * the single declaration of the shape. Two checks, because they catch different
 * things:
 *
 *  - **a compile time one**, the `satisfies` below, which is what `npm run
 *    typecheck` enforces and which catches a changed signature;
 *  - **a runtime one**, comparing the exported names, which catches a function
 *    added to one side and forgotten on the other — something `satisfies` cannot
 *    see, because an extra export still satisfies the interface.
 *
 * Importing `ocr.native.ts` by its full name is the one place in the codebase
 * where a `.native` file is named explicitly, and it has to be: Vitest resolves
 * like Vite, so a plain `./ocr.js` would load the web one twice and compare it
 * with itself.
 */
import { describe, expect, it } from "vitest";
import type { OcrImplementation } from "./ocrContract.js";
import * as nativeOcr from "./ocr.native.js";
import * as webOcr from "./ocr.js";

/*
 * The compile time half. These are not assertions a test runner checks — they are
 * checked by `nutrevo-tsc`, and a signature that drifts on either side stops the
 * typecheck of the whole package.
 */
const web = webOcr satisfies OcrImplementation;
const native = nativeOcr satisfies OcrImplementation;

/** The names a module exports, minus the ones a bundler adds. */
const exportsOf = (module: object): readonly string[] =>
  Object.keys(module)
    .filter((name) => name !== "default" && name !== "__esModule")
    .sort();

describe("the two optical readers are one interface", () => {
  it("export exactly the same names", () => {
    expect(exportsOf(native)).toEqual(exportsOf(web));
  });

  it("export the whole of the declared contract and nothing loose", () => {
    // Spelled out rather than derived: the contract is a type and types are gone
    // at runtime, so this list is the only runtime record of what it holds. A
    // name added to `OcrImplementation` without a line here is caught by
    // `satisfies` above; a name added to the modules without being in the
    // contract is caught right here.
    expect(exportsOf(web)).toEqual([
      "prepareRecognizer",
      "recognizeText",
      "stopRecognizer",
    ]);
  });

  it("answers null rather than throwing when there is nothing to read", async () => {
    // The promise both sides make, and the one the shared logic is written
    // against: an unreadable frame is the ordinary case, not an exception.
    await expect(native.recognizeText("data:,")).resolves.toBeNull();
  });

  it("lets both sides say whether they have a reader at all", async () => {
    // The phone has none yet and says `absent`; the browser has one and either
    // brings it or says `unavailable`. What neither may do is answer nothing and
    // leave the viewfinder guessing.
    await expect(native.prepareRecognizer()).resolves.toBe("absent");
  });

  it("lets both sides be told to stop when they are holding nothing", async () => {
    await expect(native.stopRecognizer()).resolves.toBeUndefined();
    await expect(web.stopRecognizer()).resolves.toBeUndefined();
  });
});
