/**
 * `BarcodeDetector` where the browser has none.
 *
 * Chrome and Edge ship the API; Safari and Firefox do not, and there the design
 * system's `BarcodeScanner` has nothing to decode with — not even its picture
 * fallback, which calls the very same constructor. `barcode-detector` is a ZXing
 * wasm ponyfill with **the same API**, so the component does not change: we only
 * put the constructor where it looks for it, `globalThis.BarcodeDetector`.
 *
 * The import is dynamic and only runs when the global is missing: a reader on
 * Chrome never downloads the wasm decoder. It is loaded once — the promise is
 * remembered — and a failure to load is a failure to scan, which the caller turns
 * into the «this browser cannot» message.
 */

let loading: Promise<boolean> | null = null;

/**
 * True when `globalThis.BarcodeDetector` is usable after this call: either the
 * browser had it, or the ponyfill is now in its place.
 */
export function ensureBarcodeDetector(): Promise<boolean> {
  if (Reflect.get(globalThis, "BarcodeDetector") !== undefined) {
    return Promise.resolve(true);
  }
  loading ??= import("barcode-detector/ponyfill")
    .then((module) => {
      Reflect.set(globalThis, "BarcodeDetector", module.BarcodeDetector);
      return true;
    })
    .catch(() => {
      // Let a later attempt try again: the first one may have failed offline.
      loading = null;
      return false;
    });
  return loading;
}
