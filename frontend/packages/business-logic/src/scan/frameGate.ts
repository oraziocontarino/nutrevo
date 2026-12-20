/**
 * When a frame is worth reading — and, now that the sweep replaced the hold,
 * nothing else.
 *
 * Pure, platform free, and the reason the whole feature is affordable. The
 * optical reader on the device is free but not cheap — it is the busiest thing
 * on the phone while it runs — and the refinement behind it costs real money.
 * Both are spent only on frames that can repay them.
 *
 * ## What a frame looks like here
 *
 * Never pixels. The camera component, which is the only thing on either platform
 * that can touch a video stream, reduces each frame to **sixty-four brightness
 * values** — an eight by eight grey thumbnail — and hands those over. That is
 * enough to answer the two questions below and far too little to be a picture of
 * anybody's kitchen: it is also why this file compiles identically for a browser
 * and for a phone.
 *
 * ## The two refusals
 *
 *  - **Too dark.** Nothing legible survives in a frame this dim, so reading it
 *    can only return nothing.
 *  - **No contrast.** A white wall is perfectly lit and perfectly empty. Print is
 *    dark on light; a frame whose cells are all the same brightness has no print
 *    in it, whatever the brightness is.
 *
 * ## Why there is no third one any more
 *
 * There was: **moving**, refused because a frame read mid-sweep came back with
 * torn letters. On a cylinder that was the defect, not the cure — the correct
 * gesture *is* turning the tin, so a hand doing exactly what the protocol asks
 * collected nothing. The sweep (SCAN-SWEEP.md, «Il protocollo nuovo») keeps
 * frames **while they move**: motion blur is weeded out by the per-bucket
 * sharpness ranking in `useOcrScan.ts` — which compares frames from the same
 * slice of time, so the sharpest of a bucket beats the steadiest of it — and by
 * the central band of `band.ts`, which cuts away the print the curvature smears
 * sideways. A gate cannot tell a slow honest turn from a shake; a ranking
 * measured on the frame itself can.
 *
 * ## The history of this file's two deaths
 *
 * The first half was the machine of stillness — `observeFrame`, a 900 ms window,
 * an `armed` that fired one burst and then disarmed. Whoever held a tin still got
 * **one** reading and never a second, and the screen said «Sto leggendo…». That
 * was deleted with the defect it caused, and the trigger became a declared
 * countdown (`scanPhase.ts`, `useOcrScan.ts`). The second half was this file's
 * `previous` parameter and its drift measure: it taught the reader to stand
 * still, and on a can standing still never covers the recipe. Now this file says
 * only what a frame **is**, and whoever collects decides what to make of it.
 */

/**
 * Under this average brightness nothing legible survives.
 *
 * **Twenty-five, and the forty it replaces is the defect that shipped.** Forty
 * was read as «darker than a lit room», which is true of a room and false of a
 * frame: what reaches this function is not the room, it is what the camera's
 * automatic exposure decided to make of it. Point a phone at a glossy tin under
 * a ceiling light and the reflection is the brightest thing in the scene, so the
 * exposure is set for the reflection and everything that is not the reflection
 * is pushed into the shadows. Modelled frame by frame, an ordinary wet-food tin
 * on a dark worktop comes out at a mean of **31** — refused, every frame, for the
 * whole session, while its label is perfectly legible on screen and `tesseract`
 * reads it without complaint. That one number is why the first report of this
 * feature was «nothing happened».
 *
 * Twenty-five is where the floor belongs, because it is the only thing the mean
 * can honestly detect: a lens against a pocket or under a thumb measures under
 * twenty, and nothing else does. Judging whether there is print in the frame is
 * `MIN_LUMA_SPREAD`'s business, not this one's.
 */
export const MIN_MEAN_LUMA = 25;

/**
 * The least difference between the darkest and the brightest cell for there to
 * be anything in front of the camera at all.
 *
 * **It does not measure print, and the comment that said it did was wrong.** Each
 * of the sixty-four cells is the average of a sixty-fourth of the frame, which on
 * a pack held at arm's length is several lines of text: the ink and the label
 * average together inside the cell and come out as one midtone. What survives the
 * reduction is *layout* — a dark brand band, the edge of the tin against the
 * worktop, a photograph of the food — and layout is what this number can see.
 *
 * So the question it is allowed to ask is the modest one: is the camera looking
 * at a thing, or at a wall. Eight, because a genuinely flat field — a wall, a
 * worktop, the inside of a pocket — measures under five once each cell has
 * averaged the sensor noise away, and the dullest real pack measured over ten.
 * The eighteen it replaces was taken from a cardboard box with a black brand band
 * across the top, which is the one subject that never fails; a uniform tin
 * measured **nineteen**, one point of margin, and a tin photographed slightly
 * differently would have fallen through.
 *
 * Letting a frame through costs nothing that matters: the reading itself runs on
 * the device and is free. The only thing that costs money is the refinement, and
 * that is guarded by `textGate.ts`, which judges the words — which is a thing it
 * can actually see.
 */
export const MIN_LUMA_SPREAD = 8;

/** What a frame is, as far as this file is concerned. */
export type Luma = readonly number[];

/**
 * What a frame can be.
 *
 * `clear` deliberately does **not** mean «still», «sharp» or «good»: it means
 * «there is a lit thing with print on it in front of the camera». Whether this
 * particular frame earns one of the twelve places in the collection is decided
 * by the bucket ranking in `useOcrScan.ts`, which is where sharpness is actually
 * measured (`sharpness.ts`) — this file only sees a 8×8 thumbnail and cannot
 * tell an in-focus frame from a soft one.
 */
export type FrameVerdict = "too_dark" | "no_contrast" | "clear";

function mean(values: Luma): number {
  if (values.length === 0) return 0;
  let total = 0;
  for (const value of values) total += value;

  return total / values.length;
}

function spread(values: Luma): number {
  if (values.length === 0) return 0;
  let low = Number.POSITIVE_INFINITY;
  let high = Number.NEGATIVE_INFINITY;
  for (const value of values) {
    if (value < low) low = value;
    if (value > high) high = value;
  }

  return high - low;
}

/**
 * What this frame is, on its own, with no history.
 *
 * There used to be a `previous` argument, and the verdict of a frame depended on
 * how far the framing had drifted since the one before it. That comparison is
 * gone with the stillness it served: in a sweep every frame is compared with the
 * frames of its own time bucket by *sharpness*, a property of the single frame
 * (`sharpnessOf`), so this function needs no neighbour to answer its two
 * questions.
 */
export function frameVerdict(current: Luma): FrameVerdict {
  if (mean(current) < MIN_MEAN_LUMA) return "too_dark";
  if (spread(current) < MIN_LUMA_SPREAD) return "no_contrast";

  return "clear";
}
