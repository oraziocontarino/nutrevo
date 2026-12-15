/**
 * What happens to a barcode once it has been read.
 *
 * **This hook never touches a camera.** The camera is the one genuine difference
 * between the platforms and it lives in the `BarcodeScanner` of the design system —
 * `expo-camera` on the phone, `BarcodeDetector` in the browser. The component hands
 * the digits over; this hook decides what they are worth and starts the search.
 *
 * The code is checked against the contract's own schema before anything is sent: a
 * misread that is too short is the scanner's business, not a request.
 */
import { useCallback, useState } from "react";
import { CreateLookupRequestSchema } from "@nutrevo/contracts";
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
      if (!parsed.success) {
        setState({ status: "error", reason: "unreadable" });
        return;
      }
      setState({ status: "detected", barcode });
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
    onFailed,
    onPermissionDenied,
    reset,
  };
}
