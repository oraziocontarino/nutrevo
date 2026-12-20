/**
 * The central band of a frame: the only part of a cylinder worth reading.
 *
 * ## Why the band exists
 *
 * The reader turns a tin. The print that faces the camera sits in the middle of
 * the picture; what reaches the sides of the framing is the same label wrapping
 * away from the lens, compressed by the curvature into letters no recogniser
 * reads reliably. Those edge pixels cost more than a tighter crop saves, for one
 * reason: `mergeReadings.ts` decides by **agreement**, and a smear of curved
 * print comes back as a *different* near-word from every frame of the sweep. If
 * they ever agree by chance — the same two letters cut the same way twice — the
 * merge promotes garbage into the text we pay to refine. Words cannot agree
 * across frames what they were never allowed to see.
 *
 * Cutting to the central band removes the jury's bad evidence. It costs one
 * `drawImage` per reading (`ocr.ts` on the web), and the print that rotates into
 * the front — which is all of it, given a slow enough turn — is still seen,
 * later, by the frames that had it centred. That is the whole sweep protocol in
 * one rectangle.
 *
 * ## Why this is here and not in `ocr.ts`
 *
 * The arithmetic is platform-free and must be testable; the canvas that applies
 * it lives in the web twin, where Metro never looks (CLAUDE.md, «una differenza
 * di piattaforma non cambia la firma, cambia il file»). One rectangle computed
 * from `BAND_WIDTH_RATIO`, and the only two call sites — the drawing and the
 * bench — read the same numbers.
 */

/**
 * How wide the band is, as a fraction of the frame's width.
 *
 * Fifty-five per cent, which leaves about a quarter of the framing to curl away
 * on each side: enough front label to read a line of print at a time, little
 * enough that the curved edges — where a real `tesseract` emits its worst
 * near-words — never reach it. The full frame is never lost: `capture()` keeps
 * the whole crop, and this is a per-reading slice of it, not a re-framing.
 */
export const BAND_WIDTH_RATIO = 0.55;

/** A rectangle, in the pixel coordinates of the frame it was cut from. */
export interface BandRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * The central band of a `width × height` frame: full height, centred, whole pixels.
 *
 * Whole pixels on purpose — a fractional `drawImage` source rectangle makes the
 * browser resample the band before it reaches the recogniser, and a resample we
 * did not ask for is a second opinion on our own crop.
 *
 * A degenerate frame (zero, negative, or one pixel wide) answers a band that is
 * never outside the frame; zero where it cannot honestly be anything else. The
 * caller draws what it is given and reads nothing from a frame that had nothing.
 */
export function bandCropOf(width: number, height: number): BandRect {
  const safeWidth = Math.max(0, Math.floor(width));
  const safeHeight = Math.max(0, Math.floor(height));
  const bandWidth = Math.min(
    safeWidth,
    Math.round(safeWidth * BAND_WIDTH_RATIO),
  );

  return {
    x: Math.floor((safeWidth - bandWidth) / 2),
    y: 0,
    width: bandWidth,
    height: safeHeight,
  };
}
