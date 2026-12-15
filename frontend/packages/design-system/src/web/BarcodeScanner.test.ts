/**
 * The branch nobody sees on their own machine: `localhost` is a secure context, so
 * the camera works there and keeps working until the page is opened from a phone,
 * over plain http, from the Mac's address on the LAN. There
 * `navigator.mediaDevices` is not merely empty — it does not exist — and calling
 * `getUserMedia` on it used to throw a bare `TypeError` that the screen could only
 * word as «something went wrong».
 *
 * Pure function, no rendering: what is proved here is that the component refuses
 * before touching a camera, and that it refuses under a name the application can
 * recognise.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  INSECURE_CONTEXT_ERROR,
  cameraUnavailableError,
} from "./BarcodeScanner";

/** A `navigator` with a usable camera, as a secure context exposes it. */
const withCamera = { mediaDevices: { getUserMedia: () => Promise.resolve() } };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("cameraUnavailableError", () => {
  it("refuses, by name, when the page is not a secure context", () => {
    vi.stubGlobal("isSecureContext", false);
    vi.stubGlobal("navigator", withCamera);

    const error = cameraUnavailableError();

    expect(error?.name).toBe(INSECURE_CONTEXT_ERROR);
    expect(error?.message).toContain("secure context");
  });

  it("refuses when mediaDevices is missing, whatever the context says", () => {
    vi.stubGlobal("isSecureContext", true);
    vi.stubGlobal("navigator", {});

    expect(cameraUnavailableError()?.name).toBe(INSECURE_CONTEXT_ERROR);
  });

  it("refuses when getUserMedia is missing from mediaDevices", () => {
    vi.stubGlobal("isSecureContext", true);
    vi.stubGlobal("navigator", { mediaDevices: {} });

    expect(cameraUnavailableError()?.name).toBe(INSECURE_CONTEXT_ERROR);
  });

  it("lets the camera be asked for when the context is secure", () => {
    vi.stubGlobal("isSecureContext", true);
    vi.stubGlobal("navigator", withCamera);

    expect(cameraUnavailableError()).toBeNull();
  });
});
