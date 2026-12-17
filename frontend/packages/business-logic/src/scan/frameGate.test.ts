/**
 * When is it worth reading a frame at all, and when has the hand stopped moving.
 *
 * Both answers are pure and both are here, because they are the whole reason this
 * feature is affordable: the optical reader is free but not cheap, and the
 * refinement behind it is neither. A frame read while the phone is still moving
 * produces torn letters, and letters that are torn differently every time are the
 * worst possible input — they look like new text, so they buy a new refinement.
 */
import { describe, expect, it } from "vitest";
import {
  frameVerdict,
  initialStillness,
  observeFrame,
  STILLNESS_WINDOW_MS,
} from "./frameGate.js";

/** A frame whose cells all hold the same brightness. */
const flat = (value: number): readonly number[] =>
  Array.from({ length: 64 }, () => value);

/**
 * A frame with print on it: half the cells dark, half bright. Any real label
 * looks roughly like this once it is reduced to eight by eight.
 */
const printed = (shift = 0): readonly number[] =>
  Array.from({ length: 64 }, (_unused, index) =>
    (index + shift) % 2 === 0 ? 30 : 210,
  );

/** The same framing, nudged by `drift` on every cell. */
const nudged = (base: readonly number[], drift: number): readonly number[] =>
  base.map((value) => Math.min(255, value + drift));

describe("frameVerdict", () => {
  it("refuses a frame too dark to hold readable print", () => {
    expect(frameVerdict(flat(10), null)).toBe("too_dark");
  });

  it("refuses a frame with nothing on it, however bright", () => {
    // A white wall is perfectly lit and perfectly empty. Reading it costs the same
    // as reading a label and can only return nothing.
    expect(frameVerdict(flat(200), null)).toBe("no_contrast");
  });

  it("calls the first printed frame moving, because nothing can be still yet", () => {
    // Stillness is a comparison, and there is nothing to compare the first frame
    // to. Calling it still would read every frame the camera ever opened on.
    expect(frameVerdict(printed(), null)).toBe("moving");
  });

  it("calls a frame that barely changed still", () => {
    expect(frameVerdict(printed(), nudged(printed(), 2))).toBe("still");
  });

  it("calls a frame that changed a lot moving", () => {
    // The framing swung onto a different part of the box.
    expect(frameVerdict(printed(), printed(1))).toBe("moving");
  });
});

describe("observeFrame", () => {
  /** Feeds a run of frames and reports how many times a read was asked for. */
  function run(frames: readonly { luma: readonly number[]; at: number }[]): {
    reads: number;
    lastReadAt: number | null;
  } {
    let state = initialStillness;
    let reads = 0;
    let lastReadAt: number | null = null;

    for (const frame of frames) {
      const step = observeFrame(state, frame);
      state = step.state;
      if (step.shouldRead) {
        reads += 1;
        lastReadAt = frame.at;
      }
    }

    return { reads, lastReadAt };
  }

  it("asks for nothing while the hand is still moving", () => {
    // A burst of frames, every one of them framed somewhere else: this is what
    // holding a phone up to a shelf looks like for the first second.
    const frames = Array.from({ length: 12 }, (_unused, index) => ({
      luma: printed(index),
      at: index * 100,
    }));

    expect(run(frames).reads).toBe(0);
  });

  it("asks once, and only once, when the framing settles", () => {
    const steady = printed();
    // Four hundred milliseconds of waving, then the hand stops and stays stopped
    // for well over the window.
    const frames = [
      ...Array.from({ length: 4 }, (_unused, index) => ({
        luma: printed(index),
        at: index * 100,
      })),
      ...Array.from({ length: 20 }, (_unused, index) => ({
        luma: nudged(steady, index % 2),
        at: 400 + index * 100,
      })),
    ];

    const { reads, lastReadAt } = run(frames);

    expect(reads).toBe(1);
    // Not before the window has fully elapsed from the first still frame.
    expect(lastReadAt).not.toBeNull();
    expect((lastReadAt ?? 0) - 400).toBeGreaterThanOrEqual(STILLNESS_WINDOW_MS);
  });

  it("does not ask again while the framing stays still", () => {
    const steady = printed();
    const frames = Array.from({ length: 60 }, (_unused, index) => ({
      luma: steady,
      at: index * 100,
    }));

    // Six seconds of a phone resting against a box is one reading, not sixty.
    expect(run(frames).reads).toBe(1);
  });

  it("asks again once the framing has moved and settled on something else", () => {
    const first = printed();
    const second = printed(1);
    const frames = [
      ...Array.from({ length: 15 }, (_unused, index) => ({
        luma: first,
        at: index * 100,
      })),
      // Moved onto the next box...
      ...Array.from({ length: 4 }, (_unused, index) => ({
        luma: printed(index),
        at: 1500 + index * 100,
      })),
      // ...and settled there.
      ...Array.from({ length: 15 }, (_unused, index) => ({
        luma: second,
        at: 1900 + index * 100,
      })),
    ];

    expect(run(frames).reads).toBe(2);
  });

  it("never asks for a frame too dark or too empty to read, however still", () => {
    const frames = Array.from({ length: 40 }, (_unused, index) => ({
      luma: flat(8),
      at: index * 100,
    }));

    // A phone face down on a table is perfectly still. It is the case this whole
    // gate exists for.
    expect(run(frames).reads).toBe(0);
  });
});
