/** @vitest-environment jsdom */
/**
 * The sweep guide, as decoration — which is exactly the part a test can hold.
 *
 * The static white frame taught the wrong gesture (`docs/tech/SCAN-SWEEP.md`):
 * on a cylinder the gathering happens **while turning**, and the fixed square
 * said «hold still inside me». The animated cylinder replaces it, and an
 * animation is the one thing jsdom cannot see — the keyframes, the turn
 * duration and the reduced-motion fallback are stylesheet facts, checked by
 * reading `BarcodeScanner.css` and by the live page. What *is* provable here,
 * and what this file holds down, is everything else:
 *
 *  - the guide exists, inline, as an `svg`, in place of the old corner frame;
 *  - it is pure decoration: inside the `aria-hidden` viewfinder, and with no
 *    control, no role and no focusable thing anywhere in the overlay;
 *  - it sits **on top of** the window, never instead of it — the window is
 *    still drawn from `viewfinderWindow.ts` and the crop does not care about
 *    this file;
 *  - the band it draws is `sweepGuide.ts`'s own number, the one that mirrors
 *    `BAND_WIDTH_RATIO` in `business-logic/src/scan/band.ts`;
 *  - the words (`statusLabel`, `centreLabel`, the countdown, the hint) stay
 *    outside the overlay, exactly where they were.
 */
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SWEEP_GUIDE } from "../sweepGuide";
import { BarcodeScanner } from "./BarcodeScanner";

const PROPS = {
  onDetected: () => undefined,
  onError: () => undefined,
  isActive: false,
  videoLabel: "Inquadratura della fotocamera",
  hintLabel: "Inquadra il codice a barre sulla confezione",
  statusLabel: "Ruota lentamente la confezione",
  centreLabel: "L'analisi partirà a breve…",
  countdownLabel: "3",
  countdownHint: "Ruota lentamente la confezione nel riquadro",
} as const;

/** Renders the scanner and returns its viewfinder overlay, loudly. */
function renderViewfinder(): HTMLElement {
  render(<BarcodeScanner {...PROPS} />);
  const frame = document.querySelector<HTMLElement>(
    ".nv-BarcodeScanner-viewfinder",
  );
  if (frame === null) throw new Error("no .nv-BarcodeScanner-viewfinder");
  return frame;
}

describe("the sweep guide replaces the static frame", () => {
  afterEach(cleanup);

  it("draws the cylinder as one inline svg, and no longer the corner frame", () => {
    const frame = renderViewfinder();

    expect(frame.querySelector("svg.nv-BarcodeScanner-guide")).not.toBeNull();
    expect(frame.querySelectorAll(".nv-BarcodeScanner-corner")).toHaveLength(0);
  });

  it("sits on the window rather than replacing it", () => {
    const frame = renderViewfinder();
    const guide = frame.querySelector("svg.nv-BarcodeScanner-guide");
    const windowBox = frame.querySelector(".nv-BarcodeScanner-window");

    // The crop geometry is `viewfinderWindow.ts`'s alone; the guide is drawn
    // on top of the rectangle it declares, so deleting the guide must not
    // move a pixel of the window.
    expect(windowBox).not.toBeNull();
    expect(guide?.parentElement).toBe(windowBox);
  });

  it("draws the reader band from the design system's own 0.55", () => {
    const frame = renderViewfinder();
    const band = frame.querySelector(".nv-BarcodeScanner-guideBand");

    expect(band).not.toBeNull();
    // Decorative mirroring, not a compiled link: `band.ts` owns the algorithm
    // number, this module owns the drawn one, and they must be said to match.
    expect(SWEEP_GUIDE.bandRatio).toBe(0.55);
    expect(band?.getAttribute("x")).toBe(String(SWEEP_GUIDE.band.x));
    expect(band?.getAttribute("width")).toBe(String(SWEEP_GUIDE.band.width));
    expect(band?.getAttribute("height")).toBe(String(SWEEP_GUIDE.viewHeight));
  });

  it("carries the turn as two marks and one direction arrow", () => {
    const frame = renderViewfinder();

    expect(
      frame.querySelectorAll(".nv-BarcodeScanner-guideMark").length,
    ).toBeGreaterThanOrEqual(2);
    expect(frame.querySelector(".nv-BarcodeScanner-guideArrow")).not.toBeNull();
  });
});

describe("the overlay stays pure decoration", () => {
  afterEach(cleanup);

  it("hides the whole viewfinder from assistive technology", () => {
    expect(renderViewfinder().getAttribute("aria-hidden")).toBe("true");
  });

  it("contains no control, no role and nothing focusable", () => {
    const frame = renderViewfinder();
    const interactive = frame.querySelectorAll(
      "button, a, input, select, textarea, [tabindex], [role], [aria-label]",
    );

    expect(interactive).toHaveLength(0);
  });

  it("keeps every word outside itself", () => {
    const frame = renderViewfinder();
    const status = document.querySelector(
      '[role="status"].nv-BarcodeScanner-status',
    );
    const centre = document.querySelector(
      '[role="status"].nv-BarcodeScanner-centre',
    );
    const countdown = document.querySelector(".nv-BarcodeScanner-countdown");
    const hint = document.querySelector(".nv-BarcodeScanner-hint");

    expect(status?.textContent).toBe(PROPS.statusLabel);
    expect(centre?.textContent).toBe(PROPS.centreLabel);
    expect(
      countdown?.querySelector(".nv-BarcodeScanner-countdownNumber")
        ?.textContent,
    ).toBe(PROPS.countdownLabel);
    expect(hint?.textContent).toBe(PROPS.hintLabel);
    // Announced, and therefore not decoration: none of these may be swallowed
    // into the aria-hidden overlay.
    for (const line of [status, centre, countdown, hint]) {
      expect(line === null || frame.contains(line)).toBe(false);
    }
  });
});
