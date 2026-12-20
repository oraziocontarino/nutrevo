/**
 * Does the central band stay central, and keep its proportions?
 *
 * This geometry is the only defence the union has against the edge words of a
 * cylinder: what `band.ts` cuts, `ocr.ts` draws, and `mergeReadings.ts`
 * depends on, and if the band is a pixel off-centre then the same word falls
 * sometimes in and sometimes out of the readings, which is exactly the
 * disagreement the merge cannot reward.
 */
import { describe, expect, it } from "vitest";
import { BAND_WIDTH_RATIO, bandCropOf } from "./band.js";

describe("bandCropOf", () => {
  it("the band width is 55% of the given width", () => {
    const band = bandCropOf(1000, 600);
    expect(band.width).toBe(Math.round(1000 * BAND_WIDTH_RATIO));
  });

  it("the band is full height, and starts at the top", () => {
    // On a cylinder all vertical print is equally worth reading; what the
    // curvature ruins is the sides, not the top and bottom.
    const band = bandCropOf(1000, 600);
    expect(band.y).toBe(0);
    expect(band.height).toBe(600);
  });

  it("the band is centred, and the left margin equals the right (give or take a pixel)", () => {
    const band = bandCropOf(1001, 600);
    const left = band.x;
    const right = 1001 - (band.x + band.width);
    expect(Math.abs(left - right)).toBeLessThanOrEqual(1);
  });

  it("with even sizes it splits the margin exactly", () => {
    // 1000 → band 550, 450 to share: 225 left and 225 right.
    expect(bandCropOf(1000, 600)).toEqual({
      x: 225,
      y: 0,
      width: 550,
      height: 600,
    });
  });

  it("rounds to whole pixels — half a pixel makes drawImage a resample", () => {
    const band = bandCropOf(587, 391);
    expect(Number.isInteger(band.x)).toBe(true);
    expect(Number.isInteger(band.width)).toBe(true);
    expect(Number.isInteger(band.height)).toBe(true);
  });

  it("never goes outside the picture, whatever the width", () => {
    for (const width of [0, 1, 3, 17, 587, 1600]) {
      const band = bandCropOf(width, 100);
      expect(band.x).toBeGreaterThanOrEqual(0);
      expect(band.x + band.width).toBeLessThanOrEqual(width);
    }
  });

  it("collapses to a zero-width band on a degenerate frame, rather than inventing pixels", () => {
    expect(bandCropOf(0, 0)).toEqual({ x: 0, y: 0, width: 0, height: 0 });
    expect(bandCropOf(-50, 100).width).toBe(0);
  });
});
