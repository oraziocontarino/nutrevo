/**
 * The hook that spends the money, and the four rules that stop it.
 *
 * The pure halves are proved next door — `frameGate.test.ts` for «has the hand
 * stopped», `sharpness.test.ts` for «which of these frames is in focus»,
 * `mergeReadings.test.ts` for «what did the readings agree on», `textGate.test.ts`
 * for «is this worth paying for». What is left here is what only the hook can get
 * wrong: that a burst of frames buys **one** call and not twelve, that it reads
 * the **sharpest** frames of the burst and not the most recent, that the call
 * carries what the readings agreed on, and that a barcode turning up mid-flight
 * wins and the refinement in the air is abandoned.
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
import { DETAIL_SIDE } from "./sharpness.js";
import type { Reading } from "./ocrContract.js";
import {
  BURST_FRAMES,
  PREPARE_DEADLINE_MS,
  PREPARE_SLOW_MS,
  READ_DEADLINE_MS,
  useOcrScan,
  type CapturedFrame,
  type CapturedPicture,
} from "./useOcrScan.js";

/** A frame with print on it, so the frame gate lets it through. */
const printed = (shift = 0): readonly number[] =>
  Array.from({ length: 64 }, (_unused, index) =>
    (index + shift) % 2 === 0 ? 30 : 210,
  );

/** A frame too dark to hold anything. */
const dark: readonly number[] = Array.from({ length: 64 }, () => 8);

/**
 * The detail grid of a capture, with as much edge energy as `focus` asks for.
 *
 * Monotone on purpose: a bigger `focus` is a sharper picture, so a test can say
 * which frame of a burst ought to win without knowing what the measure computes.
 */
const detailOf = (focus: number): readonly number[] =>
  Array.from({ length: DETAIL_SIDE * DETAIL_SIDE }, (_unused, index) =>
    (index % DETAIL_SIDE) % 3 === 0 ? 128 - focus : 128 + focus,
  );

/** A reading, as the recogniser hands it over. */
const says = (text: string, confidence = 90): Reading => ({
  text,
  words: text
    .split(/\s+/)
    .filter((word) => word.length > 0)
    .map((word) => ({ text: word, confidence })),
});

