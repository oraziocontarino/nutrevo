/**
 * The hook that spends the money, and the three rules that stop it.
 *
 * The pure halves are proved next door — `frameGate.test.ts` for «has the hand
 * stopped», `textGate.test.ts` for «is this reading new». What is left here is
 * what only the hook can get wrong: that a burst of frames buys **one** call and
 * not twelve, that the call carries the **last** reading and not the first, and
 * that a barcode turning up mid-flight wins and the refinement in the air is
 * abandoned.
 *
 * No test here waits for anything. The clock is Vitest's, the frames carry the
 * instants the test chooses, and every promise is driven to its end on purpose.
 */
import { act, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  installFetch,
  json,
  problem,
  renderHookWithStore,
  type RecordedRequest,
} from "../test/harness.js";
import { STILLNESS_WINDOW_MS } from "./frameGate.js";
import { useOcrScan, type CapturedFrame } from "./useOcrScan.js";

/** A frame with print on it, so the frame gate lets it through. */
const printed = (shift = 0): readonly number[] =>
  Array.from({ length: 64 }, (_unused, index) =>
    (index + shift) % 2 === 0 ? 30 : 210,
  );

/** A frame too dark to hold anything. */
const dark: readonly number[] = Array.from({ length: 64 }, () => 8);

const REFINEMENT = {
  text: "Purina One Adult Chicken",
  brand: "Purina One",
  name: "Adult Chicken",
  confidence: 0.92,
};

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(0);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Mounts the hook with a reader the test drives. */
function mount(options: {
  readonly read?: (uri: string) => Promise<string | null>;
  readonly route?: (request: RecordedRequest) => Response | undefined;
  readonly enabled?: boolean;
  readonly prepare?: () => Promise<"ready" | "absent" | "unavailable">;
}) {
  const calls = installFetch(options.route ?? (() => json(REFINEMENT)));

  const read =
    options.read ?? (async () => "PURlNA 0NE ADUIT CHICKEN crocchette gatto");

  const rendered = renderHookWithStore(() =>
    useOcrScan({
      enabled: options.enabled ?? true,
      recognize: read,
      // A reader that is simply there, unless the test is about one that is not.
      // The platform's own would try to fetch `tesseract.js` over a network no
      // test has.
      prepare: options.prepare ?? (async () => "ready"),
    }),
  );

  return { ...rendered, calls };
}

/** The refinement calls among everything the client sent. */
const refinements = (calls: readonly RecordedRequest[]) =>
  calls.filter((call) => call.path === "/api/scan/refinements");

/** Feeds a run of frames, moving the clock to each one's instant. */
async function feed(
  onFrame: (frame: CapturedFrame) => void,
  frames: readonly { luma: readonly number[]; at: number; uri?: string }[],
) {
  for (const frame of frames) {
    vi.setSystemTime(frame.at);
    await act(async () => {
      onFrame({
        luma: frame.luma,
        capture: () => frame.uri ?? `data:frame-${String(frame.at)}`,
      });
      await Promise.resolve();
    });
  }
}

/** Four frames of waving, then a framing held well past the still window. */
const steadyBurst = (): readonly { luma: readonly number[]; at: number }[] => {
  const steady = printed();
  return [
    ...Array.from({ length: 4 }, (_unused, index) => ({
      luma: printed(index),
      at: index * 100,
    })),
    ...Array.from({ length: 20 }, (_unused, index) => ({
      luma: steady,
      at: 400 + index * 100,
    })),
  ];
};

