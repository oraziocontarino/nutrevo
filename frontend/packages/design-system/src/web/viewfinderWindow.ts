/**
 * The viewfinder window, declared once for the stylesheet and for the crop.
 *
 * ## The defect this file is the answer to
 *
 * `BarcodeScanner` draws a window over the picture and tells the reader to put
 * the label inside it. Then it handed the text recogniser **the whole frame** —
 * the table, the hands, the shelf, the wall behind. We asked for one thing and
 * read another, and the reader had no way to know: the recogniser came back with
 * the noise of a room, the text gate downstream refused it, and the viewfinder
 * said «sto leggendo…» for as long as anybody kept aiming.
 *
 * ## Why the numbers live here and not in the CSS
 *
 * Because they have to be read by two languages. The window's size is a
 * stylesheet's business, and the crop is arithmetic on a canvas; written twice
 * they agree until somebody tunes one of them. So the geometry is **one object**,
 * the custom properties the stylesheet reads are *built* from it, and
 * `viewfinderCrop` is computed from the same object. The stylesheet declares no
 * literal of its own, which is what makes the coupling real rather than
 * documented: delete the inline properties and the window collapses, loudly.
 *
 * This file touches no DOM and imports nothing but a type: it is arithmetic, so a
 * test can ask it questions without a browser.
 */
import type { CSSProperties } from "react";

/** The shape of the free window, in the terms the stylesheet uses. */
export interface ViewfinderWindow {
  /** How much of the preview's width the window takes, before the cap. */
  readonly inlineFraction: number;
  /**
   * The cap, in rem. A code is read from close up; past this the window stops
   * growing and the reader comes nearer instead, which is what puts the print on
   * enough pixels to be read.
   */
  readonly inlineMaxRem: number;
  /** Width over height. A pack's front, and a barcode, are both wider than tall. */
  readonly aspectRatio: number;
}

/**
 * The window as it is drawn today: `min(78%, 22rem)`, three by two.
 *
 * Unchanged from the stylesheet it replaces — this file moves the numbers, it
 * does not retune them. The one change of behaviour is that the crop now obeys
 * them too.
 */
export const VIEWFINDER_WINDOW: ViewfinderWindow = {
  inlineFraction: 0.78,
  inlineMaxRem: 22,
  aspectRatio: 3 / 2,
};

/** A rectangle of the video, in the video's own pixels. */
export interface CropRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** What the component measures before it can place the window. */
export interface ViewfinderBox {
  /** The preview element's size, in CSS pixels. */
  readonly elementWidth: number;
  readonly elementHeight: number;
  /** The stream's own size, in its own pixels. */
  readonly videoWidth: number;
  readonly videoHeight: number;
  /** What one rem is worth here, so the cap can be compared with the rest. */
  readonly remPx: number;
}

/**
 * The two custom properties `BarcodeScanner.css` reads.
 *
 * Named rather than a loose record so that a stylesheet renamed without its
 * TypeScript stops the typecheck, which is the only part of this coupling a
 * compiler can hold on to. The rest is held by the test next door.
 */
export interface ViewfinderWindowStyle extends CSSProperties {
  readonly "--nv-BarcodeScanner-window-inline": string;
  readonly "--nv-BarcodeScanner-window-aspect": string;
}

/**
 * The custom properties the stylesheet reads, built from the geometry.
 *
 * Set inline on the component's root, which is the only way a TypeScript
 * constant can reach a CSS rule without a build step. The stylesheet declares no
 * fallback for either: a window that silently kept working from a hard coded
 * default would be the second copy of the number all over again.
 */
export function viewfinderWindowStyle(
  window: ViewfinderWindow = VIEWFINDER_WINDOW,
): ViewfinderWindowStyle {
  // Trimmed, because 0.78 × 100 is 78.00000000000001 in binary floating point
  // and that is not a thing to write into a stylesheet.
  const percent = Number((window.inlineFraction * 100).toFixed(4));

  return {
    "--nv-BarcodeScanner-window-inline": `min(${String(percent)}%, ${String(
      window.inlineMaxRem,
    )}rem)`,
    "--nv-BarcodeScanner-window-aspect": String(window.aspectRatio),
  };
}

/**
 * The part of the stream the reader was asked to fill.
 *
 * `null` before there is a stream to crop — a video element reports a size of
 * zero until its first frame, and a rectangle derived from zero is a lie with
 * four numbers in it.
 *
 * **`object-fit: cover` is accounted for, and that is the part that is easy to
 * get wrong.** The preview is tall and the stream is wide, so the browser scales
 * the picture up until it covers the element and cuts the sides off. A crop
 * computed in element coordinates would land well to the left of the window the
 * reader is looking at, and the mistake would be invisible: the recogniser would
 * simply read the wrong part of the scene and come back with nothing.
 */
export function viewfinderCrop(
  box: ViewfinderBox,
  window: ViewfinderWindow = VIEWFINDER_WINDOW,
): CropRect | null {
  if (
    box.videoWidth <= 0 ||
    box.videoHeight <= 0 ||
    box.elementWidth <= 0 ||
    box.elementHeight <= 0
  ) {
    return null;
  }

  const capPx = window.inlineMaxRem * box.remPx;
  const cssWidth = Math.min(box.elementWidth * window.inlineFraction, capPx);
  const uncappedHeight = cssWidth / window.aspectRatio;
  const { width: windowWidth, height: windowHeight } =
    uncappedHeight <= box.elementHeight
      ? { width: cssWidth, height: uncappedHeight }
      : {
          width: box.elementHeight * window.aspectRatio,
          height: box.elementHeight,
        };

  // `cover`: the larger of the two ratios, so neither side is left uncovered.
  const cover = Math.max(
    box.elementWidth / box.videoWidth,
    box.elementHeight / box.videoHeight,
  );

  const width = Math.min(box.videoWidth, Math.round(windowWidth / cover));
  const height = Math.min(box.videoHeight, Math.round(windowHeight / cover));

  return {
    // The window is centred in the element and the picture is centred under it,
    // so the crop is centred in the stream. Nothing else here depends on that,
    // which is why `place-items: center` in the stylesheet is load bearing and
    // says so.
    x: Math.max(0, Math.round((box.videoWidth - windowWidth / cover) / 2)),
    y: Math.max(0, Math.round((box.videoHeight - windowHeight / cover) / 2)),
    width,
    height,
  };
}