const RAW = "PURlNA 0NE ADUIT CHICKEN crocchette gatto";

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
  readonly read?: (uri: string) => Promise<Reading | null>;
  readonly route?: (request: RecordedRequest) => Response | undefined;
  readonly enabled?: boolean;
  readonly prepare?: () => Promise<"ready" | "absent" | "unavailable">;
}) {
  const calls = installFetch(options.route ?? (() => json(REFINEMENT)));

  const read = options.read ?? (async () => says(RAW));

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

interface FedFrame {
  readonly luma: readonly number[];
  readonly at: number;
  readonly uri?: string;
  readonly focus?: number;
}

/** Feeds a run of frames, moving the clock to each one's instant. */
async function feed(
  onFrame: (frame: CapturedFrame) => void,
  frames: readonly FedFrame[],
) {
  for (const frame of frames) {
    vi.setSystemTime(frame.at);
    await act(async () => {
      const picture: CapturedPicture = {
        imageUri: frame.uri ?? `data:frame-${String(frame.at)}`,
        detail: detailOf(frame.focus ?? 40),
      };
      onFrame({ luma: frame.luma, capture: () => picture });
      await Promise.resolve();
    });
  }
}

/**
 * Four frames of waving, then a framing held long enough to close the still
 * window **and** fill a whole burst behind it.
 */
const steadyBurst = (): readonly FedFrame[] => {
  const steady = printed();

  return [
    ...Array.from({ length: 4 }, (_unused, index) => ({
      luma: printed(index),
      at: index * 100,
    })),
    ...Array.from({ length: 24 }, (_unused, index) => ({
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

    await feed(result.current.onFrame, steadyBurst());

    await waitFor(() => {
      expect(refinements(calls)).toHaveLength(1);
    });
  });

  it("reads several frames of the burst and still buys one refinement", async () => {
    // The user's idea, without the video: one frame is a gamble, so a handful are
    // kept — but the refinement is what costs money, and it stays at one.
    const read = vi.fn(async () => says(RAW));
    const { result, calls } = mount({ read });

    await feed(result.current.onFrame, steadyBurst());

    await waitFor(() => {
      expect(refinements(calls)).toHaveLength(1);
    });
    expect(read.mock.calls.length).toBeGreaterThan(1);
  });

  it("reads the sharpest frames of the burst, not the most recent", async () => {
    // The whole reason the burst exists. The last frame is no more likely to be
    // in focus than any other — it is merely the one that happened to be there
    // when the window closed, which is what the old single capture took.
    const read = vi.fn(async (_uri: string) => says(RAW));
    const { result } = mount({ read });
    const steady = printed();

    const focusByIndex = [20, 90, 15, 10, 25, 12];
    await feed(result.current.onFrame, [
      { luma: steady, at: 0 },
      ...Array.from({ length: 10 }, (_unused, index) => ({
        luma: steady,
        at: 100 + index * 100,
      })),
      // The still window closes at 1000; from there on each frame is captured.
      ...focusByIndex.map((focus, index) => ({
        luma: steady,
        at: 1100 + index * 100,
        uri: `data:focus-${String(focus)}`,
        focus,
      })),
    ]);

    await waitFor(() => {
      expect(read).toHaveBeenCalled();
    });
    const asked = read.mock.calls.map((call) => call[0]);
    expect(asked).toContain("data:focus-90");
    // The last frame the burst captured — the one the old single capture would
    // have taken — is the blurriest, and it loses.
    expect(asked).not.toContain("data:focus-10");
  });

  it("sends what the readings agreed on, not the last one that arrived", async () => {
    // Two frames of the same tin. They agree on three words and disagree on the
    // brand, each reading it its own wrong way and neither sure of it.
    const readings = [
      says("PURlNA ONE ADULT CHICKEN", 55),
      says("PURINA ONE ADULT CHICKEN", 55),
    ];
    let next = 0;
    const { result, calls } = mount({
      read: async () => readings[next++] ?? null,
    });

    await feed(result.current.onFrame, steadyBurst());

    await waitFor(() => {
      expect(refinements(calls)).toHaveLength(1);
    });
    const sent: unknown = refinements(calls).at(0)?.body;
    const text =
      typeof sent === "object" && sent !== null
        ? String(Reflect.get(sent, "text"))
        : "";
    // What both frames saw survives; the two spellings neither frame was sure of
    // do not. The old code would have sent one of them, whichever arrived last.
    expect(text).toBe("ONE ADULT CHICKEN");
  });

  it("never reads a frame too dark to hold text", async () => {
    const read = vi.fn(async () => says(RAW));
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

    // Still for six seconds: one burst, and the frame gate stays disarmed.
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

    const { result, calls } = mount({ route: () => undefined });
    const heldCalls = installFetch(() => held as unknown as Response);
    calls.length = 0;

    await feed(result.current.onFrame, steadyBurst());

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
    const read = vi.fn(async () => says(RAW));
    const { result } = mount({ read });

    act(() => {
      result.current.abandon();
    });

    await feed(result.current.onFrame, steadyBurst());

    // The code is already being looked up. Reading the box is now pure cost.
    expect(read).not.toHaveBeenCalled();
  });

  it("reads nothing at all where the installation has no refinement", async () => {
    const read = vi.fn(async () => says(RAW));
    const { result, calls } = mount({ read, enabled: false });

    await feed(result.current.onFrame, steadyBurst());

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

    await feed(result.current.onFrame, steadyBurst());

    await waitFor(() => {
      expect(result.current.preview).toBe("Purina One Adult Chicken");
    });
    // The tidied text is shown, because that is what was asked for. No brand is,
    // because the server refused to vouch for one.
    expect(result.current.suggestion).toBeNull();
  });

  it("goes quiet and stops reading when the refinement refuses", async () => {
    const read = vi.fn(async () => says(RAW));
    const { result } = mount({
      read,
      route: () => problem(503, "ai_unavailable"),
    });

    await feed(result.current.onFrame, steadyBurst());

    await waitFor(() => {
      expect(read.mock.calls.length).toBeGreaterThan(0);
    });
    const afterFirstBurst = read.mock.calls.length;

    // Moving on to another box must not try again: one refusal is this
    // installation telling us it cannot do this.
    await feed(result.current.onFrame, [
      ...Array.from({ length: 4 }, (_unused, index) => ({
        luma: printed(index),
        at: 4000 + index * 100,
      })),
      ...Array.from({ length: 24 }, (_unused, index) => ({
        luma: printed(1),
        at: 4400 + index * 100,
      })),
    ]);

    expect(read).toHaveBeenCalledTimes(afterFirstBurst);
    expect(result.current.preview).toBeNull();
  });

  it("holds still for the whole window before it captures anything", async () => {
    const read = vi.fn(async () => says(RAW));
    const { result } = mount({ read });
    const steady = printed();

    // The first frame has nothing to be compared with, so the window can only
    // start at the second one; the burst then needs its own frames behind it.
    await feed(result.current.onFrame, [
      { luma: steady, at: 0 },
      { luma: steady, at: 100 },
      { luma: steady, at: 999 },
    ]);
    expect(read).not.toHaveBeenCalled();

    await feed(
      result.current.onFrame,
      Array.from({ length: BURST_FRAMES }, (_unused, index) => ({
        luma: steady,
        at: 1000 + index * 100,
      })),
    );
    await waitFor(() => {
      expect(read).toHaveBeenCalled();
    });
  });
});

/**
 * The viewfinder has to say what is happening.
 *
 * This is the half of the feature that was missing, and the reason the first
 * report of it could not be diagnosed: the gates were refusing every frame and
 * the screen looked exactly like a screen that was working.
 */
/**
 * The identity of `onFrame`, which is a camera that stays open.
 *
 * `BarcodeScanner` lists its frame callback among an effect's dependencies, so
 * a new identity tears the camera down and opens it again. `enabled` comes from
 * `GET /api/capabilities`, which answers **after** mount: it flips from false to
 * true a moment after the screen appears, and the camera was being restarted
 * right then, every single time. On WebKit the interrupted `play()` rejects and
 * the screen said «la fotocamera non è disponibile».
 */
describe("the frame callback", () => {
  it("keeps the same identity when the installation's capabilities arrive", () => {
    installFetch(() => json(REFINEMENT));
    // Hoisted, because the real screen passes neither: they default to the
    // platform's own module-level functions, which never change identity. An
    // inline arrow here would be the test making its own churn and then
    // measuring it.
    const recognize = async () => says(RAW);
    const prepare = async () => "ready" as const;

    const rendered = renderHookWithStore(
      (props: { readonly enabled: boolean }) =>
        useOcrScan({ enabled: props.enabled, recognize, prepare }),
      { initialProps: { enabled: false } },
    );

    const before = rendered.result.current.onFrame;
    rendered.rerender({ enabled: true });

    expect(rendered.result.current.onFrame).toBe(before);
  });
});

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

  /**
   * The wait that could not end.
   *
   * `prepareRecognizer` downloads a WebAssembly engine and a dictionary. A
   * request that is *refused* rejects and was handled; one that is **blocked** —
   * a browser's own shields, a shop with one bar — neither resolves nor rejects,
   * and the screen said «sto preparando il lettore…» for ever while the hook
   * stayed busy and dropped every frame after it. This is almost certainly what
   * the first report of this feature actually was.
   */
  it("says it is being slow, then gives up, instead of waiting for ever", async () => {
    const { result } = mount({
      prepare: async () => new Promise<"ready">(() => undefined),
    });

    await feed(result.current.onFrame, steadyBurst());
    expect(result.current.status).toBe("preparing");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(PREPARE_SLOW_MS);
    });
    expect(result.current.status).toBe("preparing_slowly");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(PREPARE_DEADLINE_MS - PREPARE_SLOW_MS);
    });
    expect(result.current.status).toBe("unavailable");
  });

  it("lets the reader be tried again without throwing the scan away", async () => {
    // Telling somebody it is broken and giving them nothing to do is worse than
    // saying nothing. The way out is one button, and it must not restart the
    // barcode scan underneath it.
    let attempts = 0;
    const { result } = mount({
      prepare: async () => {
        attempts += 1;

        return attempts === 1 ? "unavailable" : "ready";
      },
    });

    await feed(result.current.onFrame, steadyBurst());
    await waitFor(() => {
      expect(result.current.status).toBe("unavailable");
    });

    act(() => {
      result.current.retryReader();
    });

    await feed(
      result.current.onFrame,
      steadyBurst().map((frame) => ({ ...frame, at: frame.at + 10_000 })),
    );
    await waitFor(() => {
      expect(result.current.status).not.toBe("unavailable");
    });
    expect(attempts).toBe(2);
  });

  it("says nothing at all where there is no reader on this platform", async () => {
    const { result } = mount({ prepare: async () => "absent" });

    await feed(result.current.onFrame, steadyBurst());

    await waitFor(() => {
      expect(result.current.status).toBe("idle");
    });
  });

  it("says it cannot read the label when the burst came back with nothing", async () => {
    // «Non riesco a leggere, avvicinati» and «tieni fermo» are different
    // sentences and, until now, the screen could only say the second. A reader
    // holding a tin perfectly still in front of a recogniser that gets nothing
    // off it was told it was working.
    const { result, calls } = mount({ read: async () => null });

    await feed(result.current.onFrame, steadyBurst());

    await waitFor(() => {
      expect(result.current.status).toBe("illegible");
    });
    // And nothing was bought: an unreadable burst costs a reading, not a call.
    expect(refinements(calls)).toHaveLength(0);
  });
  /**
   * The numbers that two wrong diagnoses were missing.
   *
   * Nobody had ever timed a reading on a phone: the bench counts how many packs
   * come back and says nothing about how long any of it took, so «è troppo
   * lento» and «è velocissimo» were equally arguable. These three say which.
   */
  describe("the durations it measured", () => {
    it("measures the engine's arrival and each reading", async () => {
      const prepare = async () => {
        vi.setSystemTime(Date.now() + 800);

        return "ready" as const;
      };
      const read = async () => {
        vi.setSystemTime(Date.now() + 1_500);

        return says(RAW);
      };
      const { result, calls } = mount({ prepare, read });

      await feed(result.current.onFrame, steadyBurst());

      await waitFor(() => {
        expect(refinements(calls)).toHaveLength(1);
      });
      expect(result.current.timings.prepareMs).toBeGreaterThanOrEqual(800);
      expect(result.current.timings.reads).toBeGreaterThanOrEqual(1);
      expect(result.current.timings.lastReadMs).toBeGreaterThanOrEqual(1_500);
      expect(result.current.timings.longestReadMs).toBeGreaterThanOrEqual(
        1_500,
      );
      expect(result.current.timings.expiredReads).toBe(0);
    });

    it("counts a reading the deadline cut off", async () => {
      // The suspicion this whole measurement exists to settle: a reading that
      // honestly needs longer than the deadline produces nothing, for ever, and
      // looks exactly like a reading that never started.
      const { result } = mount({ read: async () => new Promise(() => null) });

      await feed(result.current.onFrame, steadyBurst());
      await act(async () => {
        await vi.advanceTimersByTimeAsync(READ_DEADLINE_MS);
      });

      await waitFor(() => {
        expect(result.current.timings.expiredReads).toBe(1);
      });
      expect(result.current.timings.longestReadMs).toBeGreaterThanOrEqual(
        READ_DEADLINE_MS,
      );
    });
  });
});
