/**
 * Se un fotogramma vale la pena di essere raccolto.
 *
 * Il cancello ha cambiato mestiere: non è più l'innesco della lettura — quello
 * è il conto alla rovescia dichiarato di `scanPhase.ts` — ma il filtro di
 * qualità che, durante i cinque secondi, scarta i fotogrammi mossi e quelli
 * bui. La macchina dell'immobilità che stava qui (`observeFrame`, `armed`) è
 * stata tolta insieme al difetto che portava: faceva partire **una** raffica e
 * poi si disarmava, e chi teneva ferma una lattina non ne otteneva mai una
 * seconda.
 */
import { describe, expect, it } from "vitest";
import { frameVerdict } from "./frameGate.js";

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

/**
 * The frames that were refused, and the ones that must not be.
 *
 * These are not invented numbers. They are the eight-by-eight thumbnails that a
 * model of a real viewfinder produces — the can, what is behind it, the glare and
 * the camera's own exposure — and they are here because the thresholds were first
 * chosen against a matt cardboard box on a desk, which is the one subject that
 * never fails.
 */

/** Most of the frame in shadow, one corner blown out by a reflection. */
const glaringCan = (): readonly number[] =>
  Array.from({ length: 64 }, (_unused, index) => (index % 21 === 0 ? 200 : 22));

/** The same framing, every cell moved by `by`. */
const movedBy = (base: readonly number[], by: number): readonly number[] =>
  base.map((value, index) =>
    Math.max(0, Math.min(255, value + (index % 2 === 0 ? by : -by))),
  );

describe("a glossy tin, which is what the reader actually held", () => {
  it("reads a frame whose exposure the reflection dragged down", () => {
    // A shiny lid sends the camera's automatic exposure after the highlight, and
    // everything that is not the highlight goes dark. The frame still holds all
    // the print there ever was — the label is perfectly legible on screen — so
    // refusing it reads nothing, ever, on exactly the packs this feature is for.
    expect(frameVerdict(glaringCan(), null)).not.toBe("too_dark");
  });

  it("still refuses a lens with a thumb over it", () => {
    expect(frameVerdict(flat(16), null)).toBe("too_dark");
  });
});

describe("una mano che tiene un telefono, che non è mai un treppiede", () => {
  /**
   * Il cancello non decide più **quando** leggere — lo decide un conto alla
   * rovescia dichiarato — ma decide ancora quali fotogrammi entrano nella
   * raccolta, e una mano che trema non deve escluderli tutti.
   */
  const base = printed();

  it("chiama fermo un fotogramma tenuto da una mano normale", () => {
    // Sette livelli per cella è quanto misura una mano fra due fotogrammi a un
    // quarto di secondo l'uno dall'altro, vicino a una scatola. Un cancello che
    // chiama «mosso» quello non raccoglie mai niente.
    expect(frameVerdict(movedBy(base, 7), base)).toBe("still");
  });

  it("chiama mosso un'inquadratura che sta davvero spazzando", () => {
    expect(frameVerdict(movedBy(base, 25), base)).toBe("moving");
  });
});
