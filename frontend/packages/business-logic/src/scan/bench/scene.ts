/**
 * A synthetic pack in front of a synthetic camera, and the two pipelines that
 * have read it.
 *
 * ## Why this exists
 *
 * «It should read better now» is not a claim anybody can check. This file makes
 * the claim measurable: it builds frames with known words on them, runs the old
 * capture and the new one over the same frames, and tries to read both back. The
 * difference between the two counts is the only honest statement this change can
 * make about itself.
 *
 * ## What it is, and what it is not
 *
 * It is **not** `tesseract`, and it is not a test of `tesseract`. Running the
 * real recogniser here would mean downloading a WebAssembly engine and an
 * Italian dictionary inside a test, which this project does not do and should
 * not.
 *
 * It is a measurement of **legibility**: of how much of the printed shape
 * survives each pipeline. The reader below knows the exact font the text was
 * drawn in and matches against it, which makes it a *best case* recogniser — it
 * never confuses an `I` for an `l` out of prior belief, as a real one does. That
 * bias is the same for both pipelines, which is why the comparison holds even
 * though neither absolute number means much on its own.
 *
 * It also reimplements, in plain arithmetic, what `BarcodeScanner.tsx` does on a
 * canvas: crop, scale, grey, stretch. It has to — a canvas needs a browser, and
 * `business-logic` may not import the design system. The numbers are therefore
 * written twice, and that is stated rather than hidden: this file models the web
 * capture, and if the web capture is retuned without this file, the bench is
 * measuring something that no longer ships.
 */
import { GLYPHS, GLYPH_HEIGHT, GLYPH_WIDTH } from "./font.js";
import type { Reading, RecognizedWord } from "../ocrContract.js";

/** A grey picture: one value per pixel, 0 to 255. */
export interface Picture {
  readonly data: Float32Array;
  readonly width: number;
  readonly height: number;
}

/** A rectangle, in the coordinates of whatever picture it came with. */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/* ------------------------------------------------------------------ *
 * The camera, as the real one is configured
 * ------------------------------------------------------------------ */

/** What `VIDEO_CONSTRAINTS` asks for in `BarcodeScanner.tsx`. */
export const SENSOR_WIDTH = 1920;
export const SENSOR_HEIGHT = 1080;

/**
 * A phone's preview, in CSS pixels, and what a rem is worth on it.
 *
 * 390 by 560 is a mid-size phone with the app's chrome around the frame. It
 * matters because the viewfinder window is `min(78%, 22rem)` of *this* and not
 * of the sensor: the cap is what makes the crop a third of the frame's width
 * rather than three quarters of it.
 */
const PREVIEW_WIDTH = 390;
const PREVIEW_HEIGHT = 560;
const REM_PX = 16;

/** `VIEWFINDER_WINDOW`, modelled. See the note at the top about the duplication. */
const WINDOW_INLINE_FRACTION = 0.78;
const WINDOW_INLINE_MAX_REM = 22;
const WINDOW_ASPECT = 3 / 2;

/** `CAPTURE_MAX_SIDE`, as it was before this change: the whole frame, shrunk. */
export const OLD_CAPTURE_MAX_SIDE = 1024;

/** `CAPTURE_TARGET_SIDE` and `MAX_UPSCALE`, as they are now: the crop, enlarged. */
export const NEW_CAPTURE_TARGET_SIDE = 1600;
const MAX_UPSCALE = 2;

/** `STRETCH_TAIL`. */
const STRETCH_TAIL = 0.02;

/**
 * Sauvola's window radius, in pixels of the **enlarged** crop, and its `k`.
 *
 * The window has to be comfortably bigger than a stroke and comfortably smaller
 * than a lighting change, or the method degenerates: too small and the inside of
 * a thick letter becomes its own «background» and hollows out, too large and it
 * is a global threshold with extra arithmetic. A product name here is about
 * thirty-six pixels of cap height after the enlargement, so a stroke is five or
 * six and a radius of twenty sits in the middle of the useful range.
 *
 * `k` at 0.34 is the middle of the 0.2–0.5 the literature uses; higher thins the
 * ink, lower lets the shadow in.
 */
const SAUVOLA_RADIUS = 20;
const SAUVOLA_K = 0.34;
const SAUVOLA_R = 128;

