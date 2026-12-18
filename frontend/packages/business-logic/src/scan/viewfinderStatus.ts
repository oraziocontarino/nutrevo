/**
 * The one line the viewfinder shows, as a key.
 *
 * ## Why this exists
 *
 * Because it did not, and that cost a reader a scan nobody could explain. Somebody
 * held a tin in front of the camera and **nothing happened**: no reading, no
 * sentence, no request reaching the server, nothing on the screen that
 * distinguished «I am working» from «I am broken». The frame gate was refusing
 * every frame for a reason it knew perfectly well and told no one.
 *
 * So this file is the correction of the experience and the diagnosis at the same
 * time, which is the only reason it earns its place: from now on a reader who
 * reports «non è successo niente» reports it already diagnosed, because the line
 * they were looking at says which of the gates was shut.
 *
 * ## The rules the words obey
 *
 *  - **Keys, never sentences.** `business-logic` does not know Italian; the app
 *    cuts the key against `@nutrevo/i18n`. The lint enforces it, and so does the
 *    direction of the arrows in `CLAUDE.md`.
 *  - **The outcome, never the machinery.** `move_closer` is something the reader
 *    can do. `no_contrast` is something we measured, and would be a code with
 *    extra steps.
 *  - **Never an error code, and never a fault the reader did not cause.** The one
 *    bad-news key here, `unavailable`, exists because a reader who waits forever
 *    deserves to be told that waiting will not help.
 *  - **Silence where there is genuinely nothing to say.** An installation with no
 *    optical reader is not a fault to announce; it is a feature that is not there,
 *    and `idle` is the honest answer.
 */
import type { FrameVerdict } from "./frameGate.js";

/**
 * Where the device's optical reader is.
 *
 * `absent` and `unavailable` are not the same thing, and keeping them apart is the
 * whole reason this is not a boolean. `absent` is a platform that has no reader to
 * load — nothing failed, and saying anything would be describing a machine the
 * reader is not operating. `unavailable` is a reader that exists, was asked for,
 * and did not arrive: the engine and its dictionary come down from a network that
 * may be out, and that silence is a thing to say out loud.
 */
export type ReaderPhase =
  | "unknown"
  | "preparing"
  /**
   * Still coming, and taking long enough that saying nothing is a lie of
   * omission. Separate from `preparing` because the two deserve different
   * sentences: the first is a wait nobody notices, the second is a wait
   * somebody is about to give up on.
   */
  | "preparing_slowly"
  | "ready"
  | "absent"
  | "unavailable";

/** What the viewfinder is saying. One key, translated by the app. */
export type ViewfinderStatus =
  | "idle"
  | "preparing"
  | "preparing_slowly"
  | "unavailable"
  | "too_dark"
  | "move_closer"
  | "hold_still"
  | "illegible"
  | "reading";

export interface ViewfinderInput {
  /** Whether this installation reads the front of a pack at all. */
  readonly enabled: boolean;
  readonly reader: ReaderPhase;
  /** A reading or a refinement is in flight. */
  readonly isReading: boolean;
  /** What the last frame was, or `null` before the first one arrives. */
  readonly frame: FrameVerdict | null;
  /**
   * The last burst was read and came back with nothing usable.
   *
   * It is a separate input and not a verdict of `frameGate.ts` because the gate
   * cannot know it: the gate judges the picture, and this is what happened
   * *after* the picture was judged good enough and handed to the recogniser.
   *
   * It exists because «non riesco a leggere» and «tieni fermo» are different
   * sentences and the screen could only say the second. A reader holding a tin
   * perfectly still in front of a recogniser that gets nothing off it was told
   * «sto leggendo…», and then told it again, for as long as they stood there.
   * Cleared the moment the framing moves: the next pack is owed a fresh start.
   */
  readonly illegible?: boolean;
}

/**
 * The order matters and is the argument of this file.
 *
 * Several of these are true at once on the frame that ends a still window — the
 * reader is being fetched, a reading is in flight, and the frame is still — and
 * the one shown is the one that explains the wait the reader is actually in.
 */
export function viewfinderStatus(input: ViewfinderInput): ViewfinderStatus {
  // Nothing is read here, so nothing is said. See `ReaderPhase`.
  if (!input.enabled || input.reader === "absent") return "idle";

  // Before the outcome of a reading: a reader that is not coming makes every
  // other line a lie, including a cheerful «tieni fermo».
  if (input.reader === "unavailable") return "unavailable";

  // Above `isReading`, because on the first still frame both are true and this is
  // the one that says why it is taking so long.
  if (input.reader === "preparing") return "preparing";

  // Same place in the order once the wait is long enough to need explaining:
  // it is still the thing holding everything else up.
  if (input.reader === "preparing_slowly") return "preparing_slowly";

  if (input.isReading) return "reading";

  if (input.frame === null) return "idle";

  switch (input.frame) {
    case "too_dark":
      return "too_dark";
    // Nothing in the frame survived the reduction to an eight by eight thumbnail,
    // which on a pack means the pack is too small in it. «Avvicinati» is the one
    // thing the reader can do about that.
    case "no_contrast":
      return "move_closer";
    case "moving":
      return "hold_still";
    case "still":
      // The framing is good and the last attempt at it produced nothing: the
      // reader is doing their part and the print is simply too small or too far,
      // and «avvicinati» is the one thing left that helps. Below `moving` and
      // `too_dark` on purpose — those are about the frame in front of us now,
      // this is about the one before it.
      if (input.illegible ?? false) return "illegible";

      // The still window has closed and the frame is on its way to the reader:
      // `isReading` has not been set yet in the same tick, and the reader should
      // not see «tieni fermo» at the moment we stopped needing them to.
      return "reading";
  }
}
