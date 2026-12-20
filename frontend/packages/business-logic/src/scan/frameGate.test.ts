/**
 * Se un fotogramma vale la pena di essere raccolto.
 *
 * ## Il protocollo, adesso, è la rotazione
 *
 * Fino al 20 dicembre questo cancello scartava ogni fotogramma mosso, e su un
 * cilindro era il difetto: chi ruota la lattina — il gesto giusto — non otteneva
 * **zero** fotogrammi, perché ogni fotogramma era «moving». La raccolta oggi
 * avviene *durante* il movimento: l'utente spazzola l'etichetta girandola, i
 * fotogrammi buoni si prendono muovendosi, e l'unione per accordo
 * (`mergeReadings.ts`) ricompone il testo. Il mosso non si gestisce più con un
 * cancello: lo gestisce la **selezione per nitidezza per bucket temporali** in
 * `useOcrScan.ts`, che tra i fotogrammi dello stesso istante tiene i più a
 * fuoco, e con la banda centrale (`band.ts`), che tagli via la stampa curvata ai
 * lati.
 *
 * Quindi qui restano solo le due refuse che il movimento non c'entra: buio e
 * vuoto. Un fotogramma con stampa e luce è `clear`, fermo o no.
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
    expect(frameVerdict(flat(10))).toBe("too_dark");
  });

  it("refuses a frame with nothing on it, however bright", () => {
    // A white wall is perfectly lit and perfectly empty. Reading it costs the
    // same as reading a label and can only return nothing.
    expect(frameVerdict(flat(200))).toBe("no_contrast");
  });

  it("accepts a printed frame on the very first moment, with no past to compare to", () => {
    // The sweep has no «still» to wait for: the first frame somebody aims at a
    // label is worth capturing exactly as much as the tenth. The old contract
    // called it «moving» and threw it away; on a five-second turn that frame is
    // one quarter of the window.
    expect(frameVerdict(printed())).toBe("clear");
  });

  it("accepts a frame caught mid-turn, which is the whole point", () => {
    // The same framing swung hard between two frames: under the stillness gate
    // this was «moving» and refused — the defect reported. Now: clear. Sharpness
    // ranking, not a gate, is what decides whether it gets read.
    expect(frameVerdict(nudged(printed(), 30))).toBe("clear");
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

describe("a glossy tin, which is what the reader actually held", () => {
  it("reads a frame whose exposure the reflection dragged down", () => {
    // A shiny lid sends the camera's automatic exposure after the highlight, and
    // everything that is not the highlight goes dark. The frame still holds all
    // the print there ever was — the label is perfectly legible on screen — so
    // refusing it reads nothing, ever, on exactly the packs this feature is for.
    expect(frameVerdict(glaringCan())).toBe("clear");
  });

  it("still refuses a lens with a thumb over it", () => {
    expect(frameVerdict(flat(16))).toBe("too_dark");
  });
});