/** The window, in sensor pixels — the arithmetic of `viewfinderCrop`. */
export function windowCrop(): Box {
  const cssWidth = Math.min(
    PREVIEW_WIDTH * WINDOW_INLINE_FRACTION,
    WINDOW_INLINE_MAX_REM * REM_PX,
  );
  const cssHeight = cssWidth / WINDOW_ASPECT;
  const cover = Math.max(
    PREVIEW_WIDTH / SENSOR_WIDTH,
    PREVIEW_HEIGHT / SENSOR_HEIGHT,
  );
  const width = cssWidth / cover;
  const height = cssHeight / cover;

  return {
    x: Math.round((SENSOR_WIDTH - width) / 2),
    y: Math.round((SENSOR_HEIGHT - height) / 2),
    width: Math.round(width),
    height: Math.round(height),
  };
}

/* ------------------------------------------------------------------ *
 * Building a frame
 * ------------------------------------------------------------------ */

/** A deterministic generator, so a run of the bench is reproducible to the digit. */
function random(seed: number): () => number {
  let state = (seed * 1_664_525 + 1_013_904_223) >>> 0;

  return () => {
    state = (state * 1_664_525 + 1_013_904_223) >>> 0;

    return state / 0x1_0000_0000;
  };
}

/** Draws one line of text, dark on the pack, and says where it landed. */
function drawLine(
  picture: Picture,
  text: string,
  left: number,
  top: number,
  capHeight: number,
  ink: number,
): Box {
  const pixel = capHeight / GLYPH_HEIGHT;
  const advance = (GLYPH_WIDTH + 1) * pixel;
  for (const [index, character] of [...text].entries()) {
    const glyph = GLYPHS.get(character);
    if (glyph === undefined) continue;
    const originX = left + index * advance;
    for (let row = 0; row < GLYPH_HEIGHT; row += 1) {
      for (let column = 0; column < GLYPH_WIDTH; column += 1) {
        if (!(glyph[row * GLYPH_WIDTH + column] ?? false)) continue;
        const fromX = Math.round(originX + column * pixel);
        const fromY = Math.round(top + row * pixel);
        for (let y = fromY; y < Math.round(top + (row + 1) * pixel); y += 1) {
          for (
            let x = fromX;
            x < Math.round(originX + (column + 1) * pixel);
            x += 1
          ) {
            if (x < 0 || y < 0 || x >= picture.width || y >= picture.height) {
              continue;
            }
            picture.data[y * picture.width + x] = ink;
          }
        }
      }
    }
  }

  return {
    x: left,
    y: top,
    width: text.length * advance - pixel,
    height: capHeight,
  };
}

/** A box blur, separable, with running sums. Defocus and hand shake, modelled. */
function blur(picture: Picture, radius: number): Picture {
  if (radius <= 0) return picture;
  const { width, height } = picture;
  const pass = new Float32Array(width * height);
  const out = new Float32Array(width * height);
  const span = radius * 2 + 1;

  for (let row = 0; row < height; row += 1) {
    let total = 0;
    for (let x = -radius; x <= radius; x += 1) {
      total +=
        picture.data[row * width + Math.min(width - 1, Math.max(0, x))] ?? 0;
    }
    for (let x = 0; x < width; x += 1) {
      pass[row * width + x] = total / span;
      const leaving = Math.min(width - 1, Math.max(0, x - radius));
      const entering = Math.min(width - 1, Math.max(0, x + radius + 1));
      total +=
        (picture.data[row * width + entering] ?? 0) -
        (picture.data[row * width + leaving] ?? 0);
    }
  }

  for (let column = 0; column < width; column += 1) {
    let total = 0;
    for (let y = -radius; y <= radius; y += 1) {
      total += pass[Math.min(height - 1, Math.max(0, y)) * width + column] ?? 0;
    }
    for (let y = 0; y < height; y += 1) {
      out[y * width + column] = total / span;
      const leaving = Math.min(height - 1, Math.max(0, y - radius));
      const entering = Math.min(height - 1, Math.max(0, y + radius + 1));
      total +=
        (pass[entering * width + column] ?? 0) -
        (pass[leaving * width + column] ?? 0);
    }
  }

  return { data: out, width, height };
}

/** One synthetic frame, and where its two words are. */
export interface Frame {
  readonly picture: Picture;
  readonly brandBox: Box;
  readonly nameBox: Box;
}

