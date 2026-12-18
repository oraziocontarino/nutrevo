/**
 * What the viewfinder says, and when.
 *
 * The rule under every case here: the line describes **what is happening**, never
 * the machinery and never a fault the reader cannot act on. «Avvicinati» is a
 * thing to do; «no_contrast» is a thing we measured.
 */
import { describe, expect, it } from "vitest";
import { viewfinderStatus } from "./viewfinderStatus.js";

const base = {
  enabled: true,
  reader: "ready",
  isReading: false,
  frame: null,
} as const;

describe("viewfinderStatus", () => {
  it("says nothing where this installation cannot read at all", () => {
    // Not a fault, so not a sentence: a feature an installation does not have is
    // not something to apologise for in a viewfinder.
    expect(viewfinderStatus({ ...base, enabled: false })).toBe("idle");
    expect(viewfinderStatus({ ...base, reader: "absent" })).toBe("idle");
  });

  it("says the reader is being got ready while it is being downloaded", () => {
    expect(viewfinderStatus({ ...base, reader: "preparing" })).toBe(
      "preparing",
    );
  });

  it("says it is still coming before it says it is not coming", () => {
    /*
     * «Lento» and «rotto» are different sentences and the screen could only say
     * the second — after saying nothing at all for as long as the wait lasted.
     * A first download of four megabytes on a shop's network is slow and is
     * going to work, and a reader who is told nothing about it puts the phone
     * down well before it arrives.
     */
    expect(viewfinderStatus({ ...base, reader: "preparing_slowly" })).toBe(
      "preparing_slowly",
    );
  });

  it("puts a slow reader above the reading it is holding up", () => {
    expect(
      viewfinderStatus({
        ...base,
        reader: "preparing_slowly",
        isReading: true,
        frame: "still",
      }),
    ).toBe("preparing_slowly");
  });

  it("says so out loud when the reader did not load", () => {
    // The silence this replaces is the defect: the reader failed to download, the
    // screen said nothing, and nobody — reader or author — could tell that from
    // «it is working».
    expect(viewfinderStatus({ ...base, reader: "unavailable" })).toBe(
      "unavailable",
    );
  });

  it("asks for more light when the frame is too dark", () => {
    expect(viewfinderStatus({ ...base, frame: "too_dark" })).toBe("too_dark");
  });

  it("asks the reader to come closer when there is nothing in the frame", () => {
    expect(viewfinderStatus({ ...base, frame: "no_contrast" })).toBe(
      "move_closer",
    );
  });

  it("asks for a steady hand while the framing is moving", () => {
    expect(viewfinderStatus({ ...base, frame: "moving" })).toBe("hold_still");
  });

  it("says it is reading, both while the frame is still and while a call is out", () => {
    expect(viewfinderStatus({ ...base, frame: "still" })).toBe("reading");
    expect(viewfinderStatus({ ...base, isReading: true })).toBe("reading");
  });

  it("puts the reader being got ready above the reading it is being got ready for", () => {
    // Both are true on the first still frame. «Sto preparando il lettore» is the
    // one that explains the wait; «sto leggendo» would promise a reading that has
    // not begun.
    expect(
      viewfinderStatus({
        ...base,
        reader: "preparing",
        isReading: true,
        frame: "still",
      }),
    ).toBe("preparing");
  });

  /**
   * «Non riesco a leggere» is not «tieni fermo», and until now the screen had no
   * way to say the first. A reader holding a tin perfectly still while the
   * recogniser gets nothing off it was told «sto leggendo…», for ever.
   */
  it("says it cannot read the label, rather than that it is still reading it", () => {
    expect(viewfinderStatus({ ...base, frame: "still", illegible: true })).toBe(
      "illegible",
    );
    expect(
      viewfinderStatus({ ...base, frame: "still", illegible: false }),
    ).toBe("reading");
  });

  it("does not let a past failure hide what the frame is doing wrong now", () => {
    // The framing has moved on, or the light has gone: those are things the
    // reader can act on this instant, and they outrank the last burst's verdict.
    expect(
      viewfinderStatus({ ...base, frame: "moving", illegible: true }),
    ).toBe("hold_still");
    expect(
      viewfinderStatus({ ...base, frame: "too_dark", illegible: true }),
    ).toBe("too_dark");
  });

  it("does not say it cannot read while it is reading", () => {
    expect(
      viewfinderStatus({ ...base, isReading: true, illegible: true }),
    ).toBe("reading");
  });
});
