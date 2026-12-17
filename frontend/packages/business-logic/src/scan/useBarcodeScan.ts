/**
 * What happens to a barcode once it has been read.
 *
 * **This hook never touches a camera.** The camera is the one genuine difference
 * between the platforms and it lives in the `BarcodeScanner` of the design system —
 * `expo-camera` on the phone, `BarcodeDetector` in the browser. The component hands
 * the digits over; this hook decides what they are worth and starts the search.
 *
 * The code is checked before anything is sent, in two ways and both from the contracts:
 * its shape against the request schema (a misread that is too short), and its last
 * digit against the others (`isReadableBarcode`: a GTIN whose check digit does not
 * match was misread by the camera and cannot exist). The server checks again, because
 * it never trusts a client, but saying «frame it again» here costs no request at all.
 */
import { useCallback, useState } from "react";
import {
  CreateLookupRequestSchema,
  isReadableBarcode,
} from "@nutrevo/contracts";
import type { Species } from "@nutrevo/contracts";
import {
  useProductLookup,
  type ProductLookup,
} from "../lookup/useProductLookup.js";
import type { LookupState } from "../lookup/lookupState.js";

/**
 * Why a scan did not produce a usable code, as a stable key.
 *
 * `insecure_context` is the one the user meets first and understands last: a page
 * served over plain http from an address that is not localhost gets no camera at
 * all, by a rule of the platform. It is not a failure of the camera, it is a
 * failure of the address, and the sentence the app shows must say so.
 */
export type ScanErrorReason =
  "unreadable" | "camera_failed" | "unsupported" | "insecure_context";

export type BarcodeScanState =
  | { status: "idle" }
  | { status: "scanning" }
  | { status: "detected"; barcode: string }
  | { status: "error"; reason: ScanErrorReason }
  | { status: "permissionDenied" };

export interface BarcodeScan {
  state: BarcodeScanState;
  /** Where the search that the code started has got to. */
  lookup: LookupState;
  /** The camera is open: the component says so, the hook only records it. */
  start: () => void;
  /** The scanner read a code. */
  onDetected: (barcode: string) => void;
  /**
   * The server did not know the code and asked for a name: search again by that name,
   * **keeping the code that was read**, so the product is filed under it.
   */
  retryWithName: (query: string) => void;
  /**
   * Search by words alone, with no code at all.
   *
   * This is the other way into the same search, and it is the one the camera
   * takes when it has read the **front** of the pack rather than its barcode —
   * the Italian case, where the code is printed and leads nowhere. It is not
   * `retryWithName`: that one keeps a code that was really read, so the product
   * is filed under it. Here there is no code, and inventing one to reuse the
   * other path would file a product under a barcode nobody scanned.
   */
  searchByName: (query: string) => void;
  /** The scanner could not read anything, for a reason it knows and this hook does not. */
  onFailed: (reason: ScanErrorReason) => void;
  onPermissionDenied: () => void;
  reset: () => void;
}

export function useBarcodeScan(species?: Species): BarcodeScan {
  const [state, setState] = useState<BarcodeScanState>({ status: "idle" });
  const {
    state: lookup,
    submit,
    reset: resetLookup,
  }: ProductLookup = useProductLookup();

  const start = useCallback(() => {
    setState({ status: "scanning" });
  }, []);

  const onDetected = useCallback(
    (barcode: string) => {
      const request = { barcode, ...(species !== undefined && { species }) };
      const parsed = CreateLookupRequestSchema.safeParse(request);
      if (!parsed.success || !isReadableBarcode(barcode)) {
        setState({ status: "error", reason: "unreadable" });
        return;
      }
      setState({ status: "detected", barcode });
      submit(parsed.data);
    },
    [species, submit],
  );

  const retryWithName = useCallback(
    (query: string) => {
      if (state.status !== "detected") {
        return;
      }
      const parsed = CreateLookupRequestSchema.safeParse({
        barcode: state.barcode,
        query,
        ...(species !== undefined && { species }),
      });
      if (parsed.success) {
        submit(parsed.data);
      }
    },
    [species, state, submit],
  );

  const searchByName = useCallback(
    (query: string) => {
      const parsed = CreateLookupRequestSchema.safeParse({
        query: query.trim(),
        ...(species !== undefined && { species }),
      });
      // Nothing is sent for words the contract will not accept — empty, or
      // whitespace. A reading can produce either, and a request that cannot
      // succeed is only a cost.
      if (!parsed.success) {
        return;
      }
      submit(parsed.data);
    },
    [species, submit],
  );

  const onFailed = useCallback((reason: ScanErrorReason) => {
    setState({ status: "error", reason });
  }, []);

  const onPermissionDenied = useCallback(() => {
    setState({ status: "permissionDenied" });
  }, []);

  const reset = useCallback(() => {
    setState({ status: "idle" });
    resetLookup();
  }, [resetLookup]);

  return {
    state,
    lookup,
    start,
    onDetected,
    retryWithName,
    searchByName,
    onFailed,
    onPermissionDenied,
    reset,
  };
}