export interface Pack {
  readonly brand: string;
  readonly name: string;
  /**
   * The cap height, in sensor pixels, of the smaller of the two lines.
   *
   * This is the number the whole argument turns on. A product name printed
   * across a pack held a span away lands on roughly eighteen sensor pixels;
   * shrinking the frame to 1024 leaves it under ten, which no recogniser reads,
   * and cropping and doubling leaves it at thirty-six, which any of them does.
   */
  readonly nameCapHeight: number;
  readonly brandCapHeight: number;
}

/**
 * How far outside the window the bench bothers to render.
 *
 * Everything beyond it is a flat field, and that is a deliberate economy rather
 * than a simplification of the problem: neither pipeline ever *reads* outside
 * the window — the new one crops it away, the old one shrinks it and then is
 * asked only about the two lines, which are inside. Rendering, blurring and
 * exposing two million pixels of wall per frame would make this bench slower
 * than the suite it lives in, for a background nobody looks at.
 */
const RENDER_MARGIN = 40;

/** The sharp pack, before any camera has been pointed at it. */
export interface Scene {
  readonly picture: Picture;
  readonly brandBox: Box;
  readonly nameBox: Box;
  readonly region: Box;
}

/** Builds the pack and the room around it, in focus and correctly exposed. */
export function makeScene(pack: Pack, seed: number): Scene {
  const next = random(seed);
  const data = new Float32Array(SENSOR_WIDTH * SENSOR_HEIGHT).fill(120);
  const crop = windowCrop();
  const region: Box = {
    x: Math.max(0, crop.x - RENDER_MARGIN),
    y: Math.max(0, crop.y - RENDER_MARGIN),
    width: Math.min(SENSOR_WIDTH, crop.width + RENDER_MARGIN * 2),
    height: Math.min(SENSOR_HEIGHT, crop.height + RENDER_MARGIN * 2),
  };

  // The room: a lit gradient with some low-frequency clutter in it. Separable,
  // so the two sines are computed per row and per column rather than per pixel.
  const tiltX = next() * 0.04 - 0.02;
  const tiltY = next() * 0.04 - 0.02;
  const waveX = Array.from({ length: region.width }, (_unused, index) =>
    Math.sin((region.x + index) / 90 + seed),
  );
  const waveY = Array.from({ length: region.height }, (_unused, index) =>
    Math.sin((region.y + index) / 70 - seed),
  );
  for (let row = 0; row < region.height; row += 1) {
    const y = region.y + row;
    for (let column = 0; column < region.width; column += 1) {
      const x = region.x + column;
      data[y * SENSOR_WIDTH + x] =
        120 +
        x * tiltX +
        y * tiltY +
        30 * (waveX[column] ?? 0) * (waveY[row] ?? 0);
    }
  }

  // The pack: paler than the room, a little off centre, roughly filling the
  // window the reader was asked to fill.
  const packX = crop.x + Math.round(next() * 24 - 12);
  const packY = crop.y + Math.round(next() * 24 - 12);
  for (let y = packY; y < packY + crop.height - 20; y += 1) {
    for (let x = packX; x < packX + crop.width - 20; x += 1) {
      if (x < 0 || y < 0 || x >= SENSOR_WIDTH || y >= SENSOR_HEIGHT) continue;
      data[y * SENSOR_WIDTH + x] = 205;
    }
  }

  const picture: Picture = { data, width: SENSOR_WIDTH, height: SENSOR_HEIGHT };
  const brandBox = drawLine(
    picture,
    pack.brand,
    packX + 26,
    packY + 34,
    pack.brandCapHeight,
    45,
  );
  const nameBox = drawLine(
    picture,
    pack.name,
    packX + 26,
    packY + 34 + pack.brandCapHeight + 30,
    pack.nameCapHeight,
    55,
  );

  return { picture, brandBox, nameBox, region };
}

/** Lifts a rectangle out of a picture, so the costly work is done on it alone. */
function cut(picture: Picture, box: Box): Picture {
  const data = new Float32Array(box.width * box.height);
  for (let row = 0; row < box.height; row += 1) {
    for (let column = 0; column < box.width; column += 1) {
      data[row * box.width + column] =
        picture.data[(box.y + row) * picture.width + box.x + column] ?? 0;
    }
  }

  return { data, width: box.width, height: box.height };
}

