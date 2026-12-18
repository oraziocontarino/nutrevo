/**
 * When a frame is worth reading, and when the hand has stopped moving.
 *
 * Pure, platform free, and the reason the whole feature is affordable. The optical
 * reader on the device is free but not cheap — it is the busiest thing on the
 * phone while it runs — and the refinement behind it costs real money. Both are
 * spent only on frames that can repay them.
 *
 * ## What a frame looks like here
 *
 * Never pixels. The camera component, which is the only thing on either platform
 * that can touch a video stream, reduces each frame to **sixty-four brightness
 * values** — an eight by eight grey thumbnail — and hands those over. That is
 * enough to answer the three questions below and far too little to be a picture of
 * anybody's kitchen: it is also why this file compiles identically for a browser
 * and for a phone.
 *
 * ## The three refusals
 *
 *  - **Too dark.** Nothing legible survives in a frame this dim, so reading it can
 *    only return nothing.
 *  - **No contrast.** A white wall is perfectly lit and perfectly empty. Print is
 *    dark on light; a frame whose cells are all the same brightness has no print
 *    in it, whatever the brightness is.
 *  - **Moving.** A frame read mid-sweep comes back with torn letters, which are
 *    the *worst* possible input: they do not look like any other reading of the
 *    same box, so they poison the agreement downstream instead of adding to it.
 *
 * ## Il mestiere è cambiato, e per questo manca metà del file
 *
 * Qui dentro c'era anche la macchina dell'immobilità: `observeFrame`, una
 * finestra di 900 ms, e un `armed` che faceva partire una lettura e poi si
 * disarmava. **Era l'innesco, ed è stato il difetto**: chi teneva ferma una
 * lattina otteneva una raffica sola, e se quella non bastava non ne otteneva mai
 * una seconda — niente in volo e niente che sarebbe successo, con sullo schermo
 * «Sto leggendo…». Adesso l'innesco è un conto alla rovescia dichiarato
 * (`scanPhase.ts`, `useOcrScan.ts`) e questo file fa **solo** il filtro di
 * qualità: dice com'è un fotogramma, e chi raccoglie decide che farsene.
 */

/**
 * Under this average brightness nothing legible survives.
 *
 * **Twenty-five, and the forty it replaces is the defect that shipped.** Forty was
 * read as «darker than a lit room», which is true of a room and false of a frame:
 * what reaches this function is not the room, it is what the camera's automatic
 * exposure decided to make of it. Point a phone at a glossy tin under a ceiling
 * light and the reflection is the brightest thing in the scene, so the exposure is
 * set for the reflection and everything that is not the reflection is pushed into
 * the shadows. Modelled frame by frame, an ordinary wet-food tin on a dark worktop
 * comes out at a mean of **31** — refused, every frame, for the whole session,
 * while its label is perfectly legible on screen and `tesseract` reads it without
 * complaint. That one number is why the first report of this feature was «nothing
 * happened».
 *
 * Twenty-five is where the floor belongs, because it is the only thing the mean
 * can honestly detect: a lens against a pocket or under a thumb measures under
 * twenty, and nothing else does. Judging whether there is print in the frame is
 * `MIN_LUMA_SPREAD`'s business, not this one's.
 */
export const MIN_MEAN_LUMA = 25;

/**
 * The least difference between the darkest and the brightest cell for there to be
 * anything in front of the camera at all.
 *
 * **It does not measure print, and the comment that said it did was wrong.** Each
 * of the sixty-four cells is the average of a sixty-fourth of the frame, which on
 * a pack held at arm's length is several lines of text: the ink and the label
 * average together inside the cell and come out as one midtone. What survives the
 * reduction is *layout* — a dark brand band, the edge of the tin against the
 * worktop, a photograph of the food — and layout is what this number can see.
 *
 * So the question it is allowed to ask is the modest one: is the camera looking at
 * a thing, or at a wall. Eight, because a genuinely flat field — a wall, a worktop,
 * the inside of a pocket — measures under five once each cell has averaged the
 * sensor noise away, and the dullest real pack measured over ten. The eighteen it
 * replaces was taken from a cardboard box with a black brand band across the top,
 * which is the one subject that never fails; a uniform tin measured **nineteen**,
 * one point of margin, and a tin photographed slightly differently would have
 * fallen through.
 *
 * Letting a frame through costs nothing that matters: the reading itself runs on
 * the device and is free. The only thing that costs money is the refinement, and
 * that is guarded by `textGate.ts`, which judges the words — which is a thing it
 * can actually see.
 */
export const MIN_LUMA_SPREAD = 8;

/**
 * How much the picture may drift, per cell, and still count as still.
 *
 * Averaged over the sixty-four cells, so a single cell flickering does not count
 * as movement while a real sweep across the pack does.
 *
 * **Twelve, because six was the noise of a sensor nobody was holding.** Six out of
 * 255 is what a phone lying on a table produces frame to frame, and a phone lying
 * on a table is not the subject. A hand aiming at a tin a span away moves the
 * framing by about one per cent of its width between two frames a quarter of a
 * second apart — the camera is polled four times a second — and modelled over
 * thousands of frames that lands at a median of two and a **ninetieth percentile
 * of between five and nine**, depending on how close the hand is. Six sits inside
 * that distribution, so roughly half the chances to read were thrown away, and
 * they were thrown away silently.
 *
 * Twelve is above the ninetieth percentile of every hold measured and below the
 * ninetieth of a framing genuinely being swept onto something else, which is
 * fifteen. It is deliberately set at a percentile and not at a maximum: the gate
 * already requires **four consecutive frames** under the threshold, so one twitch
 * costs the window anyway, and a threshold chosen at the hand's worst frame would
 * have to be so high that a sweep would pass it.
 *
 * And the asymmetry is on purpose. A frame let through early is read on the
 * device, for free, and the reading is then refused by `textGate.ts` if it says
 * nothing new. A frame refused is a reader standing still in front of a tin while
 * nothing at all happens.
 */
export const MAX_STILL_DRIFT = 12;

/** What a frame is, as far as this file is concerned. */
export type Luma = readonly number[];

/** What a frame can be. */
export type FrameVerdict = "too_dark" | "no_contrast" | "moving" | "still";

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

/** Mean absolute difference, cell by cell. Infinite when the shapes disagree. */
function drift(current: Luma, previous: Luma): number {
  if (current.length === 0 || current.length !== previous.length) {
    return Number.POSITIVE_INFINITY;
  }

  let total = 0;
  for (const [index, value] of current.entries()) {
    total += Math.abs(value - (previous[index] ?? 0));
  }

  return total / current.length;
}

/**
 * What this frame is, given the one before it.
 *
 * The first frame of a run has no predecessor and is **moving**, never still:
 * there is nothing to compare it to, and calling it still would read on the very
 * frame the camera opened on, before anybody had aimed at anything.
 */
export function frameVerdict(
  current: Luma,
  previous: Luma | null,
): FrameVerdict {
  if (mean(current) < MIN_MEAN_LUMA) return "too_dark";
  if (spread(current) < MIN_LUMA_SPREAD) return "no_contrast";
  if (previous === null) return "moving";

  return drift(current, previous) <= MAX_STILL_DRIFT ? "still" : "moving";
}
