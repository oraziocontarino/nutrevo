/**
 * Which of several frames is in focus.
 *
 * ## Why the frame gate's thumbnail cannot answer this
 *
 * `frameGate.ts` reads an 8×8 grey thumbnail, and that is the right size for the
 * questions it asks — is there light, is there a thing in front of the camera,
 * has the hand stopped. It is the wrong size for this one by an order of
 * magnitude. Each of its sixty-four cells is the average of a sixty-fourth of the
 * frame, which on a pack at arm's length is several lines of print: the ink and
 * the paper average together inside the cell and come out as one midtone. Blur
 * destroys **edges** and nothing else, and at 8×8 there are no edges left to
 * destroy — a frame and the same frame thrown out of focus measure identically.
 *
 * So the platform hands over a second, bigger grey grid, taken from the crop that
 * is actually going to be read, and this file measures that.
 *
 * ## The measure, and why this one
 *
 * **The variance of the Laplacian.** For every interior cell, four times itself
 * minus its four neighbours — a discrete second derivative, which is zero on any
 * smooth gradient and large wherever brightness turns a corner. The variance of
 * that over the grid is the classic focus measure, and it is the right one here
 * for a reason that matters more than its pedigree: it answers *more edge energy
 * or less*, which is exactly and only what defocus changes. It does not care
 * whether the pack is dark or pale, which the mean would, nor whether the label
 * is busy or plain, which a plain contrast measure would.
 *
 * It is a **relative** number and this file never compares it with a threshold.
 * Nothing here says «this frame is sharp enough»: it says «this frame is sharper
 * than that one», which is the only question a burst needs answered. A threshold
 * would be a number tuned on one phone's sensor, and this one is not.
 */

/**
 * The side of the grey grid the platform draws from the crop.
 *
 * Sixty-four. The crop is handed to the recogniser around sixteen hundred pixels
 * across, so one cell is roughly twenty-five pixels — about the stroke-to-stroke
 * distance of a brand name on a pack held a span away, which is to say the finest
 * structure that blur can take from us and we would miss. Finer than that and the
 * grid starts measuring sensor noise, which blur does *not* remove and which
 * would therefore make a noisy frame score as a sharp one.
 */
export const DETAIL_SIDE = 64;

/**
 * How much edge energy this grid holds. Bigger is sharper; the unit means nothing.
 *
 * `0` for anything this cannot answer — a flat field, or a grid that is not the
 * square it was promised. Zero is the right answer rather than an exception: the
 * caller is choosing among frames, and a frame that cannot be scored simply never
 * wins.
 */
export function sharpnessOf(
  detail: readonly number[],
  side: number = DETAIL_SIDE,
): number {
  if (side < 3 || detail.length !== side * side) return 0;

  let total = 0;
  let totalSquares = 0;
  let count = 0;

  for (let row = 1; row < side - 1; row += 1) {
    for (let column = 1; column < side - 1; column += 1) {
      const at = row * side + column;
      const laplacian =
        4 * (detail[at] ?? 0) -
        (detail[at - side] ?? 0) -
        (detail[at + side] ?? 0) -
        (detail[at - 1] ?? 0) -
        (detail[at + 1] ?? 0);
      total += laplacian;
      totalSquares += laplacian * laplacian;
      count += 1;
    }
  }

  if (count === 0) return 0;

  const mean = total / count;

  return Math.max(0, totalSquares / count - mean * mean);
}