/**
 * One frame of that scene, as a phone actually delivers it: out of focus by
 * `blurRadius`, exposed for the reflection, with sensor noise on top.
 *
 * The exposure is the second half of the diagnosis. A phone pointed at a glossy
 * pack under a ceiling light sets itself for the highlight, and everything that
 * is not the highlight is squeezed into a third of the available range. The old
 * pipeline handed that straight to the recogniser; the new one pulls it back
 * out, which is what the stretch is for.
 */
export function shootFrame(
  scene: Scene,
  seed: number,
  blurRadius: number,
): Frame {
  const next = random(seed * 31 + blurRadius);
  const region = scene.region;
  const soft = blur(cut(scene.picture, region), blurRadius);

  for (let at = 0; at < soft.data.length; at += 1) {
    soft.data[at] = 70 + (soft.data[at] ?? 0) * 0.35 + (next() - 0.5) * 16;
  }

  const data = new Float32Array(SENSOR_WIDTH * SENSOR_HEIGHT).fill(
    70 + 120 * 0.35,
  );
  for (let row = 0; row < region.height; row += 1) {
    for (let column = 0; column < region.width; column += 1) {
      data[(region.y + row) * SENSOR_WIDTH + region.x + column] =
        soft.data[row * region.width + column] ?? 0;
    }
  }

  return {
    picture: { data, width: SENSOR_WIDTH, height: SENSOR_HEIGHT },
    brandBox: scene.brandBox,
    nameBox: scene.nameBox,
  };
}

/* ------------------------------------------------------------------ *
 * The two pipelines
 * ------------------------------------------------------------------ */

/**
 * Resample a source rectangle into a destination of the given size.
 *
 * Two ways, because a browser canvas also has two. Shrinking averages the
 * source pixels that fall in each destination cell, which is what a GPU
 * downscale does and what makes small text disappear rather than alias.
 * Enlarging interpolates between the four neighbours, which is
 * `imageSmoothingQuality: "high"` — it adds no detail, and is not meant to: it
 * is what puts the letters the sensor *did* record onto enough pixels for a
 * recogniser to work on.
 */
function resample(
  source: Picture,
  from: Box,
  width: number,
  height: number,
): Picture {
  const data = new Float32Array(width * height);
  const stepX = from.width / width;
  const stepY = from.height / height;

  if (stepX <= 1 && stepY <= 1) {
    for (let y = 0; y < height; y += 1) {
      const sy = Math.min(source.height - 1, Math.max(0, from.y + y * stepY));
      const y0 = Math.floor(sy);
      const y1 = Math.min(source.height - 1, y0 + 1);
      const fy = sy - y0;
      for (let x = 0; x < width; x += 1) {
        const sx = Math.min(source.width - 1, Math.max(0, from.x + x * stepX));
        const x0 = Math.floor(sx);
        const x1 = Math.min(source.width - 1, x0 + 1);
        const fx = sx - x0;
        const top =
          (source.data[y0 * source.width + x0] ?? 0) * (1 - fx) +
          (source.data[y0 * source.width + x1] ?? 0) * fx;
        const bottom =
          (source.data[y1 * source.width + x0] ?? 0) * (1 - fx) +
          (source.data[y1 * source.width + x1] ?? 0) * fx;
        data[y * width + x] = top * (1 - fy) + bottom * fy;
      }
    }

    return { data, width, height };
  }

  for (let y = 0; y < height; y += 1) {
    const y0 = from.y + y * stepY;
    const y1 = y0 + stepY;
    for (let x = 0; x < width; x += 1) {
      const x0 = from.x + x * stepX;
      const x1 = x0 + stepX;
      let total = 0;
      let count = 0;
      for (
        let sy = Math.floor(y0);
        sy < Math.max(Math.floor(y0) + 1, Math.ceil(y1));
        sy += 1
      ) {
        if (sy < 0 || sy >= source.height) continue;
        for (
          let sx = Math.floor(x0);
          sx < Math.max(Math.floor(x0) + 1, Math.ceil(x1));
          sx += 1
        ) {
          if (sx < 0 || sx >= source.width) continue;
          total += source.data[sy * source.width + sx] ?? 0;
          count += 1;
        }
      }
      data[y * width + x] = count === 0 ? 0 : total / count;
    }
  }

  return { data, width, height };
}

