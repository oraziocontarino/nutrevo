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
 *  - **Moving.** A frame read mid-sweep comes back with torn letters, and torn
 *    letters are the *worst* possible input: they do not look like the previous
 *    reading, so they defeat the «has the text changed» guard downstream and buy a
 *    refinement every single time. A still frame is not an optimisation here, it
 *    is a correctness condition.
 */

/**
 * How long the framing has to hold still before a frame is taken.
 *
 * Nine hundred milliseconds. It is chosen from the two ways this can feel broken,
 * and it is the widest gap between them:
 *
 *  - **Too short** and the reading is taken while the hand is still settling. The
 *    measurements that exist on how people aim a phone at a thing put the
 *    settling at roughly half a second after the gross movement stops, so
 *    anything under about six hundred milliseconds spends money on blur.
 *  - **Too long** and the screen looks dead. A second is about where a person
 *    holding a phone against a box stops believing anything is happening and
 *    starts moving again — which resets the window, and the feature never fires
 *    at all.
 *
 * Nine hundred sits above the first and under the second, and it is deliberately
 * nearer the slow end: a reading that arrives late is merely late, while a reading
 * taken early is wrong *and* paid for.
 */
export const STILLNESS_WINDOW_MS = 900;

/**
 * Under this average brightness nothing legible survives. Out of 255, so this is
 * roughly «darker than a lit room», not «dark».
 */
export const MIN_MEAN_LUMA = 40;

/**
 * The least difference between the darkest and the brightest cell for the frame to
 * contain print. Print is contrast; a flat field is a wall, a table or a thumb.
 */
export const MIN_LUMA_SPREAD = 18;

/**
 * How much the picture may drift, per cell, and still count as still.
 *
 * Averaged over the sixty-four cells, so a single cell flickering does not count
 * as movement while a real sweep across the box does. Six out of 255 is about two
 * per cent: the noise an ordinary phone sensor produces frame to frame without
 * anybody touching it.
 */
export const MAX_STILL_DRIFT = 6;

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

/**
 * What the watcher remembers between frames.
 *
 * `armed` is the part that is easy to leave out and expensive to leave out: once a
 * reading has been taken, the framing is still *by definition* for as long as the
 * phone stays where it is, and without this the gate would fire on every frame
 * from then on. It re-arms when the framing moves, which is the honest definition
 * of «the reader is now looking at something else».
 */
export interface StillnessState {
  readonly previous: Luma | null;
  readonly stillSince: number | null;
  readonly armed: boolean;
}

export const initialStillness: StillnessState = {
  previous: null,
  stillSince: null,
  armed: true,
};

/** One frame, with the instant it was captured. */
export interface ObservedFrame {
  readonly luma: Luma;
  readonly at: number;
}

export interface StillnessStep {
  readonly state: StillnessState;
  /** True on the one frame that closes a full window of stillness. */
  readonly shouldRead: boolean;
}

/**
 * Feeds one frame to the watcher.
 *
 * Driven by the frames themselves rather than by a timer, which is what makes the
 * whole thing testable without a clock: a test hands it a run of frames with the
 * instants it chooses and reads off how many times a reading was asked for.
 */
export function observeFrame(
  state: StillnessState,
  frame: ObservedFrame,
): StillnessStep {
  const verdict = frameVerdict(frame.luma, state.previous);

  if (verdict !== "still") {
    return {
      state: {
        previous: frame.luma,
        stillSince: null,
        // Movement is what gives the gate its next shot: the reader has aimed
        // somewhere else, so whatever is read next is genuinely new.
        armed: true,
      },
      shouldRead: false,
    };
  }

  const stillSince = state.stillSince ?? frame.at;
  const held = frame.at - stillSince;

  if (!state.armed || held < STILLNESS_WINDOW_MS) {
    return {
      state: { previous: frame.luma, stillSince, armed: state.armed },
      shouldRead: false,
    };
  }

  return {
    state: { previous: frame.luma, stillSince, armed: false },
    shouldRead: true,
  };
}