describe("useOcrScan", () => {
  it("buys nothing while the hand is still moving", async () => {
    const { result, calls } = mount({});

    await feed(
      result.current.onFrame,
      Array.from({ length: 12 }, (_unused, index) => ({
        luma: printed(index),
        at: index * 100,
      })),
    );

    expect(refinements(calls)).toHaveLength(0);
  });

  it("buys exactly one refinement for a burst that settles", async () => {
    const { result, calls } = mount({});
    const steady = printed();

    await feed(result.current.onFrame, [
      ...Array.from({ length: 4 }, (_unused, index) => ({
        luma: printed(index),
        at: index * 100,
      })),
      ...Array.from({ length: 20 }, (_unused, index) => ({
        luma: steady,
        at: 400 + index * 100,
      })),
    ]);

    await waitFor(() => {
      expect(refinements(calls)).toHaveLength(1);
    });
  });

  it("reads the frame that ends the still window, not the one that began it", () => {
    // The debounce is trailing, and that is the whole point of it: the first
    // frames of a still run are the blurriest, because the hand is still
    // settling. A leading debounce would reliably buy the worst frame of every
    // burst, at full price.
    const read = vi.fn(
      async (_uri: string) => "PURlNA 0NE ADUIT CHICKEN crocchette gatto",
    );
    const { result } = mount({ read });
    const steady = printed();

    return feed(
      result.current.onFrame,
      Array.from({ length: 20 }, (_unused, index) => ({
        luma: steady,
        at: index * 100,
      })),
    ).then(() => {
      expect(read).toHaveBeenCalledTimes(1);
      // Stillness can only be measured from the second frame, so the window runs
      // from 100 and closes at 1000.
      expect(read.mock.calls.at(0)?.[0]).toBe("data:frame-1000");
    });
  });

  it("never reads a frame too dark to hold text", async () => {
    const read = vi.fn(async () => "PURlNA 0NE ADUIT CHICKEN crocchette");
    const { result, calls } = mount({ read });

    // A phone face down on a table is perfectly still, forever.
    await feed(
      result.current.onFrame,
      Array.from({ length: 40 }, (_unused, index) => ({
        luma: dark,
        at: index * 100,
      })),
    );

    expect(read).not.toHaveBeenCalled();
    expect(refinements(calls)).toHaveLength(0);
  });

  it("does not pay twice for the same unmoved box", async () => {
    const { result, calls } = mount({});
    const steady = printed();

    // Still for six seconds: one reading, and the frame gate stays disarmed.
    await feed(
      result.current.onFrame,
      Array.from({ length: 60 }, (_unused, index) => ({
        luma: steady,
        at: index * 100,
      })),
    );

    await waitFor(() => {
      expect(refinements(calls)).toHaveLength(1);
    });
  });

  it("lets the barcode win and abandons the refinement in flight", async () => {
    // The refinement is held open until the test releases it, so the barcode
    // genuinely arrives while it is in the air.
    let release: (value: Response) => void = () => undefined;
    const held = new Promise<Response>((resolve) => {
      release = resolve;
    });

    const { result, calls } = mount({
      route: () => undefined,
    });
    // Replace the route with the held one.
    const heldCalls = installFetch(() => held as unknown as Response);
    calls.length = 0;

    const steady = printed();
    await feed(
      result.current.onFrame,
      Array.from({ length: 20 }, (_unused, index) => ({
        luma: steady,
        at: index * 100,
      })),
    );

    await waitFor(() => {
      expect(refinements(heldCalls)).toHaveLength(1);
    });

    // The barcode arrives: a barcode is exact, a reading is probable.
    act(() => {
      result.current.abandon();
    });

    release(json(REFINEMENT));
    await act(async () => {
      await Promise.resolve();
    });

    // The answer landed, and the hook ignored it: nothing is proposed.
    expect(result.current.preview).toBeNull();
    expect(result.current.suggestion).toBeNull();
  });

  it("stops reading altogether once the barcode has won", async () => {
    const read = vi.fn(async () => "PURlNA 0NE ADUIT CHICKEN crocchette");
    const { result } = mount({ read });

    act(() => {
      result.current.abandon();
    });

    const steady = printed();
    await feed(
      result.current.onFrame,
      Array.from({ length: 20 }, (_unused, index) => ({
        luma: steady,
        at: index * 100,
      })),
    );

    // The code is already being looked up. Reading the box is now pure cost.
    expect(read).not.toHaveBeenCalled();
  });

  it("reads nothing at all where the installation has no refinement", async () => {
    const read = vi.fn(async () => "PURlNA 0NE ADUIT CHICKEN crocchette");
    const { result, calls } = mount({ read, enabled: false });

    const steady = printed();
    await feed(
      result.current.onFrame,
      Array.from({ length: 20 }, (_unused, index) => ({
        luma: steady,
        at: index * 100,
      })),
    );

    // Not «read it and show the raw text»: a reading nobody can tidy is our noise,
    // and the barcode path is complete without it. Nothing is downloaded either.
    expect(read).not.toHaveBeenCalled();
    expect(refinements(calls)).toHaveLength(0);
  });

  it("proposes nothing when the server was not sure enough", async () => {
    const { result } = mount({
      route: () =>
        json({
          text: "Purina One Adult Chicken",
          brand: null,
          name: null,
          confidence: 0.4,
        }),
    });

    const steady = printed();
    await feed(
      result.current.onFrame,
      Array.from({ length: 20 }, (_unused, index) => ({
        luma: steady,
        at: index * 100,
      })),
    );

    await waitFor(() => {
      expect(result.current.preview).toBe("Purina One Adult Chicken");
    });
    // The tidied text is shown, because that is what was asked for. No brand is,
    // because the server refused to vouch for one.
    expect(result.current.suggestion).toBeNull();
  });

  it("goes quiet and stops reading when the refinement refuses", async () => {
    const read = vi.fn(async () => "PURlNA 0NE ADUIT CHICKEN crocchette gatto");
    const { result } = mount({
      read,
      route: () => problem(503, "ai_unavailable"),
    });

    const steady = printed();
    await feed(
      result.current.onFrame,
      Array.from({ length: 20 }, (_unused, index) => ({
        luma: steady,
        at: index * 100,
      })),
    );

    await waitFor(() => {
      expect(read).toHaveBeenCalledTimes(1);
    });

    // Moving on to another box must not try again: one refusal is this
    // installation telling us it cannot do this.
    await feed(result.current.onFrame, [
      ...Array.from({ length: 4 }, (_unused, index) => ({
        luma: printed(index),
        at: 3000 + index * 100,
      })),
      ...Array.from({ length: 20 }, (_unused, index) => ({
        luma: printed(1),
        at: 3400 + index * 100,
      })),
    ]);

    expect(read).toHaveBeenCalledTimes(1);
    expect(result.current.preview).toBeNull();
  });

  it("holds still for the whole window before it reads", async () => {
    const read = vi.fn(async () => "PURlNA 0NE ADUIT CHICKEN crocchette");
    const { result } = mount({ read });
    const steady = printed();

    // The first frame has nothing to be compared with, so the window can only
    // start at the second one.
    await feed(result.current.onFrame, [
      { luma: steady, at: 0 },
      { luma: steady, at: 100 },
      { luma: steady, at: 100 + STILLNESS_WINDOW_MS - 1 },
    ]);
    expect(read).not.toHaveBeenCalled();

    await feed(result.current.onFrame, [
      { luma: steady, at: 100 + STILLNESS_WINDOW_MS },
    ]);
    expect(read).toHaveBeenCalledTimes(1);
  });
});