/** `greyAndStretch`, for a picture that is already grey. */
function stretch(picture: Picture): Picture {
  const histogram = new Array<number>(256).fill(0);
  for (const value of picture.data) {
    const bucket = Math.min(255, Math.max(0, Math.round(value)));
    histogram[bucket] = (histogram[bucket] ?? 0) + 1;
  }
  const at = (share: number): number => {
    const target = picture.data.length * share;
    let seen = 0;
    for (const [level, count] of histogram.entries()) {
      seen += count;
      if (seen >= target) return level;
    }

    return 255;
  };
  const low = at(STRETCH_TAIL);
  const span = at(1 - STRETCH_TAIL) - low;
  if (span <= 1) return picture;

  const data = new Float32Array(picture.data.length);
  for (let index = 0; index < data.length; index += 1) {
    data[index] = Math.min(
      255,
      Math.max(0, ((picture.data[index] ?? 0) - low) * (255 / span)),
    );
  }

  return { data, width: picture.width, height: picture.height };
}

/**
 * Sauvola's adaptive threshold: one threshold per pixel, from the mean and the
 * spread of its own neighbourhood.
 *
 * **This is the method for the frame that actually broke us.** A glossy tin
 * under a ceiling light carries the highlight and the shadow in one picture, and
 * a single threshold over the whole of it has to sacrifice one of them —
 * whichever it keeps, a third of the label goes solid black or solid white. A
 * local threshold has no such choice to make: the highlight is judged against
 * the highlight and the shadow against the shadow.
 *
 * Computed with integral images, so the window costs the same whatever its size.
 */
function sauvola(picture: Picture): Picture {
  const { width, height } = picture;
  const stride = width + 1;
  const sum = new Float64Array(stride * (height + 1));
  const squares = new Float64Array(stride * (height + 1));

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const value = picture.data[y * width + x] ?? 0;
      const at = (y + 1) * stride + x + 1;
      sum[at] =
        value +
        (sum[at - 1] ?? 0) +
        (sum[at - stride] ?? 0) -
        (sum[at - stride - 1] ?? 0);
      squares[at] =
        value * value +
        (squares[at - 1] ?? 0) +
        (squares[at - stride] ?? 0) -
        (squares[at - stride - 1] ?? 0);
    }
  }

  const area = (
    table: Float64Array,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): number =>
    (table[y1 * stride + x1] ?? 0) -
    (table[y0 * stride + x1] ?? 0) -
    (table[y1 * stride + x0] ?? 0) +
    (table[y0 * stride + x0] ?? 0);

  const data = new Float32Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const y0 = Math.max(0, y - SAUVOLA_RADIUS);
    const y1 = Math.min(height, y + SAUVOLA_RADIUS + 1);
    for (let x = 0; x < width; x += 1) {
      const x0 = Math.max(0, x - SAUVOLA_RADIUS);
      const x1 = Math.min(width, x + SAUVOLA_RADIUS + 1);
      const count = (x1 - x0) * (y1 - y0);
      const mean = area(sum, x0, y0, x1, y1) / count;
      const variance = Math.max(
        0,
        area(squares, x0, y0, x1, y1) / count - mean * mean,
      );
      const threshold =
        mean * (1 + SAUVOLA_K * (Math.sqrt(variance) / SAUVOLA_R - 1));
      data[y * width + x] =
        (picture.data[y * width + x] ?? 0) < threshold ? 0 : 255;
    }
  }

  return { data, width, height };
}

/** How the crop is treated before it is read. */
export type Treatment = "none" | "stretch" | "sauvola";

/**
 * What `BarcodeScanner.tsx` actually does: crop, enlarge, grey, and stop.
 *
 * `none` means «no threshold and no stretch», not «no greyscale»: everything in
 * this bench is grey already. Which of the three ships was decided by the
 * numbers in `capturePipeline.test.ts` and by nothing else.
 */
export const SHIPPED_TREATMENT: Treatment = "none";

/** A processed picture, with the map from sensor coordinates into it. */
export interface Processed {
  readonly picture: Picture;
  /** The grey the focus score reads: never a thresholded one. See `newCapture`. */
  readonly focus: Picture;
  readonly map: (box: Box) => Box;
}

/**
 * What shipped before: the whole frame, shrunk to 1024 on its longest side, in
 * colour, untouched.
 */
