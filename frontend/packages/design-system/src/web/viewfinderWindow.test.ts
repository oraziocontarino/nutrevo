/**
 * The window the reader sees and the picture we read must be the same rectangle.
 *
 * The defect this is written against is the one you cannot see in a screenshot:
 * the component drew a window, told the reader «put the label here», and then
 * handed the recogniser the whole scene — table, hands, shelf, the lot. The crop
 * and the drawing were two different numbers in two different languages, CSS and
 * TypeScript, and nothing held them together.
 *
 * So the geometry lives in one object, both the stylesheet's custom properties and
 * the crop are **derived** from it, and these tests prove the derivation by moving
 * the object and watching both move. A test that merely asserted «the crop is 78%»
 * would be the third copy of the number.
 */
import { describe, expect, it } from "vitest";
import {
  VIEWFINDER_WINDOW,
  viewfinderCrop,
  viewfinderWindowStyle,
  type ViewfinderWindow,
} from "./viewfinderWindow";

/** A square-ish preview with the video at exactly the element's size. */
const SIMPLE = {
  elementWidth: 400,
  elementHeight: 600,
  videoWidth: 400,
  videoHeight: 600,
  remPx: 16,
} as const;

describe("the drawn window and the read crop are one rectangle", () => {
  it("crops what the window covers, when the picture is not scaled", () => {
    const crop = viewfinderCrop(SIMPLE);

    // 78% of 400 is 312, under the 22rem cap of 352; 3:2 makes it 208 tall.
    expect(crop).toEqual({ x: 44, y: 196, width: 312, height: 208 });
  });

  it("moves the stylesheet and the crop together when the geometry changes", () => {
    // The proof that there are not two numbers: one object drives both, so a
    // narrower window narrows the picture we read by exactly as much.
    const narrow: ViewfinderWindow = {
      ...VIEWFINDER_WINDOW,
      inlineFraction: 0.5,
    };

    expect(
      viewfinderWindowStyle(narrow)["--nv-BarcodeScanner-window-inline"],
    ).toContain("50%");
    expect(viewfinderCrop(SIMPLE, narrow)?.width).toBe(200);
  });

  it("follows the shape of the window, not a shape of its own", () => {
    const square: ViewfinderWindow = { ...VIEWFINDER_WINDOW, aspectRatio: 1 };

    expect(
      viewfinderWindowStyle(square)["--nv-BarcodeScanner-window-aspect"],
    ).toBe("1");
    const crop = viewfinderCrop(SIMPLE, square);
    expect(crop?.width).toBe(crop?.height);
  });

  it("honours the rem cap, as the stylesheet's min() does", () => {
    // A wide preview: 78% would be 1560, and the cap holds the window at 22rem.
    const crop = viewfinderCrop({
      ...SIMPLE,
      elementWidth: 2000,
      videoWidth: 2000,
    });

    expect(crop?.width).toBe(352);
  });

  it("reads through `object-fit: cover` instead of ignoring it", () => {
    // The one mistake that would quietly crop the wrong part of the picture: the
    // element is tall, the stream is wide, so the browser scales the video up and
    // cuts its sides off. A crop computed in element coordinates would land left
    // of the window.
    const crop = viewfinderCrop({
      elementWidth: 400,
      elementHeight: 600,
      videoWidth: 1920,
      videoHeight: 1080,
      remPx: 16,
    });

    // cover scale is 600/1080 = 0.5555…, so 312 css px are 561.6 video px.
    expect(crop?.width).toBe(562);
    expect(crop?.height).toBe(374);
    expect(crop?.x).toBe(679);
  });

  it("answers null rather than a nonsense rectangle before the first frame", () => {
    expect(
      viewfinderCrop({ ...SIMPLE, videoWidth: 0, videoHeight: 0 }),
    ).toBeNull();
  });
});