/**
 * The viewfinder has to say what is happening.
 *
 * This is the half of the feature that was missing, and the reason the first
 * report of it could not be diagnosed: the gates were refusing every frame and
 * the screen looked exactly like a screen that was working.
 */
describe("what the viewfinder says", () => {
  it("asks for a steady hand while the framing moves", async () => {
    const { result } = mount({});

    await feed(
      result.current.onFrame,
      Array.from({ length: 4 }, (_unused, index) => ({
        luma: printed(index),
        at: index * 250,
      })),
    );

    expect(result.current.status).toBe("hold_still");
  });

  it("says it is too dark rather than nothing at all", async () => {
    const { result } = mount({});

    await feed(result.current.onFrame, [{ luma: dark, at: 0 }]);

    expect(result.current.status).toBe("too_dark");
  });

  it("says the reader is being got ready, then that it is reading", async () => {
    let release: (() => void) | undefined;
    const ready = new Promise<void>((resolve) => {
      release = resolve;
    });
    const { result } = mount({
      prepare: async () => {
        await ready;
        return "ready";
      },
    });

    await feed(result.current.onFrame, steadyBurst());
    expect(result.current.status).toBe("preparing");

    await act(async () => {
      release?.();
      await ready;
    });
    await waitFor(() => {
      expect(result.current.status).not.toBe("preparing");
    });
  });

  it("says so when the reader will not load, instead of waiting forever", async () => {
    // `tesseract.js` fetches its engine and its Italian dictionary from a network
    // that may be out. Today that failure is caught, turned into «no text in this
    // frame», and repeated silently for as long as the reader keeps aiming.
    const { result } = mount({ prepare: async () => "unavailable" });

    await feed(result.current.onFrame, steadyBurst());

    await waitFor(() => {
      expect(result.current.status).toBe("unavailable");
    });
  });

  it("says nothing at all where there is no reader on this platform", async () => {
    const { result } = mount({ prepare: async () => "absent" });

    await feed(result.current.onFrame, steadyBurst());

    await waitFor(() => {
      expect(result.current.status).toBe("idle");
    });
  });
});