export function oldCapture(frame: Frame): Processed {
  const scale = Math.min(
    1,
    OLD_CAPTURE_MAX_SIDE / Math.max(SENSOR_WIDTH, SENSOR_HEIGHT),
  );
  const width = Math.round(SENSOR_WIDTH * scale);
  const height = Math.round(SENSOR_HEIGHT * scale);

  const picture = resample(
    frame.picture,
    { x: 0, y: 0, width: SENSOR_WIDTH, height: SENSOR_HEIGHT },
    width,
    height,
  );

  return {
    picture,
    focus: picture,
    map: (box) => ({
      x: box.x * scale,
      y: box.y * scale,
      width: box.width * scale,
      height: box.height * scale,
    }),
  };
}

/**
 * What ships now: the window, enlarged towards 1600, grey, treated.
 *
 * `targetSide` is a parameter and not a constant because the timing bench walks
 * it: the shipped number is the default, and `ocrTiming.test.ts` asks what a
 * smaller crop costs and buys. Note what the cap does to it — with a window of
 * about 590 by 390 sensor pixels, `MAX_UPSCALE` pins the output at 1174 across
 * for **any** target above 1174, so 1400 and 1600 are the same picture.
 *
 * `focus` is the enlarged grey **before** any threshold, and it is handed back
 * separately on purpose: a binarised picture has enormous edge energy whatever
 * its focus, so scoring one would rank the burst at random while looking like it
 * was measuring something.
 */
export function newCapture(
  frame: Frame,
  treatment: Treatment = SHIPPED_TREATMENT,
  targetSide: number = NEW_CAPTURE_TARGET_SIDE,
): Processed {
  const crop = windowCrop();
  const scale = Math.min(
    MAX_UPSCALE,
    targetSide / Math.max(crop.width, crop.height),
  );
  const width = Math.round(crop.width * scale);
  const height = Math.round(crop.height * scale);

  const grey = resample(frame.picture, crop, width, height);
  const stretched = stretch(grey);

  return {
    picture:
      treatment === "none"
        ? grey
        : treatment === "stretch"
          ? stretched
          : sauvola(stretched),
    focus: stretched,
    map: (box) => ({
      x: (box.x - crop.x) * scale,
      y: (box.y - crop.y) * scale,
      width: box.width * scale,
      height: box.height * scale,
    }),
  };
}

/* ------------------------------------------------------------------ *
 * Reading it back
 * ------------------------------------------------------------------ */

/** The average brightness of a rectangle of the picture. */
function patch(picture: Picture, box: Box): number {
  let total = 0;
  let count = 0;
  for (let y = Math.floor(box.y); y < Math.ceil(box.y + box.height); y += 1) {
    if (y < 0 || y >= picture.height) continue;
    for (let x = Math.floor(box.x); x < Math.ceil(box.x + box.width); x += 1) {
      if (x < 0 || x >= picture.width) continue;
      total += picture.data[y * picture.width + x] ?? 0;
      count += 1;
    }
  }

  return count === 0 ? 0 : total / count;
}

/** One recovered line, and how sure the match was. */
export interface LineReading {
  readonly text: string;
  /**
   * 0 to 100, on `tesseract`'s scale.
   *
   * Derived from how closely the ink matched the template it was matched
   * **to** — never from whether that was the right template. A reader that knew
   * the answer would be worthless as a model of one that does not, and
   * `mergeReadings.ts` would be handed a signal no real recogniser ever gives it.
   */
  readonly confidence: number;
}

/** Distance at which a match stops being worth anything, out of 35 cells. */
const HOPELESS_DISTANCE = 12;

/**
 * Reads one line back out of a processed picture.
 *
 * It is told where the line is and how many characters it has, which is far more
 * than a real recogniser knows — layout analysis is its own hard problem and is
 * not what this change touched. What it is *not* told is what the characters
 * were: each cell is reduced to 5×7, thresholded, and matched against the whole
 * alphabet. That is the part the pipeline either preserved or destroyed.
 */
export function readLine(
  picture: Picture,
  box: Box,
  length: number,
): LineReading {
  const advance = box.width / (length - 1 / (GLYPH_WIDTH + 1));
  const cellWidth = (advance * GLYPH_WIDTH) / (GLYPH_WIDTH + 1);
  const letters: string[] = [];
  let confidence = 0;

  for (let index = 0; index < length; index += 1) {
    const samples: number[] = [];
    for (let row = 0; row < GLYPH_HEIGHT; row += 1) {
      for (let column = 0; column < GLYPH_WIDTH; column += 1) {
        samples.push(
          patch(picture, {
            x: box.x + index * advance + (column * cellWidth) / GLYPH_WIDTH,
            y: box.y + (row * box.height) / GLYPH_HEIGHT,
            width: cellWidth / GLYPH_WIDTH,
            height: box.height / GLYPH_HEIGHT,
          }),
        );
      }
    }

    const low = Math.min(...samples);
    const high = Math.max(...samples);
    // A cell with no range left in it carried no ink that survived: it is not a
    // letter any more, and guessing one would be the bench flattering itself.
    if (high - low < 12) {
      letters.push("?");
      continue;
    }
    const middle = (low + high) / 2;
    const inked = samples.map((value) => value < middle);

    let best = "?";
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const [character, glyph] of GLYPHS) {
      let distance = 0;
      for (const [cell, on] of glyph.entries()) {
        if (on !== (inked[cell] ?? false)) distance += 1;
      }
      if (distance < bestDistance) {
        bestDistance = distance;
        best = character;
      }
    }
    letters.push(best);
    confidence += 100 * Math.max(0, 1 - bestDistance / HOPELESS_DISTANCE);
  }

  return { text: letters.join(""), confidence: confidence / length };
}

/* ------------------------------------------------------------------ *
 * The rotation scene (the sweep bench)
 * ------------------------------------------------------------------ */

/**
 * One word printed on the label, with its box in **strip** coordinates.
 *
 * The strip is the label unwrapped: what the camera sees at any moment is a
 * window sliding along it, which is exactly what a cylinder turning under a
 * steady camera does to its own print. That identity — rotation IS a sliding
 * window — is why this bench can be honest arithmetic and not a 3-D model.
 */
export interface StripWord {
  readonly text: string;
  readonly box: Box;
}

/** The unwrapped label and the words printed on it. */
export interface RotationScene {
  readonly picture: Picture;
  readonly words: readonly StripWord[];
  /** The width of what the camera frames, in strip pixels. */
  readonly windowWidth: number;
  readonly windowHeight: number;
}

/** One word's width in the strip's own drawing scale. */
const BRAND_CAP = 30;
const NAME_CAP = 18;
const RECIPE_CAP = 15;

/**
 * The label of a tin, unwrapped: brand, name, and the composition — printed
 * where a real front label prints them. The strip is two framings wide, which
 * is what one honest five-second turn reveals: a wrist turns a can through
 * roughly one face in that time, not through a whole circumference. Anything
 * wider would measure a sweep nobody performs.
 */
export function makeRotationScene(pack: Pack, seed: number): RotationScene {
  const crop = windowCrop();
  const windowWidth = crop.width;
  const windowHeight = crop.height;
  // One visible pass: the framing travels this far along the label while the
  // pack turns through the sweep.
  const stripWidth = Math.round(windowWidth * 2);
  const data = new Float32Array(stripWidth * windowHeight).fill(205);
  const picture: Picture = { data, width: stripWidth, height: windowHeight };

  // A faint stripe of artwork across the label, so the frame is not blank
  // paper: layout, the one thing an 8×8 thumbnail can actually see.
  for (let y = Math.round(windowHeight * 0.72); y < windowHeight; y += 1) {
    for (let x = 0; x < stripWidth; x += 1) {
      data[y * stripWidth + x] = (x + seed * 7) % 90 < 45 ? 150 : 205;
    }
  }

  const words: StripWord[] = [
    {
      text: pack.brand,
      box: drawLine(
        picture,
        pack.brand,
        Math.round(windowWidth * 0.45),
        Math.round(windowHeight * 0.12),
        BRAND_CAP,
        40,
      ),
    },
    {
      text: pack.name,
      box: drawLine(
        picture,
        pack.name,
        Math.round(windowWidth * 0.78),
        Math.round(windowHeight * 0.12),
        NAME_CAP,
        55,
      ),
    },
    {
      // The recipe, which is the thing a held tin never shows.
      text: "COMPOSIZIONE POLLO",
      box: drawLine(
        picture,
        "COMPOSIZIONE POLLO",
        Math.round(windowWidth * 1.35),
        Math.round(windowHeight * 0.34),
        RECIPE_CAP,
        70,
      ),
    },
  ];

  return { picture, words, windowWidth, windowHeight };
}

/** One frame of the turn, as the camera delivers it. */
export interface RotationFrame {
  readonly picture: Picture;
  /** Where the framing sat on the strip when this frame was shot. */
  readonly offset: number;
  /** How far the hand moved during the exposure, in strip pixels. */
  readonly motion: number;
}

/** Horizontal smear only: rotation drags the print sideways, not vertically. */
function smear(picture: Picture, radius: number): Picture {
  if (radius <= 0) return picture;
  const { width, height, data } = picture;
  const out = new Float32Array(width * height);
  const span = radius * 2 + 1;

  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      let total = 0;
      for (let d = -radius; d <= radius; d += 1) {
        const at = Math.min(width - 1, Math.max(0, column + d));
        total += data[row * width + at] ?? 0;
      }
      out[row * width + column] = total / span;
    }
  }

  return { data: out, width, height };
}

/**
 * How a turning pack exposes itself: `frames` shots whose window slides along
 * the label, each with a light sideways motion and the same exposure squeeze
 * the flat scenes use.
 *
 * `start` picks where in the turn the countdown happened to open — the trial's
 * luck, and the reason the single-look baseline recovers some packs and not
 * others while the sweep recovers them all: sliding the framing across the
 * whole label is exactly what removes that luck.
 */
export function shootRotationFrames(
  scene: RotationScene,
  frames: number,
  start: number,
  seed: number,
): RotationFrame[] {
  const next = random(seed);
  const travel = scene.picture.width - scene.windowWidth;
  const out: RotationFrame[] = [];

  for (let index = 0; index < frames; index += 1) {
    const offset = Math.round(
      (start + (index / Math.max(1, frames - 1)) * travel) % (travel + 1),
    );
    // The hand turns the pack, so every frame carries some motion; the bench
    // lets it vary the way a real wrist varies, and no more than that.
    const motion = 1 + Math.floor(next() * 3);
    const window: Picture = {
      data: new Float32Array(scene.windowWidth * scene.windowHeight),
      width: scene.windowWidth,
      height: scene.windowHeight,
    };
    for (let row = 0; row < scene.windowHeight; row += 1) {
      for (let column = 0; column < scene.windowWidth; column += 1) {
        window.data[row * scene.windowWidth + column] =
          scene.picture.data[row * scene.picture.width + offset + column] ?? 0;
      }
    }

    const moved = smear(window, motion);
    for (let at = 0; at < moved.data.length; at += 1) {
      moved.data[at] = 70 + (moved.data[at] ?? 0) * 0.35 + (next() - 0.5) * 10;
    }
    out.push({ picture: moved, offset, motion });
  }

  return out;
}

/**
 * One frame's reading, restricted to a region of the framing.
 *
 * The region is where the bench lets the reader look: the whole window (the
 * baseline, «finestra piena») or the central band only (what ships now). A
 * word is *seen* when its box lies fully inside the region — a tesseract
 * offered half a word returns half a word, so a clipped box produces a
 * clipped reading with the same low faithfulness the cut implies. Words
 * outside the region are not read at all, which is the entire argument of
 * `band.ts`: what never reaches the jury cannot agree its way in.
 */
export function readRegion(
  frame: RotationFrame,
  scene: RotationScene,
  region: Box,
): Reading {
  const words: RecognizedWord[] = [];

  for (const word of scene.words) {
    const local: Box = {
      x: word.box.x - frame.offset,
      y: word.box.y,
      width: word.box.width,
      height: word.box.height,
    };
    const left = Math.max(local.x, region.x);
    const right = Math.min(local.x + local.width, region.x + region.width);
    if (right - left <= 0) continue;

    const shown = right - left;
    const chars = Math.max(
      1,
      Math.round((word.text.length * shown) / local.width),
    );
    if (chars < word.text.length) continue; // half a word is not evidence
    const read = readLine(
      frame.picture,
      { x: left, y: local.y, width: shown, height: local.height },
      chars,
    );
    words.push({ text: read.text, confidence: read.confidence });
  }

  return { text: words.map((word) => word.text).join(" "), words };
}
